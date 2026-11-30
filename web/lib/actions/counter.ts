'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { VENDOR_COOKIE } from '@/lib/auth';
import { COUNTER_COOKIE, COUNTER_SESSION_SECONDS } from '@/lib/counter-session';

/**
 * Counter sign-in with a 5-digit employee code.
 *
 * The code is checked server-side against a keyed hash, then exchanged for a
 * normal Supabase session for that employee through a single-use magic link
 * (the code never becomes a password). Nothing here trusts the browser: the
 * vendor and the user come from the database row the code resolves to.
 */

const MAX_FAILED = 5;
const WINDOW_SECONDS = 15 * 60;

function fail(message: string): never {
  redirect(`/counter?error=${encodeURIComponent(message)}`);
}

async function clientIp(): Promise<string | null> {
  try {
    const headerStore = await headers();
    const forwarded = headerStore.get('x-forwarded-for')?.split(',')[0]?.trim();
    return forwarded || headerStore.get('x-real-ip') || null;
  } catch {
    return null;
  }
}

export async function counterSignIn(formData: FormData) {
  const code = String(formData.get('code') ?? '').replace(/\D/g, '').slice(0, 5);
  if (!/^[0-9]{5}$/.test(code)) fail('Enter the 5-digit counter code.');

  const ip = await clientIp();
  const identifier = `counter:ip:${ip ?? 'unknown'}`;

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    fail('Counter sign-in is not configured. Contact Tazella.');
  }

  // Five attempts per device address per 15 minutes. A limiter that cannot be
  // read denies rather than allows.
  try {
    const { data: exceeded, error } = await admin.rpc('auth_attempts_exceeded', {
      p_identifier: identifier,
      p_window_seconds: WINDOW_SECONDS,
      p_max_failed: MAX_FAILED,
    });
    if (error || exceeded === true) {
      fail('Too many tries on this device. Wait 15 minutes and try again.');
    }
  } catch {
    fail('Too many tries on this device. Wait 15 minutes and try again.');
  }

  const { data: claimed, error: claimError } = await admin.rpc('counter_claim_code', {
    p_code: code,
  });
  const row = (Array.isArray(claimed) ? claimed[0] : claimed) as
    | { user_id?: string; vendor_id?: string; email?: string | null }
    | null
    | undefined;

  if (claimError || !row?.user_id || !row.vendor_id || !row.email) {
    await admin.rpc('record_auth_attempt', { p_identifier: identifier, p_success: false });
    fail('That code was not recognised. Check it and try again.');
  }

  // Single-use link, exchanged immediately: the employee never sees it and the
  // code itself is not a credential that can be replayed.
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: row.email,
  });
  const tokenHash = link?.properties?.hashed_token;
  if (linkError || !tokenHash) {
    fail('Could not sign you in. Try again, or ask your manager for a new code.');
  }

  const supabase = await createClient();
  const { error: verifyError } = await supabase.auth.verifyOtp({
    type: 'magiclink',
    token_hash: tokenHash,
  });
  if (verifyError) {
    fail('Could not sign you in. Try again, or ask your manager for a new code.');
  }

  const cookieStore = await cookies();
  cookieStore.set(COUNTER_COOKIE, String(Date.now() + COUNTER_SESSION_SECONDS * 1000), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: COUNTER_SESSION_SECONDS,
  });
  // The employee may belong to more than one business; the code knows which.
  cookieStore.set(VENDOR_COOKIE, row.vendor_id, {
    httpOnly: false,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: COUNTER_SESSION_SECONDS,
  });

  try {
    await admin.rpc('record_auth_attempt', { p_identifier: identifier, p_success: true });
    await admin.rpc('clear_auth_attempts', { p_identifier: identifier });
  } catch {
    // Throttle bookkeeping must not undo a successful sign-in.
  }

  redirect('/counter/redeem');
}

export async function counterSignOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(COUNTER_COOKIE);
  redirect('/counter');
}

export async function clearCounterSessionCookie() {
  'use server';
  const cookieStore = await cookies();
  cookieStore.delete(COUNTER_COOKIE);
}
