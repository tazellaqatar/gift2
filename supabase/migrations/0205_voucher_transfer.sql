-- 0205_voucher_transfer.sql
-- Sending a card from your wallet to somebody else.
--
-- A transfer moves the whole card, not a slice of it: splitting a voucher
-- would need a new ledger child and would make refunds ambiguous. The original
-- buyer stays on the row (refunds and commission follow the purchase), while
-- the holder changes.
--
-- Two deliveries:
--   * the recipient already has a Tazella account — the card is claimed for
--     them in place and they get a notification;
--   * no account — the card goes back to 'issued', a fresh claim token is
--     minted, and the app returns the raw token once so the sender can share
--     the link.
--
-- The sender must be the current holder. Only the security-definer RPC writes
-- the row; the client has no update grant on vouchers (0137).

-- ---------------------------------------------------------------------------
-- 1. Transfer history
-- ---------------------------------------------------------------------------

create table if not exists public.voucher_transfers (
  id uuid primary key default gen_random_uuid(),
  voucher_id uuid not null references public.vouchers (id) on delete cascade,
  from_user_id uuid not null references auth.users (id) on delete cascade,
  -- Null when the gift was delivered as a claim link instead of in-app.
  to_user_id uuid references auth.users (id) on delete set null,
  recipient_name text,
  recipient_email text,
  recipient_phone text,
  message text,
  delivery_method text not null check (delivery_method in ('in_app', 'link')),
  created_at timestamptz not null default now()
);

create index if not exists voucher_transfers_voucher_idx
  on public.voucher_transfers (voucher_id, created_at desc);
create index if not exists voucher_transfers_sender_idx
  on public.voucher_transfers (from_user_id, created_at desc);
create index if not exists voucher_transfers_recipient_idx
  on public.voucher_transfers (to_user_id, created_at desc);

alter table public.voucher_transfers enable row level security;

drop policy if exists voucher_transfers_select on public.voucher_transfers;
create policy voucher_transfers_select on public.voucher_transfers
  for select using (
    from_user_id = auth.uid()
    or to_user_id = auth.uid()
    or public.is_admin()
  );

revoke all on public.voucher_transfers from anon, authenticated, public;
grant select on public.voucher_transfers to authenticated;
grant all on public.voucher_transfers to service_role;

-- ---------------------------------------------------------------------------
-- 2. Keep the purchase triggers out of a transfer
-- ---------------------------------------------------------------------------
--
-- A self-purchased card would otherwise be re-claimed for the original buyer
-- the moment a link transfer clears `claimed_by`, and the status change would
-- write a buyer notification that belongs to a different event. The RPC sets
-- this transaction-local flag and writes its own recipient notification.

create or replace function public.claim_self_purchased_voucher()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_buy_for_self boolean;
  v_buyer_id uuid;
begin
  if current_setting('tazella.voucher_transfer', true) = '1' then
    return new;
  end if;

  if new.order_item_id is null or new.claimed_by is not null then
    return new;
  end if;

  -- A card that has already been passed on must never return to the original
  -- buyer. The transfer row is written after the first link update (which the
  -- transaction-local flag covers above), so later updates are caught here.
  if exists (
    select 1 from public.voucher_transfers vt where vt.voucher_id = new.id
  ) then
    return new;
  end if;

  select oi.buy_for_self, o.buyer_id
    into v_buy_for_self, v_buyer_id
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where oi.id = new.order_item_id;

  if coalesce(v_buy_for_self, false) and v_buyer_id is not null then
    new.claimed_by := v_buyer_id;
    new.claimed_at := coalesce(new.claimed_at, now());
    if new.status = 'issued' then
      new.status := 'claimed';
    end if;
    new.claim_token_hash := null;
    new.updated_at := now();
  end if;

  return new;
end;
$$;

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

  -- A transfer writes its own notification for the new holder.
  if current_setting('tazella.voucher_transfer', true) = '1' then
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

-- ---------------------------------------------------------------------------
-- 3. The transfer itself
-- ---------------------------------------------------------------------------

