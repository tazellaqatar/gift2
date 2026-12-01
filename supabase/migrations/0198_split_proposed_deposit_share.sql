-- 0198_split_proposed_deposit_share.sql
--
-- 1. Persist the fee tier and the exact rates applied at checkout on the order,
--    so an invoice and any later refund use the historical split rather than
--    whatever the current defaults are.
-- 2. Record the seller's ProposedDepositShare (and the base amount it was
--    calculated from) on each payment allocation, alongside the invoice share.
-- 3. Reconcile the confirmed payment against what MyFatoorah actually returns
--    (Data.Suppliers[].ProposedDepositShare / DepositShare) and record the
--    gateway fee and net platform revenue.
-- 4. Bulk checkout: 2.6% customer fee and 3.0% vendor commission on the BASE
--    amount (previously 2.5% fee and 3% commission on the fee-inclusive total).
--
-- Fee model (all percentages of the line's base / face value):
--   standard: customer 3.6%, vendor 5.0%  -> deposit 95.00 on 100.00 base
--   bulk:     customer 2.6%, vendor 3.0%  -> deposit 97.00 on 100.00 base

-- ---------------------------------------------------------------------------
-- 1. Order fee tier + historical rates
-- ---------------------------------------------------------------------------
alter table public.orders
  add column if not exists pricing_tier text not null default 'standard',
  add column if not exists customer_fee_rate numeric(7, 4),
  add column if not exists vendor_fee_rate numeric(7, 4);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'orders_pricing_tier_check'
  ) then
    alter table public.orders
      add constraint orders_pricing_tier_check
      check (pricing_tier in ('standard', 'bulk'));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Allocation split
-- ---------------------------------------------------------------------------
alter table public.myfatoorah_payment_allocations
  add column if not exists proposed_deposit_share_minor bigint,
  add column if not exists base_amount_minor bigint;

-- Gateway fee and the platform's net take, reconciled on confirmation.
alter table public.myfatoorah_payments
  add column if not exists gateway_fee_minor bigint,
  add column if not exists platform_net_minor bigint;

-- ---------------------------------------------------------------------------
-- 3. Record allocations from the order lines (invoice share, seller deposit,
--    base amount) when the invoice is created.
-- ---------------------------------------------------------------------------
create or replace function public.myfatoorah_payment_recorded(
  p_order_id uuid,
  p_invoice_id text,
  p_invoice_url text,
  p_payment_url text,
  p_supplier_code text,
  p_provider_response jsonb default null
)
returns public.myfatoorah_payments
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders;
  p public.myfatoorah_payments;
  v_vendor uuid;
  v_amount bigint;
begin
  perform set_config('mf.internal', '1', true);
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;

  select vendor_id into v_vendor from public.order_items
  where order_id = p_order_id limit 1;
  v_amount := coalesce(o.total_minor, o.subtotal_minor, 0);

  update public.orders
  set provider_invoice_id = p_invoice_id,
      payment_url = p_payment_url,
      payment_link_expires_at = now() + interval '30 minutes',
      payment_status = 'pending',
      payment_provider = 'myfatoorah'
  where id = p_order_id;

  insert into public.myfatoorah_payments
    (order_id, vendor_id, supplier_code, invoice_id, invoice_url, amount_minor, currency, provider_response)
  values
    (p_order_id, v_vendor, p_supplier_code, p_invoice_id, p_invoice_url, v_amount, 'QAR', coalesce(p_provider_response, '{}'::jsonb))
  on conflict (order_id) do update
  set invoice_id = excluded.invoice_id,
      invoice_url = excluded.invoice_url,
      supplier_code = excluded.supplier_code,
      updated_at = now()
  returning * into p;

  if p is null then
    select * into p from public.myfatoorah_payments where order_id = p_order_id;
  end if;

  -- One allocation per supplier, so a multi-vendor/multi-partner invoice
  -- reconciles exactly. invoice_share is what the customer paid that seller;
  -- proposed_deposit_share is what the provider should deposit with them.
  insert into public.myfatoorah_payment_allocations
    (payment_id, supplier_code, invoice_share_minor, proposed_deposit_share_minor, base_amount_minor)
  select
    p.id,
    supplier_code,
    coalesce(sum(invoice_minor), 0),
    coalesce(sum(deposit_minor), 0),
    coalesce(sum(base_minor), 0)
  from (
    select
      oi.total_minor as invoice_minor,
      case when coalesce(oi.vendor_share_minor, 0) > 0
        then oi.vendor_share_minor
        else oi.total_minor
      end as deposit_minor,
      greatest(oi.total_minor - coalesce(oi.service_fee_minor, 0), 0) as base_minor,
      coalesce(v.myfatoorah_supplier_code, ep.myfatoorah_supplier_code) as supplier_code
    from public.order_items oi
    left join public.vendors v on v.id = oi.vendor_id
    left join public.products pr on pr.id = oi.product_id
    left join public.enterprise_partners ep on ep.id = pr.partner_id
    where oi.order_id = p_order_id
  ) lines
  where supplier_code is not null
  group by supplier_code
  on conflict (payment_id, supplier_code) do update
  set invoice_share_minor = excluded.invoice_share_minor,
      proposed_deposit_share_minor = excluded.proposed_deposit_share_minor,
      base_amount_minor = excluded.base_amount_minor,
      updated_at = now();

  return p;
