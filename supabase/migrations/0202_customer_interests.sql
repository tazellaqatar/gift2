-- 0202_customer_interests.sql
-- What a customer wants to save on, collected during onboarding.
--
-- This is the only new personal data in the prepaid-homework: a short list of
-- category slugs. It is used to order the home "Recommended" shelf. No money,
-- order or card data is involved, and a customer can delete it by clearing the
-- rows or deleting their account.

create table if not exists public.customer_interests (
  user_id uuid not null references auth.users (id) on delete cascade,
  category_slug text not null check (char_length(category_slug) between 1 and 64),
  created_at timestamptz not null default now(),
  primary key (user_id, category_slug)
);

create index if not exists customer_interests_user_idx
  on public.customer_interests (user_id);

alter table public.customer_interests enable row level security;

drop policy if exists customer_interests_select_own on public.customer_interests;
create policy customer_interests_select_own on public.customer_interests
  for select using (auth.uid() = user_id);

drop policy if exists customer_interests_insert_own on public.customer_interests;
create policy customer_interests_insert_own on public.customer_interests
  for insert with check (auth.uid() = user_id);

drop policy if exists customer_interests_delete_own on public.customer_interests;
create policy customer_interests_delete_own on public.customer_interests
  for delete using (auth.uid() = user_id);

grant select, insert, delete on public.customer_interests to authenticated;
grant all on public.customer_interests to service_role;

comment on table public.customer_interests is
  'Category slugs a customer chose during onboarding; orders the recommended shelf.';