create or replace function public.send_voucher(
  p_voucher_id uuid,
  p_recipient_name text,
  p_recipient_email text,
  p_recipient_phone text,
  p_message text
)
returns table (
  voucher_id uuid,
  delivery_method text,
  claim_token text,
  recipient_user_id uuid,
  recipient_name text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_voucher public.vouchers%rowtype;
  v_sender uuid := auth.uid();
  v_name text := nullif(btrim(coalesce(p_recipient_name, '')), '');
  v_email text := nullif(lower(btrim(coalesce(p_recipient_email, ''))), '');
  v_phone text := nullif(btrim(coalesce(p_recipient_phone, '')), '');
  v_message text := nullif(btrim(coalesce(p_message, '')), '');
  v_recipient public.profiles%rowtype;
  v_recipient_id uuid;
  v_recipient_name text;
  v_token text;
  v_delivery text;
  v_status public.voucher_status;
  v_sender_name text;
  v_balance bigint;
  v_sessions integer;
begin
  if v_sender is null then
    raise exception 'not signed in';
  end if;

  if p_voucher_id is null then
    raise exception 'voucher not found';
  end if;

  if v_email is null and v_phone is null then
    raise exception 'a recipient email or phone is required';
  end if;

  select * into v_voucher
  from public.vouchers
  where id = p_voucher_id
  for update;

  if not found then
    raise exception 'voucher not found';
  end if;

  if v_voucher.claimed_by is distinct from v_sender then
    raise exception 'not allowed';
  end if;

  if v_voucher.status not in ('issued', 'claimed', 'active', 'partially_redeemed') then
    raise exception 'this gift cannot be sent';
  end if;

  if v_voucher.expires_at is not null and v_voucher.expires_at <= now() then
    raise exception 'this gift has expired';
  end if;

  -- A scheduled gift is not spendable yet, so it is not transferable yet.
  if (
       v_voucher.scheduled_for is not null
       and v_voucher.scheduled_for > now()
       and coalesce(v_voucher.delivery_status, '') not in ('delivered', 'opened')
     )
     or (
       v_voucher.scheduled_for is null
       and coalesce(v_voucher.delivery_status, '') = 'scheduled'
     ) then
    raise exception 'this gift has not arrived yet';
  end if;

  if v_voucher.fulfilment_type = 'experience' then
    v_sessions := coalesce(v_voucher.remaining_sessions, 0);
    if v_sessions <= 0 then
      raise exception 'this gift has no sessions left';
    end if;
  else
    v_balance := coalesce(v_voucher.remaining_value_minor, 0);
    if v_balance <= 0 then
      raise exception 'this gift has no balance left';
    end if;
  end if;

  -- Prefer the precise email match. A phone match is the fallback for a
  -- recipient who signed up with a number, and if neither matches the card is
  -- delivered as a claim link instead.
  select p.* into v_recipient
  from public.profiles p
  join auth.users u on u.id = p.id
  where (
      v_email is not null
      and (
        lower(btrim(coalesce(p.email, ''))) = v_email
        or lower(btrim(coalesce(u.email, ''))) = v_email
      )
    )
    or (
      v_phone is not null
      and (
        (
          length(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g')) >= 8
          and regexp_replace(coalesce(p.phone, ''), '\D', '', 'g')
            = regexp_replace(v_phone, '\D', '', 'g')
        )
        or (
          length(regexp_replace(coalesce(u.phone, ''), '\D', '', 'g')) >= 8
          and regexp_replace(coalesce(u.phone, ''), '\D', '', 'g')
            = regexp_replace(v_phone, '\D', '', 'g')
        )
      )
    )
  order by case
    when v_email is not null
      and (
        lower(btrim(coalesce(p.email, ''))) = v_email
        or lower(btrim(coalesce(u.email, ''))) = v_email
      ) then 0
    else 1
  end
  limit 1;

  v_recipient_id := v_recipient.id;

  if v_recipient_id = v_sender then
    raise exception 'you cannot send a gift to yourself';
  end if;

  if v_recipient_id is not null then
    select full_name into v_sender_name from public.profiles where id = v_sender;
    v_recipient_name := coalesce(v_name, v_recipient.full_name, v_voucher.recipient_name);
    v_delivery := 'in_app';
    v_status := case when v_voucher.status = 'issued' then 'claimed' else v_voucher.status end;
  else
    v_recipient_name := coalesce(v_name, v_voucher.recipient_name);
    v_delivery := 'link';
    v_status := 'issued';
    v_token := encode(extensions.gen_random_bytes(32), 'hex');
  end if;

  -- Both triggers below are bought-purchase/status triggers that must not
  -- interpret this row change as a new purchase or a claim.
  perform set_config('tazella.voucher_transfer', '1', true);

  update public.vouchers
  set claimed_by = v_recipient_id,
      claimed_at = case when v_recipient_id is not null then now() else null end,
      status = v_status,
      claim_token_hash = case
        when v_token is null then null
        else encode(extensions.digest(v_token, 'sha256'), 'hex')
      end,
      recipient_name = v_recipient_name,
      recipient_email = v_email,
      recipient_phone = v_phone,
      gift_message = coalesce(v_message, v_voucher.gift_message),
      scheduled_for = null,
      -- The transfer is immediate; leaving an old 'scheduled' flag behind
      -- would make the recipient's wallet treat the card as still waiting.
      delivery_status = 'delivered',
      updated_at = now()
  where id = v_voucher.id;

  if v_recipient_id is not null then
    insert into public.notifications (user_id, kind, title_key, body_key, payload)
    values (
      v_recipient_id,
      'transfer',
      'notifications.transferTitle',
      'notifications.transferBody',
      jsonb_build_object('gift_id', v_voucher.id, 'name', v_sender_name)
    );
  end if;

  insert into public.voucher_transfers (
    voucher_id, from_user_id, to_user_id, recipient_name, recipient_email,
    recipient_phone, message, delivery_method
  )
  values (
    v_voucher.id, v_sender, v_recipient_id, v_recipient_name, v_email,
    v_phone, v_message, v_delivery
  );

  perform public.write_audit(
    'voucher_transferred',
    'voucher',
    v_voucher.id::text,
    jsonb_build_object(
      'claimed_by', v_voucher.claimed_by,
      'status', v_voucher.status
    ),
    jsonb_build_object(
      'claimed_by', v_recipient_id,
      'status', v_status,
      'delivery_method', v_delivery
    )
  );

  return query
    select v_voucher.id, v_delivery, v_token, v_recipient_id, v_recipient_name;
end;
$$;

revoke all on function public.send_voucher(uuid, text, text, text, text) from public;
grant execute on function public.send_voucher(uuid, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Do not let an earlier buyer reclaim a re-gifted card
-- ---------------------------------------------------------------------------
--
-- `buyer_id` stays on the original purchase, so a recipient who re-gifts a
-- card leaves it visible to the original buyer as a "sent" card. That buyer
-- must not be able to use buyer_claim_link to mint themselves a new link and
-- take the card back. The original buyer may still resend a card they sent
-- themselves (from_user_id = buyer_id), which is an ordinary resend.

create or replace function public.buyer_claim_link(p_voucher_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_voucher public.vouchers%rowtype;
  v_token text;
begin
  if auth.uid() is null then
    raise exception 'not allowed';
  end if;

  select * into v_voucher
  from public.vouchers
  where id = p_voucher_id
  for update;

  if not found then
    raise exception 'voucher not found';
  end if;

  if v_voucher.buyer_id is distinct from auth.uid() then
    raise exception 'not allowed';
  end if;

  if v_voucher.claimed_by is not null then
    raise exception 'this gift has already been claimed';
  end if;

  if v_voucher.status not in ('issued', 'claimed') then
    raise exception 'this gift can no longer be claimed';
  end if;

  if exists (
    select 1
    from public.voucher_transfers vt
    where vt.voucher_id = p_voucher_id
      and vt.from_user_id is distinct from v_voucher.buyer_id
  ) then
    raise exception 'this gift was sent on by its recipient';
  end if;

  if exists (select 1 from public.bulk_order_vouchers where voucher_id = p_voucher_id) then
    raise exception 'this voucher belongs to a bulk order; resend it from the business dashboard';
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  update public.vouchers
  set claim_token_hash = encode(extensions.digest(v_token, 'sha256'), 'hex'),
      updated_at = now()
  where id = p_voucher_id;

  return v_token;
end;
$$;

revoke all on function public.buyer_claim_link(uuid) from public;
grant execute on function public.buyer_claim_link(uuid) to authenticated;
