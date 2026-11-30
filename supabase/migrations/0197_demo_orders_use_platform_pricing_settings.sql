-- 0197_demo_orders_use_platform_pricing_settings.sql
-- Demo order RPCs now read platform pricing rates from system_settings so admin
-- changes to pricing.platform_commission_percent / pricing.service_fee_percent
-- apply to demo purchases too.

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
  v_commission_pct numeric := 8.6;
  v_setting jsonb;
begin
  if v_uid is null then
    raise exception 'unauthorized';
  end if;

  select value into v_setting from public.system_settings where key = 'pricing.service_fee_percent';
  if v_setting is not null and jsonb_typeof(v_setting) = 'number' then
    v_fee_pct := greatest(0, least(100, (v_setting #>> '{}')::numeric));
  end if;
  select value into v_setting from public.system_settings where key = 'pricing.platform_commission_percent';
  if v_setting is not null and jsonb_typeof(v_setting) = 'number' then
    v_commission_pct := greatest(0, least(100, (v_setting #>> '{}')::numeric));
  end if;

  select * into v_product from public.products where id = p_product_id;
  if not found or not v_product.is_active or v_product.status <> 'published' then
    raise exception 'product_unavailable';
  end if;
  -- Partner codes come from allocated inventory and are issued by the paid
  -- order trigger, not by this flow.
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

  -- Price: a package fixes it, an open-value card accepts the requested amount
  -- or falls back to its first preset (then its minimum).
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

  v_fee := round(v_unit::numeric * v_fee_pct / 100)::bigint;
  v_total := v_unit + v_fee;
  v_commission := round(v_total::numeric * v_commission_pct / 100)::bigint;
  v_share := v_total - v_commission;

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
    gift_message, delivery_method, offer_snapshot, paid_at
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
    now()
  )
  returning id into v_order_id;

  -- Demo orders are not real exposure: skip the vendor unredeemed cap so a
  -- test order is never rejected because of live limits.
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

  -- Issue the card through the same fulfilment function a confirmed payment
  -- uses, so experience cards, gift art and the self-purchase claim trigger
  -- all behave exactly as they do in production. The claim token is returned
  -- once for a gift sent to someone else; only its hash is stored.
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
  v_commission_pct numeric := 8.6;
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
  select value into v_setting from public.system_settings where key = 'pricing.platform_commission_percent';
  if v_setting is not null and jsonb_typeof(v_setting) = 'number' then
    v_commission_pct := greatest(0, least(100, (v_setting #>> '{}')::numeric));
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
    provider_invoice_id, recipient_name, delivery_method, paid_at
  )
  values (
    v_uid, p_basket_id, v_order_ref, v_currency, 0, 0, 0,
    'paid', 'paid', 'demo', 'demo:' || v_invoice,
    v_invoice, v_basket.recipient_name, 'in_app', now()
  )
  returning id into v_order_id;

  -- Demo orders are not real exposure: skip the vendor unredeemed cap.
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
    v_commission := round(v_total::numeric * v_commission_pct / 100)::bigint;
    v_share := v_total - v_commission;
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

  -- Same fulfilment the confirmation endpoint uses; it re-checks the basket is
  -- open, the buyer is a participant and the order is paid.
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
