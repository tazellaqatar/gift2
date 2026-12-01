import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { VENDOR_COOKIE } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { Profile, Vendor, VendorMember, VendorRole } from '@/lib/types';
import type { SupabaseClient, User } from '@supabase/supabase-js';

/**
 * The counter app signs in with a 5-digit employee code. The Supabase session
 * that results is normal; this cookie caps how long that device stays signed in
 * so a shift starts with the employee's own code.
 */
export const COUNTER_COOKIE = 'tazella.counter';

/** A shift lasts 12 hours. After this the tablet asks for the code again. */
export const COUNTER_SESSION_SECONDS = 12 * 60 * 60;

/**
 * Read the counter cookie value (a unix‑epoch millisecond timestamp of
 * "until when the session is valid").
 */
export async function counterSessionUntil(): Promise<number | null> {
  const store = await cookies();
  const raw = store.get(COUNTER_COOKIE)?.value;
  if (!raw) return null;
  const until = Number.parseInt(raw, 10);
  if (!Number.isFinite(until)) return null;
  return until;
}

/**
 * Return true if the device currently has a valid counter session.
 * If the 12‑hour shift window has elapsed the function returns false and
 * the cookie is cleared so the login screen is shown again.
 */
export async function hasCounterSession(): Promise<boolean> {
  const until = await counterSessionUntil();
  if (until === null || until <= Date.now()) {
    // Session expired – do not modify cookies here; this runs in Server
    // Components where cookies are read-only. The expired cookie is simply
    // ignored and will be cleared on the next successful sign-in.
    return false;
  }
  return true;
}

export interface CounterVendorContext {
  supabase: SupabaseClient;
  user: User;
  profile: Profile | null;
  memberships: VendorMember[];
  vendor: Vendor;
  role: VendorRole;
}

/**
 * Counter-safe vendor guard. Never redirects to /vendor/login or /vendor/register;
 * always returns to /counter so the PWA stays inside its scope.
 */
export async function requireCounterVendor(): Promise<CounterVendorContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/counter');

  const [{ data: membershipRows }, { data: profile }] = await Promise.all([
    supabase
      .from('vendor_members')
      .select('vendor_id, user_id, role, active, created_at, vendors(*)')
      .eq('user_id', user.id)
      .eq('active', true)
      .order('created_at', { ascending: true }),
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
  ]);

  const memberships = (membershipRows ?? []) as unknown as VendorMember[];
  if (memberships.length === 0) redirect('/counter');

  const cookieStore = await cookies();
  const selected = cookieStore.get(VENDOR_COOKIE)?.value;
  const membership =
    memberships.find((item) => item.vendor_id === selected) ?? memberships[0];
  const vendor = membership.vendors as Vendor | null;
  if (!vendor) redirect('/counter');

  return {
    supabase,
    user,
    profile: (profile as Profile | null) ?? null,
    memberships,
    vendor,
    role: membership.role,
  };
}