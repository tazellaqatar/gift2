-- 0199_ledger_accounting_alignment.sql
--
-- 1. Refund ledger reversal now debits the seller the same NET amount the
--    MakeSupplierRefund payload deducts (refunded base * (1 - vendor fee
--    rate)), proportional to their invoice share. Previously the whole gross
--    refund was debited, which charged sellers the customer fee and their own
--    commission.
-- 2. admin_payment_totals() gives the admin dashboard one authoritative view of
--    what was collected, what was deposited with sellers, gateway fees and the
--    platform's net revenue.
-- 3. Demo orders are repriced to the standard 3.6% / 5% base-amount split and
--    existing demo rows are recomputed, so their displayed split matches
--    production (demo orders never created ledger entries).

-- ---------------------------------------------------------------------------
-- 1. Refund: reverse the seller's net share, not the gross refund
-- ---------------------------------------------------------------------------
create or replace function public.myfatoorah_payment_refunded(
  p_order_id uuid,
  p_amount_minor bigint,
  p_refund_reference text,
  p_status text default 'completed',
  p_provider_response jsonb default null
)
returns public.myfatoorah_refunds
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.myfatoorah_payments;
  r public.myfatoorah_refunds;
  line record;
  v_previous_status text;
  v_total_sale bigint := 0;
  v_remaining bigint;
  v_gross bigint;
  v_share bigint;
  v_refunded bigint := 0;
  v_seller_count integer := 0;
  v_vendor_count integer := 0;
  v_single_vendor uuid;
  v_reference text;
