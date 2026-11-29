-- 0184_self_purchase_gift.sql
-- "Buy for myself": the buyer receives the card in their own wallet.
--
-- A self-purchase is marked on the order line. Voucher issuance stays the one
-- place that creates a card, so a trigger claims the card for the buyer when
-- the line is a self-purchase. That covers money cards, experience packages
-- and partner codes without changing each issuer.
--
-- Money and session cards are inserted without `order_item_id` and get it in
-- the fulfilment update, while partner codes insert it directly. The trigger
-- therefore runs on both insert and update, and only while the card has not
-- been claimed yet, so normal redemptions never re-claim it.

alter table public.order_items
  add column if not exists buy_for_self boolean not null default false;

-- The wallet treats a voucher as received when claimed_by is the signed-in
-- account, so a self-purchase is claimed at the moment it is issued instead of
-- waiting for a claim link that would go back to the same person.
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
  if new.order_item_id is null or new.claimed_by is not null then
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

drop trigger if exists vouchers_claim_self_purchase on public.vouchers;
create trigger vouchers_claim_self_purchase
  before insert or update on public.vouchers
  for each row execute function public.claim_self_purchased_voucher();
