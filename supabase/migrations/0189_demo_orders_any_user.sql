-- 0189_demo_orders_any_user.sql
-- A development tool for walking the app's gift-card flows without paying.
--
-- 0188 limited it to admins, which made the checkout's demo button unusable for
-- the ordinary test accounts a tester signs in with. Any authenticated user can
-- now create a demo order. The function is still SECURITY DEFINER because it
-- writes orders, items and vouchers that the normal RLS policies keep to the
-- service role, and the p_buy_for_self/recipient inputs never choose whose
-- account the order belongs to: the buyer is always auth.uid().
--
-- Because this mints cards without payment, it is for development builds only
-- (the app's button is compiled in with __DEV__) and must not be exposed to
-- real customers. Disable it by revoking execute on create_demo_order.
--
-- Money: a demo order deliberately does NOT create a myfatoorah_payments row or
-- a financial_ledger entry. The order is marked payment_provider = 'demo' and
-- uses a DEMO- order reference, so vendor balances, payouts and settlement
-- reports are untouched. The order still records the same per-line service fee,
-- commission and vendor share a real checkout writes, so screens that display
-- the split agree with production.
--
-- Pricing mirrors supabase/functions/_shared/pricing.ts: a 3.6% service fee on
-- face value and a 7% commission on the fee-inclusive line total.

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
begin
  if v_uid is null then
    raise exception 'unauthorized';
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

  v_fee := round(v_unit::numeric * 3.6 / 100)::bigint;
  v_total := v_unit + v_fee;
  v_commission := round(v_total::numeric * 7 / 100)::bigint;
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
