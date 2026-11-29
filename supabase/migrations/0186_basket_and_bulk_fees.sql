-- 0186_basket_and_bulk_fees.sql
--
-- 1. Group-basket contributions are priced like a single-card purchase:
--    the customer pays face value plus the 3.6% service fee and the line
--    records the provider's 7% commission out of the fee-inclusive supplier
--    share, so the basket invoice reconciles exactly like the gift-card one.
-- 2. Bulk checkout charges its own 2.5% service fee and records a 3%
--    commission, again on the fee-inclusive share.
-- 3. The service fee is not part of what a gift card is worth: the card is
--    issued for the face value (order line total minus its service fee), and a
--    basket contribution counts its face value toward the shared box.

-- ---------------------------------------------------------------------------
-- 1. Basket contributions: fee + commission on every paid line
-- ---------------------------------------------------------------------------
create or replace function public.basket_fulfill_from_payment(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders;
  v_item record;
  v_name text;
  v_added integer := 0;
  v_row uuid;
begin
  perform set_config('mf.internal', '1', true);

  select * into o from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order_not_found';
  end if;
  if o.basket_id is null then
    return jsonb_build_object('is_basket', false, 'added', 0);
  end if;
  if o.payment_status <> 'paid' then
    raise exception 'payment_not_confirmed';
  end if;

  -- The payer must belong to the basket they are adding to.
  if not exists (
    select 1 from public.gift_basket_participants p
    where p.basket_id = o.basket_id and p.user_id = o.buyer_id
  ) then
    raise exception 'not_a_participant';
  end if;

  select coalesce(nullif(full_name, ''), 'Tazella customer')
    into v_name
  from public.profiles
  where id = o.buyer_id;
  v_name := coalesce(v_name, 'Tazella customer');

  for v_item in
    select
      oi.id,
      oi.product_id,
      oi.vendor_id,
      -- The shared box holds the card's face value; the service fee the payer
      -- was charged is not part of the gift.
      greatest(oi.total_minor - coalesce(oi.service_fee_minor, 0), 0) as amount_minor,
      pr.title,
      pr.icon,
      pr.tone,
      pr.image_url,
      coalesce(v.name, ep.name) as business_name,
      coalesce(v.logo_url, ep.logo_url) as logo_url,
      coalesce(v.banner_url, ep.banner_url) as banner_url
    from public.order_items oi
    left join public.products pr on pr.id = oi.product_id
    left join public.vendors v on v.id = oi.vendor_id
    left join public.enterprise_partners ep on ep.id = pr.partner_id
    where oi.order_id = o.id
    order by oi.created_at, oi.id
  loop
    v_row := null;

    insert into public.gift_basket_items (
      basket_id, offer_id, vendor_id, vendor_name, title, amount_minor,
      emoji, tone, logo_url, banner_url, added_by, added_by_name, order_item_id
    )
    values (
      o.basket_id, v_item.product_id, v_item.vendor_id,
      coalesce(v_item.business_name, 'Tazella'),
      coalesce(v_item.title, 'Gift card'),
      v_item.amount_minor,
      v_item.icon, v_item.tone, v_item.logo_url, v_item.banner_url,
      o.buyer_id, v_name, v_item.id
    )
    on conflict (order_item_id) do nothing
    returning id into v_row;

    if v_row is not null then
      v_added := v_added + 1;

      insert into public.gift_basket_activity (
        basket_id, kind, actor_id, actor_name, item_title, amount_minor
      )
      values (
        o.basket_id, 'item_added', o.buyer_id, v_name,
        coalesce(v_item.title, 'Gift card'), v_item.amount_minor
      );
    end if;
  end loop;

  return jsonb_build_object('is_basket', true, 'added', v_added);
end;
$$;

revoke all on function public.basket_fulfill_from_payment(uuid) from public, anon, authenticated;
grant execute on function public.basket_fulfill_from_payment(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 2. Bulk checkout: 2.5% service fee, 3% commission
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
  v_lines jsonb[] := '{}';
  v_suppliers jsonb;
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
    status, payment_status, payment_provider, payment_reference, sender_name
  )
  values (
    v_uid,
    'BULK-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(gen_random_uuid()::text, 1, 8)),
    'QAR', 0, 0, 0, 'pending', 'unpaid', 'myfatoorah', v_reference,
    (select company_name from public.business_accounts where id = v_account)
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

    -- Bulk rates: 2.5% service fee, 3% provider commission on the
    -- fee-inclusive supplier share. Keep in step with
    -- supabase/functions/_shared/pricing.ts and web/lib/pricing.ts.
    v_fee := round(v_total * 2.5 / 100.0)::bigint;
    v_line_total := v_total + v_fee;
    v_commission := round(v_line_total * 3 / 100.0)::bigint;
    v_vendor_share := v_line_total - v_commission;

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
      v_line_total, greatest(v_offer.face_value_minor * v_qty - v_total, 0), v_commission, v_vendor_share,
      v_offer.currency, 'pending', 'unpaid', v_reference, v_checkout_order,
      jsonb_build_object(
        'unit_price_minor', v_unit,
        'quantity', v_qty,
        'service_fee_percent', 2.5,
        'service_fee_minor', v_fee,
        'commission_percent', 3,
        'commission_minor', v_commission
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
    v_lines := v_lines || jsonb_build_object(
      'supplierCode', v_supplier,
      'amountMinor', v_line_total
    );
    v_subtotal_minor := v_subtotal_minor + v_total;
    v_fee_total := v_fee_total + v_fee;
    v_total_minor := v_total_minor + v_line_total;
  end loop;

  update public.orders
  set subtotal_minor = v_subtotal_minor,
      fee_minor = v_fee_total,
      total_minor = v_total_minor
  where id = v_checkout_order;

  select coalesce(
    jsonb_agg(jsonb_build_object(
      'SupplierCode', supplier_code,
      'InvoiceShareMinor', amount_minor
    )),
    '[]'::jsonb
  )
  into v_suppliers
  from (
    select x ->> 'supplierCode' as supplier_code,
           sum((x ->> 'amountMinor')::bigint) as amount_minor
    from unnest(v_lines) as x
    group by 1
  ) s;

  return jsonb_build_object(
    'checkoutOrderId', v_checkout_order,
    'paymentReference', v_reference,
    'bulkOrderIds', to_jsonb(v_bulk_ids),
    'totalMinor', v_total_minor,
    'suppliers', v_suppliers
  );
end;
$$;

revoke all on function public.bulk_checkout_create(jsonb, text) from public, anon;
grant execute on function public.bulk_checkout_create(jsonb, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. A service fee is not card value: issue vouchers for the face value
-- ---------------------------------------------------------------------------
create or replace function public.myfatoorah_fulfill_order(
  p_provider_invoice_id text,
  p_hashes jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders;
  n integer := 0;
  i integer := 0;
  item record;
  h jsonb;
  v_card_id uuid;
  v_cards uuid[] := '{}';
begin
  perform set_config('mf.internal', '1', true);
  select * into o from public.orders where provider_invoice_id = p_provider_invoice_id for update;
  if not found then raise exception 'order_not_found'; end if;
  -- Idempotency is based on actual vouchers: confirming the payment marks the
  -- order paid, but that must not trick us into skipping issuance.
  select array_agg(id) into v_cards from public.vouchers where order_id = o.id;
  if coalesce(array_length(v_cards, 1), 0) > 0 then
    return jsonb_build_object('already_fulfilled', true, 'voucher_ids', to_jsonb(v_cards));
  end if;
  if o.payment_status <> 'paid' then raise exception 'payment_not_confirmed'; end if;

  select count(*) into n from public.order_items where order_id = o.id;
  if n = 0 then raise exception 'order_has_no_items'; end if;
  if jsonb_typeof(p_hashes) <> 'array' or jsonb_array_length(p_hashes) <> n then
    raise exception 'invalid_signature_array';
  end if;

  for item in
    select oi.*, pr.fulfilment_type as item_fulfilment_type,
           row_number() over (order by oi.created_at, oi.id) as rn
    from public.order_items oi
    join public.products pr on pr.id = oi.product_id
    where oi.order_id = o.id
  loop
    i := i + 1;
    h := p_hashes -> (i - 1);
    -- Partner codes are issued by the existing paid-order trigger
    -- (issue_enterprise_code). Do not create a Tazella voucher for them.
    if item.item_fulfilment_type = 'enterprise_code' then
      continue;
    end if;
    if h->>'claim_token_hash' is null or h->>'card_code_hash' is null then
      raise exception 'invalid_signature_array';
    end if;

    -- The line total includes the customer's service fee; the card is worth
    -- the face value only, so the fee is stripped before issuance.
    if item.item_fulfilment_type = 'experience' then
      select public.issue_session_card(
        item.product_id, o.id, o.buyer_id,
        greatest(coalesce(item.total_minor, 0) - coalesce(item.service_fee_minor, 0), 0),
        h->>'claim_token_hash', item.recipient_name, item.recipient_email, item.recipient_phone, o.scheduled_for
      ) into v_card_id;
    else
      select public.issue_gift_card(
        item.product_id, o.id, o.buyer_id,
        greatest(coalesce(item.total_minor, 0) - coalesce(item.service_fee_minor, 0), 0),
        h->>'claim_token_hash', item.recipient_name, item.recipient_email, item.recipient_phone, o.scheduled_for
      ) into v_card_id;
    end if;

    update public.vouchers
    set order_item_id = item.id,
        card_code_hash = h->>'card_code_hash',
        currency = coalesce(currency, o.currency),
        gift_message = coalesce(gift_message, item.gift_message),
        gift_cover_id = coalesce(gift_cover_id, item.gift_cover_id),
        gift_wrapping = coalesce(gift_wrapping, item.gift_wrapping),
        gift_media = coalesce(gift_media, item.gift_media)
    where id = v_card_id;

    v_cards := v_cards || v_card_id;
  end loop;

  return jsonb_build_object('already_fulfilled', false, 'voucher_ids', to_jsonb(v_cards));
end;
$$;

revoke all on function public.myfatoorah_fulfill_order(text, jsonb) from public, anon, authenticated;
grant execute on function public.myfatoorah_fulfill_order(text, jsonb) to service_role;
