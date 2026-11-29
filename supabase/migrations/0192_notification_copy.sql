-- 0192_notification_copy.sql
-- Notification bodies say "{{name}} sent you a gift card." and similar, but
-- the trigger only stored gift_id/voucher_code, so the app rendered a blank
-- name (" sent you a gift card."). Carry the name in the payload instead.
--
-- Bulk fulfillment writes one batched row with {bulk_order_id, count}; the app
-- renders its own plural copy for those, so this function leaves them alone.

create or replace function public.notify_on_voucher_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text;
  v_title text;
  v_body text;
  v_name text;
begin
  -- Bulk fulfillment sets this flag and writes one batched notification.
  if current_setting('tazella.bulk_fulfill', true) = '1' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    v_kind := 'received';
    v_title := 'notifications.received';
    v_body := 'notifications.receivedBody';
    -- The sender is the buyer; the recipient is the notification's owner.
    select full_name into v_name from public.profiles where id = new.buyer_id;
  elsif new.delivery_status = 'delivered'
        and old.delivery_status is distinct from 'delivered' then
    v_kind := 'delivered';
    v_title := 'notifications.delivered';
    v_body := 'notifications.deliveredBody';
    v_name := new.recipient_name;
  elsif new.status = 'claimed' and old.status is distinct from 'claimed' then
    v_kind := 'opened';
    v_title := 'notifications.opened';
    v_body := 'notifications.openedBody';
    select full_name into v_name from public.profiles where id = new.claimed_by;
  elsif new.status = 'redeemed' and old.status is distinct from 'redeemed' then
    v_kind := 'redeemed';
    v_title := 'notifications.redeemed';
    v_body := 'notifications.redeemedBody';
    select full_name into v_name from public.profiles where id = new.claimed_by;
  else
    return new;
  end if;

  if new.buyer_id is null then
    return new;
  end if;

  insert into public.notifications (user_id, kind, title_key, body_key, payload)
  values (
    new.buyer_id,
    v_kind,
    v_title,
    v_body,
    jsonb_build_object(
      'gift_id', new.id,
      'voucher_code', new.voucher_code,
      'name', nullif(btrim(coalesce(v_name, '')), '')
    )
  );

  return new;
end;
$$;
