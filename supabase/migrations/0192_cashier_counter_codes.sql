-- Cashier counter codes
--
-- A vendor teammate can be given a 5-digit code that signs them into the
-- counter app (/counter) without typing an email and password on a shared
-- tablet. The code is a shortcut, not a second account:
--
--   * It resolves to an existing auth user and an active vendor membership, so
--     redemptions keep the same attribution and RLS rules as the dashboard.
--   * Only a keyed hash is stored. Five digits is 100,000 combinations, which a
--     plain SHA-256 table dump would exhaust; the HMAC key lives in
--     system_settings next to the other server-side secrets.
--   * The code is unique across the platform because the sign-in screen has no
--     vendor selector.
--   * Owner/manager sets and removes it. The employee cannot read or change it.
--
-- Additive only: two nullable columns, one partial unique index, four functions.

alter table public.vendor_members
  add column if not exists counter_code_hash text,
  add column if not exists counter_code_set_at timestamptz,
  add column if not exists counter_code_set_by uuid references auth.users (id) on delete set null;

create unique index if not exists vendor_members_counter_code_key
  on public.vendor_members (counter_code_hash)
  where counter_code_hash is not null;

-- ---------------------------------------------------------------------------
-- HMAC key
-- ---------------------------------------------------------------------------
insert into public.system_settings (key, value, description, is_public)
select
  'counter.code_key',
  jsonb_build_object('key', encode(extensions.gen_random_bytes(32), 'hex')),
  'HMAC key for cashier counter codes',
  false
where not exists (
  select 1 from public.system_settings where key = 'counter.code_key'
);

create or replace function public.counter_code_key()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_key text;
begin
  select value ->> 'key' into v_key
  from public.system_settings
  where key = 'counter.code_key';

  if v_key is null or v_key = '' then
    raise exception 'counter code key is not configured';
  end if;
  return v_key;
end;
$$;

create or replace function public.counter_code_hash(p_code text)
returns text
language sql
stable
security definer
set search_path = public, extensions
as $$
  select encode(extensions.hmac(p_code, public.counter_code_key(), 'sha256'), 'hex');
$$;

revoke all on function public.counter_code_key() from public, anon, authenticated;
revoke all on function public.counter_code_hash(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Set / clear a code (owner or manager, for their own vendor only)
-- ---------------------------------------------------------------------------
create or replace function public.counter_set_code(
  p_vendor_id uuid,
  p_user_id uuid,
  p_code text
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_role public.vendor_member_role;
  v_hash text;
begin
  if p_code is null or p_code !~ '^[0-9]{5}$' then
    raise exception 'counter_code_invalid';
  end if;

  select vm.role into v_role
  from public.vendor_members vm
  where vm.vendor_id = p_vendor_id
    and vm.user_id = auth.uid()
    and vm.active;

  if v_role is null or v_role not in ('owner', 'manager') then
    raise exception 'counter_code_forbidden';
  end if;

  v_hash := public.counter_code_hash(p_code);

  if exists (
    select 1
    from public.vendor_members vm
    where vm.counter_code_hash = v_hash
      and not (vm.vendor_id = p_vendor_id and vm.user_id = p_user_id)
  ) then
    raise exception 'counter_code_taken';
  end if;

  update public.vendor_members
     set counter_code_hash = v_hash,
         counter_code_set_at = now(),
         counter_code_set_by = auth.uid()
   where vendor_id = p_vendor_id
     and user_id = p_user_id
     and active;

  if not found then
    raise exception 'counter_code_member_missing';
  end if;

  perform public.write_audit(
    'vendor.counter_code.set',
    'vendor_member',
    p_user_id::text,
    null,
    jsonb_build_object('vendor_id', p_vendor_id)
  );
end;
$$;

create or replace function public.counter_clear_code(
  p_vendor_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.vendor_member_role;
begin
  select vm.role into v_role
  from public.vendor_members vm
  where vm.vendor_id = p_vendor_id
    and vm.user_id = auth.uid()
    and vm.active;

  if v_role is null or v_role not in ('owner', 'manager') then
    raise exception 'counter_code_forbidden';
  end if;

  update public.vendor_members
     set counter_code_hash = null,
         counter_code_set_at = null,
         counter_code_set_by = null
   where vendor_id = p_vendor_id
     and user_id = p_user_id
     and active;

  if not found then
    raise exception 'counter_code_member_missing';
  end if;

  perform public.write_audit(
    'vendor.counter_code.cleared',
    'vendor_member',
    p_user_id::text,
    null,
    jsonb_build_object('vendor_id', p_vendor_id)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Status for the Staff screen (never returns the hash or the code)
-- ---------------------------------------------------------------------------
create or replace function public.counter_code_status(p_vendor_id uuid)
returns table (user_id uuid, has_code boolean, set_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role public.vendor_member_role;
begin
  select vm.role into v_role
  from public.vendor_members vm
  where vm.vendor_id = p_vendor_id
    and vm.user_id = auth.uid()
    and vm.active;

  if v_role is null or v_role not in ('owner', 'manager') then
    raise exception 'counter_code_forbidden';
  end if;

  return query
    select vm.user_id, vm.counter_code_hash is not null, vm.counter_code_set_at
    from public.vendor_members vm
    where vm.vendor_id = p_vendor_id
      and vm.active
    order by vm.created_at;
end;
$$;

-- ---------------------------------------------------------------------------
-- Sign-in lookup (server only: the login action calls it with the service key)
-- ---------------------------------------------------------------------------
create or replace function public.counter_claim_code(p_code text)
returns table (
  user_id uuid,
  vendor_id uuid,
  member_role public.vendor_member_role,
  email text,
  full_name text
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select
    vm.user_id,
    vm.vendor_id,
    vm.role,
    coalesce(p.email, u.email)::text,
    p.full_name
  from public.vendor_members vm
  join public.profiles p on p.id = vm.user_id
  join auth.users u on u.id = vm.user_id
  where vm.active
    and vm.counter_code_hash is not null
    and vm.counter_code_hash = public.counter_code_hash(p_code)
  limit 1;
$$;

revoke all on function public.counter_claim_code(text) from public, anon, authenticated;
grant execute on function public.counter_claim_code(text) to service_role;

revoke all on function public.counter_set_code(uuid, uuid, text) from public, anon;
revoke all on function public.counter_clear_code(uuid, uuid) from public, anon;
revoke all on function public.counter_code_status(uuid) from public, anon;
grant execute on function public.counter_set_code(uuid, uuid, text) to authenticated;
grant execute on function public.counter_clear_code(uuid, uuid) to authenticated;
grant execute on function public.counter_code_status(uuid) to authenticated;

comment on column public.vendor_members.counter_code_hash is
  'HMAC-SHA256 of the employee 5-digit counter code. Never readable by browser roles.';
