import { NextResponse } from 'next/server';
import { clearSessionCookie, getSessionUser } from '@/lib/auth/provider';
import { appendAudit, mutateDb } from '@/lib/store/repository';
import { insertAuditLogFast } from '@/lib/store/supabase-store';
import { isSupabaseDbConfigured } from '@/lib/supabase/server';

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    const auditEntry = {
      actorId: user.id,
      actorName: user.name,
      action: 'AUTH_LOGOUT',
      entityType: 'user',
      entityId: user.id,
      summary: `${user.name} signed out.`,
    };
    if (isSupabaseDbConfigured()) {
      await insertAuditLogFast(auditEntry);
    } else {
      await mutateDb((db) => appendAudit(db, auditEntry));
    }
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
