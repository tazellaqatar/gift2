import 'server-only';
import { cookies } from 'next/headers';

/**
 * The counter app signs in with a 5-digit employee code. The Supabase session
 * that results is normal; this cookie caps how long that device stays signed in
 * so a shift starts with the employee's own code.
 */
export const COUNTER_COOKIE = 'tazella.counter';

/** A shift. After this the tablet asks for the code again. */
export const COUNTER_SESSION_SECONDS = 12 * 60 * 60;

export async function counterSessionUntil(): Promise<number | null> {
  const store = await cookies();
  const raw = store.get(COUNTER_COOKIE)?.value;
  if (!raw) return null;
  const until = Number.parseInt(raw, 10);
  if (!Number.isFinite(until)) return null;
  return until;
}

export async function hasCounterSession(): Promise<boolean> {
  const until = await counterSessionUntil();
  return until !== null && until > Date.now();
}
