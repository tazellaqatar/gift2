-- 0196_vendor_sales_face_value.sql
--
-- Vendor-facing sales totals should reflect gift-card value sold, not the
-- customer service fee. order_items.total_minor is fee-inclusive; the face
-- value is total_minor - service_fee_minor.

create or replace function public.vendor_sales_totals(
  p_vendor_id uuid,
  p_since timestamptz default null
)
returns table (
  paid_items bigint,
  paid_orders bigint,
  gross_minor bigint,
  commission_minor bigint,
  share_minor bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    count(*)::bigint,
    count(distinct o.id)::bigint,
    coalesce(sum(oi.total_minor - coalesce(oi.service_fee_minor, 0)), 0)::bigint,
    coalesce(sum(oi.commission_minor), 0)::bigint,
    coalesce(sum(oi.vendor_share_minor), 0)::bigint
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where oi.vendor_id = p_vendor_id
    and o.status = 'paid'
    and (p_since is null or oi.created_at >= p_since);
$$;

create or replace function public.vendor_top_products(
  p_vendor_id uuid,
  p_since timestamptz default null,
  p_limit integer default 5
)
returns table (
  product_title text,
  gross_minor bigint,
  units bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    p.title as product_title,
    coalesce(sum(oi.total_minor - coalesce(oi.service_fee_minor, 0)), 0)::bigint as gross_minor,
    count(*)::bigint as units
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  left join public.products p on p.id = oi.product_id
  where oi.vendor_id = p_vendor_id
    and o.status = 'paid'
    and (p_since is null or oi.created_at >= p_since)
  group by p.title
  order by 2 desc, 1 nulls last
  limit greatest(1, least(coalesce(p_limit, 5), 50));
$$;
