-- 0201_home_sections_prepaid.sql
-- Align the Expo home shelf list with the prepaid-wallet positioning.
--
-- The app can already hide/reorder shelves, but rows written before this
-- migration only name the gifting-era shelves. The wallet-era shelves are
-- inserted with their intended order, and the two legacy group-gifting shelves
-- are switched off (their keys stay available for admins who want them back).
--
-- No product, order, card, ledger or redemption data is touched.

-- Make the newest businesses available to the app. Column added at the end so
-- every existing select by name keeps working.
drop view if exists public.marketplace_businesses;
create view public.marketplace_businesses with (security_invoker = true) as
  select
    v.id,
    'vendor'::text as business_kind,
    v.name,
    v.slug,
    v.logo_url,
    v.banner_url,
    v.city,
    v.area,
    v.rating::numeric as rating,
    v.description,
    v.status::text as status,
    v.is_featured,
    (
      select count(*)::int
      from public.products p
      where p.vendor_id = v.id and p.status = 'published'
    ) as gift_count,
    v.created_at
  from public.vendors v
  where v.status = 'approved'
    and v.enterprise_partner_id is null
  union all
  select
    ep.id,
    'partner'::text,
    ep.name,
    ep.slug,
    ep.logo_url,
    ep.banner_url,
    null::text,
    null::text,
    0::numeric,
    ep.notes,
    ep.status::text as status,
    false as is_featured,
    (
      select count(*)::int
      from public.products p
      where p.partner_id = ep.id and p.status = 'published'
    ) as gift_count,
    ep.created_at
  from public.enterprise_partners ep
  where ep.status = 'active';

grant select on public.marketplace_businesses to anon, authenticated;
grant all on public.marketplace_businesses to service_role;

-- Rewrite the shelf list, keeping any shelf limits an admin already chose.
insert into public.system_settings (key, value, description, is_public)
values (
  'expo.home',
  '{
    "sections": [
      {"key": "heroCarousel", "visible": true, "order": 10},
      {"key": "saveAtBusinesses", "visible": true, "order": 30},
      {"key": "popularPrepaid", "visible": true, "order": 40},
      {"key": "categories", "visible": true, "order": 50},
      {"key": "newBusinesses", "visible": true, "order": 60},
      {"key": "trending", "visible": true, "order": 80},
      {"key": "recommended", "visible": true, "order": 90},
      {"key": "heroCard", "visible": true, "order": 100},
      {"key": "featuredBusinesses", "visible": true, "order": 110},
      {"key": "giftingBand", "visible": true, "order": 150},
      {"key": "sponsoredGifts", "visible": true, "order": 70},
      {"key": "collections", "visible": false, "order": 130},
      {"key": "activeBasket", "visible": false, "order": 140}
    ],
    "trendingLimit": 8,
    "recommendedLimit": 3
  }'::jsonb,
  'Expo home sections, order and shelf limits',
  true
)
on conflict (key) do update
set
  value = jsonb_build_object(
    'sections', excluded.value -> 'sections',
    'trendingLimit', coalesce((public.system_settings.value ->> 'trendingLimit')::int, 8),
    'recommendedLimit', coalesce((public.system_settings.value ->> 'recommendedLimit')::int, 3)
  ),
  updated_at = now();