end;
$$;

revoke all on function public.myfatoorah_payment_recorded(uuid, text, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.myfatoorah_payment_recorded(uuid, text, text, text, text, jsonb)
  to service_role;

-- ---------------------------------------------------------------------------
-- 4. Confirmation: record the provider's actual deposit shares and reconcile
--    net platform revenue = InvoiceValue - sum(DepositShare) - GatewayFee.
-- ---------------------------------------------------------------------------
create or replace function public.myfatoorah_payment_confirmed(
  p_order_id uuid,
  p_payment_id text,
  p_provider_response jsonb default null,
  p_suppliers jsonb default null
)
returns public.myfatoorah_payments
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.myfatoorah_payments;
  line record;
  supplier_raw jsonb;
  already_paid boolean;
  v_reference text;
  v_order_share bigint := 0;
  v_credited bigint := 0;
  v_deposit_total bigint;
  v_gateway bigint;
begin
  perform set_config('mf.internal', '1', true);

  select * into p from public.myfatoorah_payments where order_id = p_order_id for update;
  if not found then raise exception 'payment_not_found'; end if;

  already_paid := p.payment_status = 'paid';
  update public.myfatoorah_payments
  set payment_status = 'paid',
      payment_id = coalesce(nullif(p_payment_id, ''), payment_id),
      paid_at = now(),
      provider_response = coalesce(p_provider_response, provider_response),
      updated_at = now()
  where id = p.id
  returning * into p;

  if not already_paid then
    update public.orders
    set status = 'paid', payment_status = 'paid', paid_at = now()
    where id = p_order_id;

    v_reference := coalesce(p.payment_id, p.invoice_id);

    -- One credit per vendor, for that vendor's own net share.
    for line in
      select oi.vendor_id as owner_id,
             sum(case when oi.vendor_share_minor > 0 then oi.vendor_share_minor
                      else oi.total_minor end)::bigint as amount_minor
      from public.order_items oi
      where oi.order_id = p_order_id
        and oi.vendor_id is not null
      group by oi.vendor_id
    loop
      perform public.myfatoorah_financial_entry(
        line.owner_id, p_order_id, 'sale', line.amount_minor,
        v_reference,
        jsonb_build_object(
          'provider', 'myfatoorah',
          'invoice_id', p.invoice_id,
          'supplier_scope', 'vendor'
        )
      );
      v_credited := v_credited + line.amount_minor;
    end loop;

    -- One credit per enterprise partner, for partner-owned lines.
    for line in
      select pr.partner_id as owner_id,
             sum(case when oi.vendor_share_minor > 0 then oi.vendor_share_minor
                      else oi.total_minor end)::bigint as amount_minor
      from public.order_items oi
      join public.products pr on pr.id = oi.product_id
      where oi.order_id = p_order_id
        and oi.vendor_id is null
        and pr.partner_id is not null
      group by pr.partner_id
    loop
      perform public.myfatoorah_partner_financial_entry(
        line.owner_id, p_order_id, 'sale', line.amount_minor,
        v_reference,
        jsonb_build_object(
          'provider', 'myfatoorah',
          'invoice_id', p.invoice_id,
          'supplier_scope', 'partner'
        )
      );
      v_credited := v_credited + line.amount_minor;
    end loop;

    select coalesce(sum(case when oi.vendor_share_minor > 0 then oi.vendor_share_minor
                             else oi.total_minor end), 0)::bigint
    into v_order_share
    from public.order_items oi
    where oi.order_id = p_order_id;

    if v_credited <> v_order_share then
      raise exception
        'ledger_allocation_mismatch: credited % of % for order %',
        v_credited, v_order_share, p_order_id;
    end if;
  end if;

  -- Record exactly what the provider settled with each seller.
  if p_suppliers is not null and jsonb_typeof(p_suppliers) = 'array' then
    for supplier_raw in select value from jsonb_array_elements(p_suppliers) loop
      update public.myfatoorah_payment_allocations
      set provider_share_minor = case
            when nullif(supplier_raw->>'ProposedShare', '') is not null
              then round((supplier_raw->>'ProposedShare')::numeric * 100)::bigint
            else provider_share_minor end,
          proposed_deposit_share_minor = case
            when nullif(supplier_raw->>'ProposedDepositShare', '') is not null
              then round((supplier_raw->>'ProposedDepositShare')::numeric * 100)::bigint
            else proposed_deposit_share_minor end,
          deposit_share_minor = case
            when nullif(supplier_raw->>'DepositShare', '') is not null
              then round((supplier_raw->>'DepositShare')::numeric * 100)::bigint
            else deposit_share_minor end,
          raw_supplier = supplier_raw,
          updated_at = now()
      where payment_id = p.id
        and supplier_code in (supplier_raw->>'SupplierCode', supplier_raw->>'Code');
    end loop;
  end if;

  -- Net platform revenue accounts for the gateway fee: what the customer paid,
  -- minus what was deposited with the sellers, minus MyFatoorah's own fee.
  select coalesce(sum(coalesce(deposit_share_minor, proposed_deposit_share_minor, 0)), 0)::bigint
  into v_deposit_total
  from public.myfatoorah_payment_allocations
  where payment_id = p.id;

  v_gateway := 0;
  if jsonb_typeof(coalesce(p.provider_response -> 'Fees', 'null'::jsonb)) = 'array' then
    select coalesce(sum(
      case
        when (fee ->> 'Amount') ~ '^-?[0-9]+(\.[0-9]+)?$'
          then round((fee ->> 'Amount')::numeric * 100)::bigint
        else 0
      end
    ), 0)::bigint
    into v_gateway
    from jsonb_array_elements(p.provider_response -> 'Fees') as fee;
  end if;

  if v_deposit_total > 0 then
    update public.myfatoorah_payments
    set gateway_fee_minor = v_gateway,
        platform_net_minor = amount_minor - v_deposit_total - v_gateway,
        updated_at = now()
    where id = p.id
    returning * into p;
  end if;

  return p;
end;
$$;

revoke all on function public.myfatoorah_payment_confirmed(uuid, text, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.myfatoorah_payment_confirmed(uuid, text, jsonb, jsonb)
  to service_role;

-- ---------------------------------------------------------------------------
-- 5. Bulk checkout: 2.6% customer fee, 3% vendor commission, both on base.
-- ---------------------------------------------------------------------------
create or replace function public.bulk_checkout_create(
  p_items jsonb,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_account uuid;
  v_line jsonb;
  v_offer public.bulk_offers;
  v_product public.products;
  v_vendor public.vendors;
  v_partner public.enterprise_partners;
  v_supplier text;
  v_tier record;
  v_qty integer;
  v_unit bigint;
  v_total bigint;
  v_fee bigint;
  v_line_total bigint;
  v_commission bigint;
  v_vendor_share bigint;
  v_reference text;
  v_checkout_order uuid;
  v_bulk_id uuid;
  v_bulk_ids uuid[] := '{}';
  v_subtotal_minor bigint := 0;
  v_fee_total bigint := 0;
  v_total_minor bigint := 0;
  v_reserved boolean;
  i integer;
begin
  perform set_config('mf.internal', '1', true);
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not public.is_approved_business_buyer(v_uid) then raise exception 'buyer_not_approved'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'empty_cart';
  end if;

  select id into v_account from public.business_accounts where user_id = v_uid;
  if v_account is null then raise exception 'business_account_not_found'; end if;

  v_reference := case
    when nullif(btrim(coalesce(p_idempotency_key, '')), '') is not null
      then 'bulk:' || encode(extensions.digest(v_uid::text || ':' || btrim(p_idempotency_key), 'sha256'), 'hex')
    else 'bulk:' || gen_random_uuid()::text
  end;

  -- Reuse an existing checkout attempt when the client retries.
  if exists (select 1 from public.orders where payment_reference = v_reference) then
    select id, coalesce(total_minor, 0) into v_checkout_order, v_total_minor
    from public.orders where payment_reference = v_reference;
    return jsonb_build_object(
      'checkoutOrderId', v_checkout_order,
      'paymentReference', v_reference,
      'totalMinor', v_total_minor,
      'existing', true
    );
  end if;

  insert into public.orders (
    buyer_id, order_ref, currency, subtotal_minor, fee_minor, total_minor,
    status, payment_status, payment_provider, payment_reference, sender_name,
    pricing_tier, customer_fee_rate, vendor_fee_rate
  )
  values (
    v_uid,
    'BULK-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(gen_random_uuid()::text, 1, 8)),
    'QAR', 0, 0, 0, 'pending', 'unpaid', 'myfatoorah', v_reference,
    (select company_name from public.business_accounts where id = v_account),
    'bulk', 2.6, 3.0
  )
  returning id into v_checkout_order;

  for i in 0..jsonb_array_length(p_items) - 1 loop
    v_line := p_items -> i;
    v_qty := (v_line ->> 'quantity')::integer;
    if v_qty is null or v_qty <= 0 then raise exception 'invalid_quantity'; end if;

    select * into v_offer
    from public.bulk_offers
    where id = (v_line ->> 'offerId')::uuid
      and status = 'active'
      and enabled = true;
    if not found then raise exception 'offer_unavailable'; end if;
    if v_qty < v_offer.min_quantity
       or (v_offer.max_quantity is not null and v_qty > v_offer.max_quantity) then
      raise exception 'invalid_quantity';
    end if;

    -- Reserve the quantity now. This single conditional UPDATE is the
    -- serialisation point: the row lock it takes makes the second of two
    -- concurrent checkouts re-evaluate against the first one's new value, and
    -- `not found` means there was not enough stock left.
    v_reserved := false;
    if v_offer.available_quantity is not null then
      update public.bulk_offers
      set available_quantity = available_quantity - v_qty,
          updated_at = now()
      where id = v_offer.id
        and available_quantity >= v_qty;
      if not found then raise exception 'insufficient_quantity'; end if;
      v_reserved := true;
    end if;

    select * into v_product from public.products where id = v_offer.product_id;
    v_supplier := null;
    if v_offer.vendor_id is not null then
      select * into v_vendor from public.vendors where id = v_offer.vendor_id;
      if v_vendor.status <> 'approved' then raise exception 'supplier_not_ready'; end if;
      v_supplier := v_vendor.myfatoorah_supplier_code;
      if lower(coalesce(v_vendor.myfatoorah_supplier_status, '')) <> 'active'
         or not v_vendor.payment_eligibility then
        raise exception 'supplier_not_ready';
      end if;
    elsif v_offer.partner_id is not null then
      select * into v_partner from public.enterprise_partners where id = v_offer.partner_id;
      if v_partner.status <> 'active' then raise exception 'supplier_not_ready'; end if;
      v_supplier := v_partner.myfatoorah_supplier_code;
      if lower(coalesce(v_partner.myfatoorah_supplier_status, '')) <> 'active'
         or not v_partner.payment_eligibility then
        raise exception 'supplier_not_ready';
      end if;
    else
      raise exception 'supplier_not_ready';
    end if;
    if v_supplier is null then raise exception 'supplier_not_ready'; end if;

    -- Same tier rule as web/lib/bulk.ts: the last matching tier wins.
    v_unit := v_offer.base_unit_price_minor;
    for v_tier in
      select * from public.bulk_offer_price_tiers
      where offer_id = v_offer.id
      order by sort_order, min_quantity
    loop
      if v_qty >= v_tier.min_quantity
         and (v_tier.max_quantity is null or v_qty <= v_tier.max_quantity) then
        v_unit := v_tier.unit_price_minor;
      end if;
    end loop;

    v_total := v_unit * v_qty;
    if v_total <= 0 then raise exception 'invalid_offer_price'; end if;
    -- Order-value limits are about the goods, not the service fee.
    if v_offer.min_order_value_minor is not null and v_total < v_offer.min_order_value_minor then
      raise exception 'order_below_minimum';
    end if;
    if v_offer.max_order_value_minor is not null and v_total > v_offer.max_order_value_minor then
      raise exception 'order_above_maximum';
    end if;

    -- Bulk rates, both on the base amount: 2.6% customer fee and 3% vendor
    -- commission. Keep in step with supabase/functions/_shared/pricing.ts
    -- and web/lib/pricing.ts.
    v_fee := round(v_total * 2.6 / 100.0)::bigint;
    v_line_total := v_total + v_fee;
    v_commission := round(v_total * 3 / 100.0)::bigint;
    v_vendor_share := v_total - v_commission;

    insert into public.bulk_orders (
      order_ref, business_account_id, buyer_user_id, vendor_id, partner_id, offer_id, product_id,
      quantity, face_value_minor, unit_price_minor, total_face_value_minor,
      total_paid_minor, discount_minor, platform_fee_minor, vendor_payable_minor,
      currency, status, payment_status, payment_reference, checkout_order_id,
      pricing_tier_snapshot, stock_reserved
    )
    values (
      'BULK-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(gen_random_uuid()::text, 1, 8)),
      v_account, v_uid, v_offer.vendor_id, v_offer.partner_id, v_offer.id, v_offer.product_id, v_qty,
      v_offer.face_value_minor, v_unit, v_offer.face_value_minor * v_qty,
      v_line_total, greatest(v_offer.face_value_minor * v_qty - v_total, 0),
      v_fee + v_commission, v_vendor_share,
      v_offer.currency, 'pending', 'unpaid', v_reference, v_checkout_order,
      jsonb_build_object(
        'unit_price_minor', v_unit,
        'quantity', v_qty,
        'base_amount_minor', v_total,
        'pricing_tier', 'bulk',
        'customer_fee_rate', 2.6,
        'service_fee_minor', v_fee,
        'vendor_fee_rate', 3.0,
        'commission_minor', v_commission,
        'proposed_deposit_share_minor', v_vendor_share
      ), v_reserved
    )
    returning id into v_bulk_id;

    insert into public.bulk_order_vouchers (bulk_order_id)
    select v_bulk_id from generate_series(1, v_qty);

    insert into public.order_items (
      order_id, product_id, enterprise_product_id, vendor_id, quantity, unit_price_minor,
      service_fee_minor, total_minor, commission_minor, vendor_share_minor, currency
    )
    values (
      v_checkout_order, v_offer.product_id, v_product.enterprise_product_id, v_offer.vendor_id, v_qty,
      v_unit, v_fee, v_line_total, v_commission, v_vendor_share, v_offer.currency
    );

    v_bulk_ids := v_bulk_ids || v_bulk_id;
    v_subtotal_minor := v_subtotal_minor + v_total;
    v_fee_total := v_fee_total + v_fee;
    v_total_minor := v_total_minor + v_line_total;
  end loop;

  update public.orders
  set subtotal_minor = v_subtotal_minor,
      fee_minor = v_fee_total,
      total_minor = v_total_minor
  where id = v_checkout_order;

  return jsonb_build_object(
    'checkoutOrderId', v_checkout_order,
    'paymentReference', v_reference,
    'bulkOrderIds', to_jsonb(v_bulk_ids),
    'totalMinor', v_total_minor
  );
end;
$$;

revoke all on function public.bulk_checkout_create(jsonb, text) from public, anon;
grant execute on function public.bulk_checkout_create(jsonb, text) to authenticated;
