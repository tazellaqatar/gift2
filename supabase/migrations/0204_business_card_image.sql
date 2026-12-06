-- 0204_business_card_image.sql
-- A business can upload its own cover artwork, shown on the marketplace
-- tiles (Home "Discover businesses", Explore "Top merchants") instead of
-- the logo monogram. One image per business, managed from the vendor or
-- enterprise dashboard settings.

alter table public.vendors add column if not exists card_image_url text;
alter table public.enterprise_partners add column if not exists card_image_url text;

create or replace view public.marketplace_businesses
with (security_invoker = true) as
 SELECT v.id,
    'vendor'::text AS business_kind,
    v.name,
    v.slug,
    v.logo_url,
    v.banner_url,
    v.city,
    v.area,
    (v.rating)::numeric AS rating,
    v.description,
    (v.status)::text AS status,
    v.is_featured,
    ( SELECT count(*)::integer AS count
           FROM products p
          WHERE ((p.vendor_id = v.id) AND (p.status = 'published'::product_status))) AS gift_count,
    v.created_at,
    v.card_image_url
   FROM vendors v
  WHERE ((v.status = 'approved'::vendor_status) AND (v.enterprise_partner_id IS NULL))
UNION ALL
 SELECT ep.id,
    'partner'::text AS business_kind,
    ep.name,
    ep.slug,
    ep.logo_url,
    ep.banner_url,
    NULL::text AS city,
    NULL::text AS area,
    (0)::numeric AS rating,
    ep.notes AS description,
    (ep.status)::text AS status,
    false AS is_featured,
    ( SELECT count(*)::integer AS count
           FROM products p
          WHERE ((p.partner_id = ep.id) AND (p.status = 'published'::product_status))) AS gift_count,
    ep.created_at,
    ep.card_image_url
   FROM enterprise_partners ep
  WHERE (ep.status = 'active'::partner_status);
