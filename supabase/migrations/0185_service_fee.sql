-- 0185_service_fee.sql
-- The customer pays a 3.6% service fee on top of the gift-card amount.
--
-- The fee gets its own order-line column so reports can separate it from
-- gift-card value. It is included in the line total, which means it is also
-- part of the supplier invoice share and of orders.total_minor; the provider
-- applies its commission to that share.

alter table public.order_items
  add column if not exists service_fee_minor bigint not null default 0
    check (service_fee_minor >= 0);

comment on column public.order_items.service_fee_minor is
  'Customer service fee added on top of unit_price_minor; included in total_minor and the supplier invoice share.';
