-- 0190_demo_basket_payments.sql
-- Development counterpart of create-basket-payment: a group-basket
-- contribution that is paid without a MyFatoorah invoice.
--
-- Any authenticated basket participant may use it (the checkout's demo button
-- is compiled in with __DEV__). It writes the same priced order line as the real
-- contribution function — 3.6% service fee and 7% commission on the
-- fee-inclusive line — then hands the paid lines to basket_fulfill_from_payment,
-- the same RPC the payment confirmation uses, so cards enter the shared box
-- exactly as they do after a real payment.
--
-- Like create_demo_order (0189) it does not create a myfatoorah_payments row or
-- a financial_ledger entry, so vendor balances, payouts and settlement reports
-- are untouched. Orders carry a DEMO-GB- reference and payment_provider 'demo'.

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

    v_fee := round(v_amount::numeric * 3.6 / 100)::bigint;
    v_total := v_amount + v_fee;
    v_commission := round(v_total::numeric * 7 / 100)::bigint;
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
