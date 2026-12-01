-- 0198_revoke_demo_payment_rpcs.sql
-- Remove development/demo payment RPCs from production-exposed roles.
-- These functions minted paid orders/vouchers without real payment.

revoke all on function public.create_demo_order(uuid, uuid, bigint, boolean, text, text, text)
  from public, anon, authenticated;
revoke all on function public.create_demo_basket_payment(uuid, jsonb)
  from public, anon, authenticated;

drop function if exists public.create_demo_order(uuid, uuid, bigint, boolean, text, text, text);
drop function if exists public.create_demo_basket_payment(uuid, jsonb);
