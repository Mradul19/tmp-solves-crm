import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { Permission, PublicUser, UserRecord } from '../types';
import { readDb } from '../store/repository';
import { fetchUserByEmailFromSupabase, fetchUserByIdFromSupabase } from '../store/supabase-store';
import { createSupabaseAnonAuthClient, isSupabaseAuthConfigured, isSupabaseDbConfigured } from '../supabase/server';
import { signSessionToken, verifyPassword, verifySessionToken } from './crypto';
import { hasPermission, isReadOnly, sanitizeUser } from './rbac';

export const SESSION_COOKIE_NAME = 'tmpsolves_session';

export interface AuthProvider {
  name: 'local' | 'supabase';
  authenticate(email: string, password: string): Promise<UserRecord | null>;
  getCurrentUser(): Promise<PublicUser | null>;
}

/**
 * Fast Hybrid Auth Provider:
 * - Uses single-row indexed lookup on Supabase `public.users` (1 query instead of 22!).
 * - Verifies local scrypt hash first (<15ms, zero extra HTTP round-trip).
 * - Falls back to Supabase Auth `signInWithPassword` if password was changed directly in Supabase Dashboard.
 */
export class HybridAuthProvider implements AuthProvider {
  get name(): 'local' | 'supabase' {
    return isSupabaseAuthConfigured() ? 'supabase' : 'local';
  }

  async authenticate(email: string, password: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    const user = isSupabaseDbConfigured()
      ? await fetchUserByEmailFromSupabase(normalized)
      : (await readDb()).users.find((u) => u.email.toLowerCase() === normalized) || null;

    if (!user || !user.active) return null;

    if (verifyPassword(password, user.passwordHash)) {
      return user;
    }

    if (isSupabaseAuthConfigured()) {
      try {
        const anon = createSupabaseAnonAuthClient();
        const { data, error } = await anon.auth.signInWithPassword({
          email: normalized,
          password,
        });
        if (!error && data.user) {
          return user;
        }
      } catch {
        return null;
      }
    }

    return null;
  }

  async getCurrentUser(): Promise<PublicUser | null> {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const payload = verifySessionToken(token);
    if (!payload) return null;

    const user = isSupabaseDbConfigured()
      ? await fetchUserByIdFromSupabase(payload.uid)
      : (await readDb()).users.find((u) => u.id === payload.uid) || null;

    if (!user || !user.active) return null;
    return sanitizeUser(user);
  }
}

export const authProvider: AuthProvider = new HybridAuthProvider();

export async function getSessionUser(): Promise<PublicUser | null> {
  return authProvider.getCurrentUser();
}

export function attachSessionCookie(res: NextResponse, user: UserRecord, rememberMe = false): void {
  const ttlHours = rememberMe ? 24 * 7 : Number(process.env.SESSION_TTL_HOURS || 24);
  const token = signSessionToken(
    { uid: user.id, role: user.role, email: user.email },
    ttlHours
  );
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: ttlHours * 3600,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export type AuthGuardResult =
  | { ok: true; user: PublicUser }
  | { ok: false; response: NextResponse };

export async function requireAuth(options?: {
  permission?: Permission;
  allowReadOnly?: boolean;
}): Promise<AuthGuardResult> {
  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Authentication required' }, { status: 401 }),
    };
  }
  if (options?.allowReadOnly === false && isReadOnly(user)) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Viewer role is read-only' }, { status: 403 }),
    };
  }
  if (options?.permission && !hasPermission(user, options.permission)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Missing required permission: ${options.permission}` },
        { status: 403 }
      ),
    };
  }
  return { ok: true, user };
}

export function isApiKeyAuthorized(req: Request): boolean {
  const configured = process.env.OUTREACH_IMPORT_API_KEY;
  if (!configured) return false;
  const header = req.headers.get('x-api-key') || '';
  return header.length > 0 && header === configured;
}
