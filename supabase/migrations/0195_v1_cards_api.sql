-- 0195_v1_cards_api.sql
--
-- Support for the simplified /v1/cards/* surface used by the hosted redeem
-- modal and the mobile SDKs.
--
-- This does NOT add a second ledger. Every money decision still goes through
-- the existing integration_reserve -> integration_capture lifecycle and the
-- append-only ledger. This migration only adds:
--   * a publishable (pk_) key alongside the existing secret key, so a mobile
--     app can check and reserve without holding a signing secret;
--   * a credential lookup that does not decrypt the signing secret;
--   * a safe RPC for storing the publishable key at issue time.

-- ---------------------------------------------------------------------------
-- Publishable key columns
-- ---------------------------------------------------------------------------
alter table public.integration_platform_credentials
  add column if not exists publishable_key_hash text,
  add column if not exists publishable_key_prefix text;

create unique index if not exists integration_platform_credentials_pk_hash_idx
  on public.integration_platform_credentials (publishable_key_hash)
  where publishable_key_hash is not null;

comment on column public.integration_platform_credentials.publishable_key_hash is
  'SHA-256 of the pk_ key. Public by design: it can only check and reserve.';
comment on column public.integration_platform_credentials.publishable_key_prefix is
  'First 12 characters of the pk_ key, safe to display.';

-- ---------------------------------------------------------------------------
-- Credential lookup for /v1/cards/*
--
-- Accepts either the secret key hash or the publishable key hash and never
-- returns the signing secret. Callable only by the service role.
-- ---------------------------------------------------------------------------
create or replace function public.integration_v1_lookup(p_key_hash text)
returns table (
  credential_id uuid,
  platform_id uuid,
  platform_code text,
  platform_name text,
  platform_status text,
  credential_status text,
  environment text,
  mapping_id uuid,
  key_kind text
)
language sql
security definer
set search_path = public
as $$
  select
    c.id,
    p.id,
    p.code,
    p.name,
    p.status,
    c.status,
    c.environment,
    c.mapping_id,
    case when c.key_hash = p_key_hash then 'secret' else 'publishable' end
  from public.integration_platform_credentials c
  join public.integration_platforms p on p.id = c.platform_id
  where c.key_hash = p_key_hash
     or c.publishable_key_hash = p_key_hash
  limit 1;
$$;

revoke all on function public.integration_v1_lookup(text) from public, anon, authenticated;
grant execute on function public.integration_v1_lookup(text) to service_role;

-- ---------------------------------------------------------------------------
-- Store the publishable key for a credential the caller may manage
-- ---------------------------------------------------------------------------
create or replace function public.integration_set_publishable_key(
  p_credential_id uuid,
  p_key text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mapping_id uuid;
  v_vendor_id uuid;
  v_prefix text;
begin
  if p_key is null or length(p_key) < 24 then
    raise exception 'key too short';
  end if;

  select c.mapping_id into v_mapping_id
  from public.integration_platform_credentials c
  where c.id = p_credential_id;

  if v_mapping_id is null then
    raise exception 'credential not found';
  end if;

  select m.vendor_id into v_vendor_id
  from public.integration_vendor_mappings m
  where m.id = v_mapping_id;

  if not (public.is_admin() or (v_vendor_id is not null and public.can_manage_vendor(v_vendor_id))) then
    raise exception 'not allowed';
  end if;

  v_prefix := left(p_key, 12);

  update public.integration_platform_credentials
     set publishable_key_hash = public.integration_hash_key(p_key),
         publishable_key_prefix = v_prefix
   where id = p_credential_id;

  perform public.write_audit(
    'integration_publishable_key_set',
    'integration_platform_credentials',
    p_credential_id::text,
    null,
    jsonb_build_object('key_prefix', v_prefix)
  );

  return v_prefix;
end;
$$;

revoke all on function public.integration_set_publishable_key(uuid, text) from public, anon;
grant execute on function public.integration_set_publishable_key(uuid, text) to authenticated, service_role;
