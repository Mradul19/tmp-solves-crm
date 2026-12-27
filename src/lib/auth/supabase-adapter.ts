/**
 * Supabase Auth Adapter Blueprint
 * -----------------------------------------------------------------------------
 * The app currently runs on LocalAuthProvider (scrypt + signed HTTP-only cookie)
 * so all UI workflows and login authentication work cleanly out of the box.
 *
 * When connecting Supabase:
 * 1. Install `@supabase/supabase-js` and `@supabase/ssr`.
 * 2. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.
 * 3. Replace the exported `authProvider` in `./provider.ts` with an instance
 *    implementing `AuthProvider` backed by Supabase Auth + `public.users` profile table.
 */

export interface SupabaseAuthConfig {
  url: string;
  anonKey: string;
  serviceRoleKey?: string;
}

export function getSupabaseConfig(): SupabaseAuthConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return {
    url,
    anonKey,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}
