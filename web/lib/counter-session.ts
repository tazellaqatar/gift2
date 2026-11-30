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
 * Check if the device has a valid counter session (12-hour shift window).
 * Does NOT modify cookies - caller is responsible for clearing if needed.
 */
export async function hasCounterSession(): Promise<boolean> {
  const until = await counterSessionUntil();
  return until !== null && until > Date.now();
}

/**
 * Clear the counter cookie if it exists (e.g. after session expiry).
 * Must be called from a Server Action or Route Handler context.
 */
export async function clearCounterSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(COUNTER_COOKIE);
}