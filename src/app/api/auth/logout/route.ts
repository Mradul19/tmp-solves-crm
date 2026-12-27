import { NextResponse } from 'next/server';
import { clearSessionCookie, getSessionUser } from '@/lib/auth/provider';
import { appendAudit, mutateDb } from '@/lib/store/repository';

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    await mutateDb((db) => {
      appendAudit(db, {
        actorId: user.id,
        actorName: user.name,
        action: 'AUTH_LOGOUT',
        entityType: 'user',
        entityId: user.id,
        summary: `${user.name} signed out.`,
      });
    });
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
