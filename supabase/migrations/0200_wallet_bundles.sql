-- 0200_wallet_bundles.sql
-- Wallet-era product kinds: gift cards, prepaid bundles/passes, experiences,
-- memberships and store credit.
--
-- Gift cards and experience packages keep their existing shape. A bundle stores
-- the prepaid quantity, the bundle price and the à la carte unit price so the
-- customer app can show the saving before checkout. The money itself still
-- flows customer -> MyFatoorah -> vendor; Tazella only stores the redeemable
-- card and its balance.

alter table public.products
  add column if not exists product_kind text not null default 'gift_card';
alter table public.products
  add column if not exists bundle_quantity integer;
alter table public.products
  add column if not exists bundle_price_minor bigint;
alter table public.products
  add column if not exists unit_price_minor bigint;
alter table public.products
  add column if not exists savings_minor bigint;
alter table public.products
  add column if not exists savings_percent numeric(5, 2);

-- Existing experience gifts are experiences, not gift cards.
update public.products
set product_kind = 'experience'
where fulfilment_type = 'experience' and product_kind = 'gift_card';

alter table public.products
  drop constraint if exists products_product_kind_check;
alter table public.products
  add constraint products_product_kind_check check (
    product_kind in ('gift_card', 'bundle', 'experience', 'membership', 'store_credit')
  );

-- A bundle must be cheaper than buying the same quantity one by one.
alter table public.products
  drop constraint if exists products_bundle_shape;
alter table public.products
  add constraint products_bundle_shape check (
    product_kind <> 'bundle' or (
      bundle_quantity is not null and bundle_quantity > 0
      and bundle_price_minor is not null and bundle_price_minor > 0
      and unit_price_minor is not null and unit_price_minor > 0
      and bundle_price_minor < unit_price_minor * bundle_quantity
    )
  );

create index if not exists products_kind_idx on public.products (product_kind, status, is_active);

comment on column public.products.product_kind is
  'gift_card | bundle | experience | membership | store_credit';
comment on column public.products.bundle_quantity is
  'Number of sessions/items included in a prepaid bundle.';
comment on column public.products.bundle_price_minor is
  'Prepaid bundle price in fils.';
comment on column public.products.unit_price_minor is
  'Normal à la carte unit price in fils, used to show the bundle saving.';
comment on column public.products.savings_minor is
  'Computed saving (unit_price * quantity - bundle_price) in fils.';
comment on column public.products.savings_percent is
  'Computed saving percentage for display.';
