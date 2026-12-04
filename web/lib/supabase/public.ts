import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

/**
 * Anonymous, request-independent Supabase client for cached public reads.
 * Cookie-aware clients cannot be used inside a cross-request cache scope, and
 * public catalogue rows are readable by `anon` under RLS.
 */
export function getPublicClient(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    // Public pages are prerendered, so a deployment without these fails the
    // build instead of serving empty shelves. Say which variables are missing
    // rather than surfacing Supabase's "supabaseUrl is required".
    if (!url || !anonKey) {
      throw new Error(
        'NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set for the build (see web/.env.example).',
      );
    }
    client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}
