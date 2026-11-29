-- 0193_notification_sent_copy.sql
-- The purchase notification was sent to the buyer but worded as if the buyer
-- had received a gift ("Gift received / X sent you a gift card"). The buyer is
-- the sender; the recipient claims through a link and has no account yet.
-- Self-purchases ("buy for myself") are not sent to anybody at all — they just
-- land in My Gifts, so they get their own short notice.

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
  v_buyer_email text;
  v_self boolean;
begin
  -- Bulk fulfillment sets this flag and writes one batched notification.
  if current_setting('tazella.bulk_fulfill', true) = '1' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    v_kind := 'received';
    select email into v_buyer_email from public.profiles where id = new.buyer_id;
    -- A self-purchase keeps the buyer's own email as the recipient.
    v_self := nullif(btrim(coalesce(new.recipient_email, '')), '') is not null
              and lower(btrim(new.recipient_email)) = lower(btrim(coalesce(v_buyer_email, '')));
    if v_self then
      v_title := 'notifications.selfAdded';
      v_body := 'notifications.selfAddedBody';
    else
      v_title := 'notifications.sent';
      v_body := 'notifications.sentBody';
      v_name := nullif(btrim(coalesce(new.recipient_name, '')), '');
    end if;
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
      'name', v_name
    )
  );

  return new;
end;
$$;

-- Fix the wording of notices already in the inbox.
update public.notifications n
set title_key = 'notifications.selfAdded',
    body_key = 'notifications.selfAddedBody'
from public.vouchers v, public.profiles p
where n.body_key = 'notifications.receivedBody'
  and n.payload ->> 'gift_id' = v.id::text
  and v.buyer_id = p.id
  and nullif(btrim(coalesce(v.recipient_email, '')), '') is not null
  and lower(btrim(v.recipient_email)) = lower(btrim(coalesce(p.email, '')));

update public.notifications
set title_key = 'notifications.sent',
    body_key = 'notifications.sentBody'
where body_key = 'notifications.receivedBody'
  and not (payload ? 'bulk_order_id');
