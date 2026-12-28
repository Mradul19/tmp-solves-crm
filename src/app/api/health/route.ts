import { NextResponse } from 'next/server';
import { getProviderStatuses } from '@/lib/providers/integrations';
import { createSupabaseAdminClient, isSupabaseDbConfigured } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/**
 * Health & connectivity check endpoint. Never leaks credentials or keys.
 */
export async function GET() {
  const providers = getProviderStatuses();
  let dbReachable = true;
  let dbError: string | undefined;

  if (isSupabaseDbConfigured()) {
    try {
      const sb = createSupabaseAdminClient();
      const { error } = await sb.from('workspace_settings').select('id').limit(1);
      if (error) {
        dbReachable = false;
        dbError = error.message;
      }
    } catch (err) {
      dbReachable = false;
      dbError = err instanceof Error ? err.message : 'Unable to reach Supabase';
    }
  }

  return NextResponse.json(
    {
      ok: dbReachable,
      providers,
      supabaseConnected: isSupabaseDbConfigured() && dbReachable,
      error: dbError,
      timestamp: new Date().toISOString(),
    },
    { status: dbReachable ? 200 : 503 }
  );
}
