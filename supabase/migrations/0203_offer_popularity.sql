-- 0203_offer_popularity.sql
-- "Popular this week" from real activity (paid purchases and redemptions)
-- instead of a rating/newest approximation.
--
-- The view aggregates only counts: no customer, order or card identifier is
-- exposed. It runs with owner rights (security_invoker = false) so the public
-- app can read the aggregate without being able to read the underlying orders.

create or replace view public.offer_popularity as
  select
    p.id as offer_id,
    coalesce(s.units, 0)::bigint as sold_units,
    coalesce(r.uses, 0)::bigint as redemption_count,
    (coalesce(s.units, 0) * 2 + coalesce(r.uses, 0))::bigint as score
  from public.products p
  left join (
    select oi.product_id, sum(oi.quantity)::bigint as units
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where o.status = 'paid'
    group by oi.product_id
  ) s on s.product_id = p.id
  left join (
    select v.product_id, count(*)::bigint as uses
    from public.redemptions r
    join public.vouchers v on v.id = r.voucher_id
    where r.status = 'completed'
    group by v.product_id
  ) r on r.product_id = p.id
  where p.status = 'published'
    and p.is_active;

comment on view public.offer_popularity is
  'Public aggregate: paid units and completed redemptions per published product.';

-- Ordered ids for the app's "Popular this week" shelf. Only ids leave the
-- database, so the app keeps using its normal catalogue select.
create or replace function public.popular_offer_ids(p_limit integer default 12)
returns table (offer_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select v.offer_id
  from public.offer_popularity v
  where v.score > 0
  order by v.score desc, v.offer_id
  limit greatest(1, least(coalesce(p_limit, 12), 50));
$$;

revoke all on function public.popular_offer_ids(integer) from public;
grant execute on function public.popular_offer_ids(integer) to anon, authenticated, service_role;
