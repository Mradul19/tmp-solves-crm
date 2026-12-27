import { NextResponse } from 'next/server';
import { attachSessionCookie, authProvider } from '@/lib/auth/provider';
import { sanitizeUser } from '@/lib/auth/rbac';
import { loginSchema } from '@/lib/domain/validators';
import { appendAudit, mutateDb } from '@/lib/store/repository';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please enter a valid email and password (min 6 characters).' },
        { status: 400 }
      );
    }

    const user = await authProvider.authenticate(parsed.data.email, parsed.data.password);
    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    await mutateDb((db) => {
      appendAudit(db, {
        actorId: user.id,
        actorName: user.name,
        action: 'AUTH_LOGIN',
        entityType: 'user',
        entityId: user.id,
        summary: `${user.name} signed in (${user.role}).`,
      });
    });

    const res = NextResponse.json({ user: sanitizeUser(user) });
    attachSessionCookie(res, user, Boolean(parsed.data.rememberMe));
    return res;
  } catch (err) {
    console.error('[auth/login] Login error:', err);
    return NextResponse.json({ error: 'Unable to process login request.' }, { status: 500 });
  }
}
