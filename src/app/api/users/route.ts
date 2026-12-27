import { NextResponse } from 'next/server';
import { generateId, generateInviteToken, hashPassword } from '@/lib/auth/crypto';
import { requireAuth } from '@/lib/auth/provider';
import { sanitizeUser } from '@/lib/auth/rbac';
import { ROLE_DEFINITIONS } from '@/lib/constants';
import { inviteUserSchema } from '@/lib/domain/validators';
import { appendAudit, mutateDb } from '@/lib/store/repository';
import type { Permission, RoleKey } from '@/lib/types';

export async function POST(req: Request) {
  const auth = await requireAuth({ permission: 'manage_users', allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = inviteUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid user payload' }, { status: 400 });
    }

    const result = await mutateDb((db) => {
      const normalized = parsed.data.email.trim().toLowerCase();
      if (db.users.some((u) => u.email.toLowerCase() === normalized)) {
        return { error: 'A user with this email already exists.', status: 409 as const };
      }
      const now = new Date().toISOString();
      const initials = parsed.data.name
        .split(' ')
        .map((p) => p[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
      const roleDef = ROLE_DEFINITIONS[parsed.data.role];
      const tempPassword = parsed.data.password || 'TmpSolves!2026';
      const inviteToken = generateInviteToken();

      const user = {
        id: generateId('usr'),
        email: normalized,
        passwordHash: hashPassword(tempPassword),
        name: parsed.data.name.trim(),
        initials: initials || 'TM',
        title: parsed.data.title.trim(),
        role: parsed.data.role,
        active: true,
        permissions: parsed.data.permissions || [...roleDef.defaultPermissions],
        whatsappNumber: parsed.data.whatsappNumber || '',
        whatsappOptIn: Boolean(parsed.data.whatsappOptIn),
        whatsappOptInDate: parsed.data.whatsappOptIn ? now : undefined,
        remindersPaused: false,
        timezone: parsed.data.timezone || db.settings.defaultTimezone,
        inviteToken,
        inviteAccepted: false,
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(user);

      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: 'USER_INVITED',
        entityType: 'user',
        entityId: user.id,
        summary: `Invited ${user.name} (${user.email}) as ${roleDef.label}.`,
      });

      return { user: sanitizeUser(user), tempPassword, inviteToken };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to invite user' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ permission: 'manage_users', allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as {
      id: string;
      role?: RoleKey;
      title?: string;
      active?: boolean;
      permissions?: Permission[];
      whatsappNumber?: string;
      whatsappOptIn?: boolean;
      remindersPaused?: boolean;
      timezone?: string;
    };
    if (!body.id) return NextResponse.json({ error: 'User ID required' }, { status: 400 });

    const result = await mutateDb((db) => {
      const user = db.users.find((u) => u.id === body.id);
      if (!user) return { error: 'User not found', status: 404 as const };

      if (body.role && body.role in ROLE_DEFINITIONS) {
        user.role = body.role;
      }
      if (typeof body.title === 'string') user.title = body.title.trim();
      if (typeof body.active === 'boolean') user.active = body.active;
      if (Array.isArray(body.permissions)) user.permissions = body.permissions;
      if (typeof body.whatsappNumber === 'string') user.whatsappNumber = body.whatsappNumber.trim();
      if (typeof body.whatsappOptIn === 'boolean') {
        user.whatsappOptIn = body.whatsappOptIn;
        if (body.whatsappOptIn && !user.whatsappOptInDate) {
          user.whatsappOptInDate = new Date().toISOString();
        }
      }
      if (typeof body.remindersPaused === 'boolean') user.remindersPaused = body.remindersPaused;
      if (typeof body.timezone === 'string' && body.timezone.trim()) user.timezone = body.timezone.trim();
      user.updatedAt = new Date().toISOString();

      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: 'USER_UPDATED',
        entityType: 'user',
        entityId: user.id,
        summary: `Updated user ${user.name} (role: ${user.role}, active: ${user.active}).`,
      });

      return { user: sanitizeUser(user) };
    });

    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}
