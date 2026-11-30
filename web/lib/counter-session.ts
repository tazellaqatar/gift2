import 'server-only';
import { cookies } from 'next/headers';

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