begin
  perform set_config('mf.internal', '1', true);

  if p_amount_minor is null or p_amount_minor <= 0 then
    raise exception 'invalid_refund_amount';
  end if;

  select * into p from public.myfatoorah_payments where order_id = p_order_id for update;
  if not found then raise exception 'payment_not_found'; end if;

  if p_refund_reference is not null then
    select status into v_previous_status
    from public.myfatoorah_refunds
    where provider_refund_id = p_refund_reference
    limit 1;
  end if;

  -- One vendor means the refund row can point at it; a mixed order cannot.
  -- Postgres has no min(uuid) aggregate, so take the first vendor directly.
  select count(distinct oi.vendor_id), (array_agg(oi.vendor_id))[1]
    into v_vendor_count, v_single_vendor
  from public.order_items oi
  where oi.order_id = p_order_id
    and oi.vendor_id is not null;

  insert into public.myfatoorah_refunds as refund_row
    (payment_id, order_id, vendor_id, refund_reference, provider_refund_id,
     amount_minor, status, provider_response, completed_at)
  values
    (p.id, p_order_id,
     case when v_vendor_count = 1 then v_single_vendor else null end,
     p_refund_reference, p_refund_reference,
     p_amount_minor, p_status, coalesce(p_provider_response, '{}'::jsonb),
     case when p_status = 'completed' then now() else null end)
  on conflict (provider_refund_id) where provider_refund_id is not null do update
  set status = excluded.status,
      provider_response = excluded.provider_response,
      -- Qualified: unqualified it is ambiguous against excluded.completed_at.
      completed_at = case when excluded.status = 'completed'
                          then coalesce(refund_row.completed_at, now())
                          else refund_row.completed_at end
  returning * into r;

  -- Only a transition into 'completed' moves money.
  if p_status = 'completed' and coalesce(v_previous_status, '') <> 'completed' then
    select coalesce(sum(amount_minor), 0) into v_refunded
    from public.myfatoorah_refunds
    where payment_id = p.id and status = 'completed';

    if v_refunded > p.amount_minor then
      raise exception 'refund_exceeds_payment: % of %', v_refunded, p.amount_minor;
    end if;

    select coalesce(sum(oi.total_minor), 0) into v_total_sale
    from public.order_items oi
    where oi.order_id = p_order_id;

    if v_total_sale <= 0 then
      raise exception 'order_has_no_value';
    end if;

    v_reference := coalesce(p_refund_reference, r.provider_refund_id, p.payment_id, p.invoice_id);
    v_remaining := p_amount_minor;

    -- Split the refund across sellers by invoice share, then debit each one
    -- only their net share of that slice. The ratio net/invoice is fixed by the
    -- order's historical split, so a full refund reverses exactly what was
    -- credited on the sale while a partial refund leaves the platform's fee
    -- retention in step with MakeSupplierRefund.
    for line in
      with sellers as (
        select oi.vendor_id as owner_id, 'vendor'::text as kind,
               sum(oi.total_minor) as invoice_minor,
               sum(case when oi.vendor_share_minor > 0 then oi.vendor_share_minor
                        else oi.total_minor end) as net_minor
        from public.order_items oi
        where oi.order_id = p_order_id
          and oi.vendor_id is not null
        group by oi.vendor_id

        union all

        select pr.partner_id as owner_id, 'partner'::text as kind,
               sum(oi.total_minor) as invoice_minor,
               sum(case when oi.vendor_share_minor > 0 then oi.vendor_share_minor
                        else oi.total_minor end) as net_minor
        from public.order_items oi
        join public.products pr on pr.id = oi.product_id
        where oi.order_id = p_order_id
          and oi.vendor_id is null
          and pr.partner_id is not null
        group by pr.partner_id
      )
      select
        owner_id,
        kind,
        invoice_minor,
        net_minor,
        row_number() over (order by invoice_minor desc, owner_id) as rn,
        count(*) over () as cnt
      from sellers
    loop
      v_seller_count := line.cnt;

      if line.rn = line.cnt then
        v_gross := v_remaining;
      else
        v_gross := (p_amount_minor * line.invoice_minor) / v_total_sale;
      end if;
      v_gross := least(v_gross, v_remaining);

      if line.invoice_minor > 0 then
        v_share := round(
          v_gross::numeric * line.net_minor::numeric / line.invoice_minor::numeric
        )::bigint;
      else
        v_share := 0;
      end if;
      -- Never debit a seller more than the net share they were credited.
      v_share := least(v_share, line.net_minor);

      if v_share > 0 then
        if line.kind = 'partner' then
          perform public.myfatoorah_partner_financial_entry(
            line.owner_id, p_order_id, 'refund', -v_share,
            v_reference,
            jsonb_build_object(
              'provider', 'myfatoorah',
              'invoice_id', p.invoice_id,
              'supplier_scope', 'partner',
              'refund_amount_minor', p_amount_minor,
              'seller_deducted_minor', v_share
            )
          );
        else
          perform public.myfatoorah_financial_entry(
            line.owner_id, p_order_id, 'refund', -v_share,
            v_reference,
            jsonb_build_object(
              'provider', 'myfatoorah',
              'invoice_id', p.invoice_id,
              'supplier_scope', 'vendor',
              'refund_amount_minor', p_amount_minor,
              'seller_deducted_minor', v_share
            )
          );
        end if;

        v_remaining := v_remaining - v_gross;
      end if;
    end loop;

    if v_seller_count = 0 then
      raise exception 'order_has_no_seller';
    end if;

    -- Only a payment that is fully refunded loses its order and its cards.
    select coalesce(sum(amount_minor), 0) into v_refunded
    from public.myfatoorah_refunds
    where payment_id = p.id and status = 'completed';

    if v_refunded >= p.amount_minor then
      update public.orders
      set status = 'refunded', payment_status = 'refunded'
      where id = p_order_id;

      update public.myfatoorah_payments
      set payment_status = 'refunded', updated_at = now()
      where id = p.id;

      update public.vouchers
      set status = 'void', updated_at = now()
      where order_id = p_order_id
        and status in ('issued', 'claimed', 'active', 'partially_redeemed');
    end if;
  end if;

  return r;
end;
$$;

