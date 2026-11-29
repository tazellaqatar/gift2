-- 0191_fix_experience_issuance_fee.sql
-- Fixes experience-card issuance when the order line carries the customer
-- service fee.
--
-- 0185 added order_items.service_fee_minor and made order_items.total_minor
-- include that fee. 0186 then made myfatoorah_fulfill_order pass the face value
-- (total_minor - service_fee_minor) into issue_session_card. The ownership check
-- in 0153 still compared that face value with order_items.total_minor, so every
-- experience line whose fee was greater than zero failed with
-- 'invalid_order_for_issuance'. Monetary cards were unaffected because
-- issue_gift_card has no such comparison, which is why only experience gifts
-- broke (including the development "Pay (demo)" button, which fulfils through
-- the same function).
--
-- The face value of a line is unit_price_minor. Keep the ownership + amount
-- binding check, but compare against the column that actually holds the face
-- value.

create or replace function public.issue_session_card(
  p_offer_id uuid,
  p_order_id uuid,
  p_buyer_id uuid,
  p_original_value_minor bigint,
  p_claim_token_hash text,
  p_recipient_name text,
  p_recipient_email text,
  p_recipient_phone text,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card_id uuid;
  v_sessions integer;
  v_vendor_id uuid;
  v_code text;
begin
  select session_count, vendor_id into v_sessions, v_vendor_id
  from public.products
  where id = p_offer_id and fulfilment_type = 'experience';

  if v_sessions is null then
    raise exception 'offer is not a session offer';
  end if;

  -- Where an order id is supplied, the amount must come from that order's item
  -- for this buyer. Legitimate callers pass the line's face value, which is
  -- unit_price_minor (total_minor includes the service fee since 0185).
  if p_order_id is not null and not exists (
    select 1
    from public.orders o
    where o.id = p_order_id
      and o.buyer_id = p_buyer_id
      and exists (
        select 1
        from public.order_items oi
        where oi.order_id = o.id
          and oi.product_id = p_offer_id
          and oi.unit_price_minor = p_original_value_minor
      )
  ) then
    raise exception 'invalid_order_for_issuance';
  end if;

  v_code := public.generate_voucher_code();

  insert into public.vouchers (
    product_id, order_id, buyer_id, recipient_name, recipient_email,
    recipient_phone, initial_value_minor, claim_token_hash, expires_at,
    vendor_id, fulfilment_type, status, total_sessions, remaining_sessions, used_sessions,
    voucher_code, card_code_hash
  )
  values (
    p_offer_id, p_order_id, p_buyer_id, p_recipient_name, p_recipient_email,
    p_recipient_phone, p_original_value_minor, p_claim_token_hash, p_expires_at,
    v_vendor_id, 'experience', 'issued', v_sessions, v_sessions, 0,
    v_code, encode(extensions.digest(upper(v_code), 'sha256'), 'hex')
  )
  returning id into v_card_id;

  -- The price is money, the entitlement is sessions.
  insert into public.ledger_entries (voucher_id, order_id, entry_type, amount_minor, sessions)
  values (v_card_id, p_order_id, 'issue', p_original_value_minor, v_sessions);

  return v_card_id;
end;
$$;

revoke all on function public.issue_session_card(uuid, uuid, uuid, bigint, text, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.issue_session_card(uuid, uuid, uuid, bigint, text, text, text, text, timestamptz) to service_role;
