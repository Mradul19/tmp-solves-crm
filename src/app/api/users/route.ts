import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { generateId, generateInviteToken, hashPassword } from '@/lib/auth/crypto';
import { requireAuth } from '@/lib/auth/provider';
import { sanitizeUser } from '@/lib/auth/rbac';
import { ROLE_DEFINITIONS } from '@/lib/constants';
import { inviteUserSchema } from '@/lib/domain/validators';
import { appendAudit, mutateDb } from '@/lib/store/repository';
import { createSupabaseAdminClient, isSupabaseDbConfigured } from '@/lib/supabase/server';
import type { Permission, RoleKey } from '@/lib/types';

function generateUniquePassword(): string {
  return `Tmp-${crypto.randomBytes(6).toString('base64url').replace(/[_-]/g, 'x').slice(0, 8)}!9`;
}

async function syncUserToSupabaseAuth(input: {
  userId: string;
  email: string;
  password?: string;
  name: string;
  role: RoleKey;
  active?: boolean;
}) {
  if (!isSupabaseDbConfigured()) return;
  try {
    const sb = createSupabaseAdminClient();
    const { data: listData } = await sb.auth.admin.listUsers({ perPage: 200 });
    const existing = (listData?.users || []).find(
      (u) => u.email?.toLowerCase() === input.email.toLowerCase() || u.app_metadata?.crm_user_id === input.userId
    );
    if (existing) {
      await sb.auth.admin.updateUserById(existing.id, {
        email: input.email,
        ...(input.password ? { password: input.password } : {}),
        app_metadata: { role: input.role, crm_user_id: input.userId },
        user_metadata: { name: input.name },
        ban_duration: input.active === false ? '87600h' : 'none',
      });
      await sb.from('users').update({ auth_user_id: existing.id }).eq('id', input.userId);
    } else if (input.password) {
      const { data: created } = await sb.auth.admin.createUser({
        email: input.email,
        password: input.password,
        email_confirm: true,
        app_metadata: { role: input.role, crm_user_id: input.userId },
        user_metadata: { name: input.name },
      });
      if (created?.user?.id) {
        await sb.from('users').update({ auth_user_id: created.user.id }).eq('id', input.userId);
      }
    }
  } catch (err) {
    console.warn('[users] Supabase Auth sync warning:', err);
  }
}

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
      const tempPassword = parsed.data.password?.trim() || generateUniquePassword();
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

    await syncUserToSupabaseAuth({
      userId: result.user.id,
      email: result.user.email,
      password: result.tempPassword,
      name: result.user.name,
      role: result.user.role,
      active: true,
    });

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
      email?: string;
      password?: string;
      name?: string;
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
    if (body.password && body.password.trim().length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });
    }

    const result = await mutateDb((db) => {
      const user = db.users.find((u) => u.id === body.id);
      if (!user) return { error: 'User not found', status: 404 as const };

      if (typeof body.email === 'string' && body.email.trim()) {
        const nextEmail = body.email.trim().toLowerCase();
        if (db.users.some((u) => u.id !== user.id && u.email.toLowerCase() === nextEmail)) {
          return { error: 'Another user already uses that email.', status: 409 as const };
        }
        user.email = nextEmail;
      }
      if (typeof body.name === 'string' && body.name.trim()) {
        user.name = body.name.trim();
        user.initials = user.name
          .split(' ')
          .map((p) => p[0])
          .join('')
          .toUpperCase()
          .slice(0, 2);
      }
      if (typeof body.password === 'string' && body.password.trim()) {
        user.passwordHash = hashPassword(body.password.trim());
      }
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
        action: body.password ? 'USER_CREDENTIALS_UPDATED' : 'USER_UPDATED',
        entityType: 'user',
        entityId: user.id,
        summary: `Updated user ${user.name} (${user.email}, role: ${user.role}, active: ${user.active}).`,
      });

      return { user: sanitizeUser(user) };
    });

    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });

    await syncUserToSupabaseAuth({
      userId: result.user.id,
      email: result.user.email,
      password: body.password?.trim() || undefined,
      name: result.user.name,
      role: result.user.role,
      active: result.user.active,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}