revoke all on function public.myfatoorah_payment_refunded(uuid, bigint, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.myfatoorah_payment_refunded(uuid, bigint, text, text, jsonb)
  to service_role;

-- ---------------------------------------------------------------------------
-- 2. Admin payment ledger totals
-- ---------------------------------------------------------------------------
create or replace function public.admin_payment_totals(
  p_since timestamptz default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_payments bigint := 0;
  v_refunded_payments bigint := 0;
  v_invoice bigint := 0;
  v_deposit bigint := 0;
  v_gateway bigint := 0;
  v_net bigint := 0;
  v_customer_fee bigint := 0;
  v_vendor_commission bigint := 0;
  v_refunds bigint := 0;
begin
  if not public.is_admin() then
    raise exception 'not_authorized';
  end if;

  -- One row per paid payment with what was actually deposited with sellers
  -- (confirmed share first) so net revenue can be derived per payment.
  with paid as (
    select
      p.id,
      p.amount_minor,
      coalesce(p.gateway_fee_minor, 0) as gateway_fee_minor,
      p.platform_net_minor,
      coalesce((
        select sum(coalesce(a.deposit_share_minor, a.proposed_deposit_share_minor, 0))
        from public.myfatoorah_payment_allocations a
        where a.payment_id = p.id
      ), 0) as deposit_minor
    from public.myfatoorah_payments p
    where p.payment_status = 'paid'
      and (p_since is null or p.paid_at >= p_since)
  )
  select
    count(*),
    coalesce(sum(paid.amount_minor), 0),
    coalesce(sum(paid.deposit_minor), 0),
    coalesce(sum(paid.gateway_fee_minor), 0),
    -- platform_net_minor only exists for payments confirmed after 0198. For
    -- older rows the platform nets whatever is left of the collected amount
    -- once the seller deposit and the gateway fee are taken out.
    coalesce(sum(coalesce(
      paid.platform_net_minor,
      paid.amount_minor - paid.deposit_minor - paid.gateway_fee_minor
    )), 0)
  into v_payments, v_invoice, v_deposit, v_gateway, v_net
  from paid;

  select count(*) into v_refunded_payments
  from public.myfatoorah_payments p
  where p.payment_status = 'refunded'
    and (p_since is null or p.paid_at >= p_since);

  -- The fee/commission split recorded on the paid order lines.
  select
    coalesce(sum(oi.service_fee_minor), 0),
    coalesce(sum(oi.commission_minor), 0)
  into v_customer_fee, v_vendor_commission
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where o.payment_status = 'paid'
    and o.payment_provider = 'myfatoorah'
    and (p_since is null or o.paid_at >= p_since);

  select coalesce(sum(r.amount_minor), 0) into v_refunds
  from public.myfatoorah_refunds r
  where r.status = 'completed'
    and (p_since is null or r.completed_at >= p_since);

  return jsonb_build_object(
    'payments', v_payments,
    'refunded_payments', v_refunded_payments,
    'invoice_minor', v_invoice,
    'deposit_minor', v_deposit,
    'gateway_fee_minor', v_gateway,
    'platform_net_minor', v_net,
    'customer_fee_minor', v_customer_fee,
    'vendor_commission_minor', v_vendor_commission,
    'refunds_minor', v_refunds
  );
end;
$$;

revoke all on function public.admin_payment_totals(timestamptz) from public, anon;
grant execute on function public.admin_payment_totals(timestamptz) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Demo orders: standard tier, base-amount split
-- ---------------------------------------------------------------------------
create or replace function public.create_demo_order(
  p_product_id uuid,
  p_variant_id uuid default null,
  p_amount_minor bigint default null,
  p_buy_for_self boolean default true,
  p_recipient_name text default null,
  p_recipient_email text default null,
  p_message text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_product public.products%rowtype;
  v_vendor public.vendors%rowtype;
  v_partner public.enterprise_partners%rowtype;
  v_variant public.product_variants%rowtype;
  v_self boolean := coalesce(p_buy_for_self, true);
  v_unit bigint;
  v_fee bigint;
  v_total bigint;
  v_commission bigint;
  v_share bigint;
  v_order_id uuid;
  v_order_ref text;
  v_invoice text;
  v_sender_name text;
  v_recipient_name text;
  v_recipient_email text;
  v_claim_token text;
  v_fulfilment jsonb;
  v_fee_pct numeric := 3.6;
  v_vendor_pct numeric := 5;
  v_setting jsonb;
begin
  if v_uid is null then
    raise exception 'unauthorized';
  end if;

  select value into v_setting from public.system_settings where key = 'pricing.service_fee_percent';
  if v_setting is not null and jsonb_typeof(v_setting) = 'number' then
    v_fee_pct := greatest(0, least(100, (v_setting #>> '{}')::numeric));
  end if;
  select value into v_setting from public.system_settings where key = 'pricing.vendor_commission_percent';
  if v_setting is not null and jsonb_typeof(v_setting) = 'number' then
    v_vendor_pct := greatest(0, least(100, (v_setting #>> '{}')::numeric));
  end if;

  select * into v_product from public.products where id = p_product_id;
  if not found or not v_product.is_active or v_product.status <> 'published' then
    raise exception 'product_unavailable';
  end if;
  if v_product.fulfilment_type = 'enterprise_code' then
    raise exception 'product_unavailable';
  end if;

  if v_product.vendor_id is not null then
    select * into v_vendor from public.vendors where id = v_product.vendor_id;
    if not found or v_vendor.status <> 'approved' then
      raise exception 'vendor_unavailable';
    end if;
  elsif v_product.partner_id is not null then
    select * into v_partner from public.enterprise_partners where id = v_product.partner_id;
    if not found or v_partner.status <> 'active' then
      raise exception 'vendor_unavailable';
    end if;
  else
    raise exception 'product_unavailable';
  end if;

  if p_variant_id is not null then
    select * into v_variant
    from public.product_variants
    where id = p_variant_id and product_id = p_product_id and active;
    if not found then
      raise exception 'variant_unavailable';
    end if;
    v_unit := coalesce(nullif(v_variant.price_minor, 0), v_variant.amount_minor, 0);
  else
    v_unit := coalesce(p_amount_minor, 0);
    if v_unit <= 0 and v_product.preset_amounts_minor is not null then
      v_unit := coalesce(v_product.preset_amounts_minor[1], 0);
    end if;
    if v_unit <= 0 then
      v_unit := coalesce(v_product.min_amount_minor, 0);
    end if;
  end if;
  if v_unit <= 0 then
    raise exception 'invalid_amount';
  end if;
  if coalesce(v_product.min_amount_minor, 0) > 0 and v_unit < v_product.min_amount_minor then
    raise exception 'invalid_amount';
  end if;
  if coalesce(v_product.max_amount_minor, 0) > 0 and v_unit > v_product.max_amount_minor then
    raise exception 'invalid_amount';
  end if;

  -- Fees are a percentage of the base (face) value.
  v_fee := round(v_unit::numeric * v_fee_pct / 100)::bigint;
  v_total := v_unit + v_fee;
  v_commission := round(v_unit::numeric * v_vendor_pct / 100)::bigint;
  v_share := v_unit - v_commission;

  select nullif(full_name, ''), nullif(email, '')
    into v_sender_name, v_recipient_email
  from public.profiles
  where id = v_uid;

  if v_self then
    v_recipient_name := coalesce(v_sender_name, 'Demo customer');
    v_recipient_email := coalesce(v_recipient_email, '');
  else
    if nullif(btrim(coalesce(p_recipient_name, '')), '') is null
       or nullif(btrim(coalesce(p_recipient_email, '')), '') is null then
      raise exception 'invalid_recipient';
    end if;
    v_recipient_name := btrim(p_recipient_name);
    v_recipient_email := btrim(p_recipient_email);
  end if;

  v_order_ref := 'DEMO-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  v_invoice := 'demo-' || replace(gen_random_uuid()::text, '-', '');

  insert into public.orders (
    buyer_id, order_ref, currency, subtotal_minor, fee_minor, total_minor,
    status, payment_status, payment_provider, payment_reference,
    provider_invoice_id, sender_name, recipient_name, recipient_email,
    gift_message, delivery_method, offer_snapshot, paid_at,
    pricing_tier, customer_fee_rate, vendor_fee_rate
  )
  values (
    v_uid, v_order_ref, coalesce(v_product.currency, 'QAR'), v_unit, v_fee, v_total,
    'paid', 'paid', 'demo', 'demo:' || v_invoice,
    v_invoice, v_sender_name, v_recipient_name, v_recipient_email,
    nullif(btrim(coalesce(p_message, '')), ''), 'in_app',
    jsonb_build_object(
      'title', v_product.title,
      'title_ar', v_product.title_ar,
      'vendor_name', coalesce(v_vendor.name, v_partner.name),
      'fulfilment_type', v_product.fulfilment_type
    ),
    now(),
    'standard', v_fee_pct, v_vendor_pct
  )
  returning id into v_order_id;

  perform set_config('mf.internal', '1', true);

  insert into public.order_items (
    order_id, product_id, product_variant_id, enterprise_product_id,
    vendor_id, quantity, unit_price_minor, service_fee_minor, total_minor,
    commission_minor, vendor_share_minor, currency, buy_for_self,
    recipient_name, recipient_email, delivery_method, gift_message
  )
  values (
    v_order_id, v_product.id, case when p_variant_id is null then null else v_variant.id end,
    v_product.enterprise_product_id,
    v_product.vendor_id, 1, v_unit, v_fee, v_total,
    v_commission, v_share, coalesce(v_product.currency, 'QAR'), v_self,
    v_recipient_name, v_recipient_email, 'in_app',
    nullif(btrim(coalesce(p_message, '')), '')
  );

  v_claim_token := encode(extensions.gen_random_bytes(32), 'hex');

  select public.myfatoorah_fulfill_order(
    v_invoice,
    jsonb_build_array(
      jsonb_build_object(
        'claim_token_hash', encode(extensions.digest(v_claim_token, 'sha256'), 'hex'),
        'card_code_hash', encode(extensions.digest(extensions.gen_random_bytes(24), 'sha256'), 'hex')
      )
    )
  ) into v_fulfilment;

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_ref', v_order_ref,
    'voucher_ids', coalesce(v_fulfilment -> 'voucher_ids', '[]'::jsonb),
    'unit_price_minor', v_unit,
    'service_fee_minor', v_fee,
    'total_minor', v_total,
    'commission_minor', v_commission,
    'vendor_share_minor', v_share,
    'claim_token', case when v_self then null else v_claim_token end
  );
end;
$$;

revoke all on function public.create_demo_order(uuid, uuid, bigint, boolean, text, text, text)
  from public, anon;
grant execute on function public.create_demo_order(uuid, uuid, bigint, boolean, text, text, text)
  to authenticated;

create or replace function public.create_demo_basket_payment(
  p_basket_id uuid,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_basket public.gift_baskets%rowtype;
  v_line jsonb;
  v_product public.products%rowtype;
  v_amount bigint;
  v_fee bigint;
  v_total bigint;
  v_commission bigint;
  v_share bigint;
  v_subtotal bigint := 0;
  v_fee_total bigint := 0;
  v_total_all bigint := 0;
  v_currency text := 'QAR';
  v_order_id uuid;
  v_order_ref text;
  v_invoice text;
  v_result jsonb;
  v_fee_pct numeric := 3.6;
  v_vendor_pct numeric := 5;
  v_setting jsonb;
begin
  if v_uid is null then
    raise exception 'unauthorized';
  end if;
  if p_basket_id is null then
    raise exception 'basket_not_found';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'invalid_request';
  end if;

  select value into v_setting from public.system_settings where key = 'pricing.service_fee_percent';
  if v_setting is not null and jsonb_typeof(v_setting) = 'number' then
    v_fee_pct := greatest(0, least(100, (v_setting #>> '{}')::numeric));
  end if;
  select value into v_setting from public.system_settings where key = 'pricing.vendor_commission_percent';
  if v_setting is not null and jsonb_typeof(v_setting) = 'number' then
    v_vendor_pct := greatest(0, least(100, (v_setting #>> '{}')::numeric));
  end if;

  select * into v_basket from public.gift_baskets where id = p_basket_id;
  if not found then
    raise exception 'basket_not_found';
  end if;
  if v_basket.status <> 'open' then
    raise exception 'basket_closed';
  end if;

  if not exists (
    select 1 from public.gift_basket_participants p
    where p.basket_id = p_basket_id and p.user_id = v_uid
  ) then
    raise exception 'not_a_participant';
  end if;

  v_order_ref := 'DEMO-GB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  v_invoice := 'demo-gb-' || replace(gen_random_uuid()::text, '-', '');

  insert into public.orders (
    buyer_id, basket_id, order_ref, currency, subtotal_minor, fee_minor, total_minor,
    status, payment_status, payment_provider, payment_reference,
    provider_invoice_id, recipient_name, delivery_method, paid_at,
    pricing_tier, customer_fee_rate, vendor_fee_rate
  )
  values (
    v_uid, p_basket_id, v_order_ref, v_currency, 0, 0, 0,
    'paid', 'paid', 'demo', 'demo:' || v_invoice,
    v_invoice, v_basket.recipient_name, 'in_app', now(),
    'standard', v_fee_pct, v_vendor_pct
  )
  returning id into v_order_id;

  perform set_config('mf.internal', '1', true);

  for v_line in select value from jsonb_array_elements(p_items) loop
    select * into v_product
    from public.products
    where id = (v_line ->> 'productId')::uuid;

    if not found or not v_product.is_active
       or (v_product.vendor_id is null and v_product.partner_id is null) then
      raise exception 'product_unavailable';
    end if;

    v_amount := coalesce((v_line ->> 'amountMinor')::bigint, 0);
    if v_amount <= 0 then
      raise exception 'invalid_amount';
    end if;
    if coalesce(v_product.min_amount_minor, 0) > 0 and v_amount < v_product.min_amount_minor then
      raise exception 'invalid_amount';
    end if;
    if coalesce(v_product.max_amount_minor, 0) > 0 and v_amount > v_product.max_amount_minor then
      raise exception 'invalid_amount';
    end if;

    v_fee := round(v_amount::numeric * v_fee_pct / 100)::bigint;
    v_total := v_amount + v_fee;
    v_commission := round(v_amount::numeric * v_vendor_pct / 100)::bigint;
    v_share := v_amount - v_commission;
    v_currency := coalesce(v_product.currency, v_currency);

    insert into public.order_items (
      order_id, product_id, enterprise_product_id, vendor_id, quantity,
      unit_price_minor, service_fee_minor, total_minor,
      commission_minor, vendor_share_minor, currency, recipient_name
    )
    values (
      v_order_id, v_product.id, v_product.enterprise_product_id, v_product.vendor_id, 1,
      v_amount, v_fee, v_total,
      v_commission, v_share, coalesce(v_product.currency, v_currency),
      v_basket.recipient_name
    );

    v_subtotal := v_subtotal + v_amount;
    v_fee_total := v_fee_total + v_fee;
    v_total_all := v_total_all + v_total;
  end loop;

  update public.orders
  set currency = v_currency,
      subtotal_minor = v_subtotal,
      fee_minor = v_fee_total,
      total_minor = v_total_all
  where id = v_order_id;

  select public.basket_fulfill_from_payment(v_order_id) into v_result;

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_ref', v_order_ref,
    'basket_id', p_basket_id,
    'added', coalesce((v_result ->> 'added')::integer, 0),
    'subtotal_minor', v_subtotal,
    'service_fee_minor', v_fee_total,
    'total_minor', v_total_all
  );
end;
$$;

revoke all on function public.create_demo_basket_payment(uuid, jsonb) from public, anon;
grant execute on function public.create_demo_basket_payment(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Reprice existing demo rows (no ledger entries were ever created for them)
-- ---------------------------------------------------------------------------
with repriced as (
  select
    oi.id,
    oi.unit_price_minor as base,
    round(oi.unit_price_minor::numeric * 3.6 / 100)::bigint as fee,
    round(oi.unit_price_minor::numeric * 5 / 100)::bigint as commission
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where o.payment_provider = 'demo'
)
update public.order_items oi
set service_fee_minor = r.fee,
    total_minor = r.base + r.fee,
    commission_minor = r.commission,
    vendor_share_minor = r.base - r.commission
from repriced r
where oi.id = r.id;

update public.orders o
set subtotal_minor = agg.base,
    fee_minor = agg.fee,
    total_minor = agg.base + agg.fee,
    pricing_tier = coalesce(o.pricing_tier, 'standard'),
    customer_fee_rate = coalesce(o.customer_fee_rate, 3.6),
    vendor_fee_rate = coalesce(o.vendor_fee_rate, 5)
from (
  select oi.order_id,
         coalesce(sum(oi.unit_price_minor), 0) as base,
         coalesce(sum(oi.service_fee_minor), 0) as fee
  from public.order_items oi
  group by oi.order_id
) agg
where o.id = agg.order_id
  and o.payment_provider = 'demo';
