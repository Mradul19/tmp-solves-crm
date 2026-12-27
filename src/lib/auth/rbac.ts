import type { Invoice, Opportunity, Permission, PublicUser, UserRecord } from '../types';

export function sanitizeUser(user: UserRecord): PublicUser {
  const { passwordHash: _pw, inviteToken: _tok, ...rest } = user;
  return rest;
}

export function hasPermission(user: Pick<UserRecord, 'role' | 'permissions' | 'active'> | null, perm: Permission): boolean {
  if (!user || !user.active) return false;
  if (user.role === 'admin') return true;
  return user.permissions.includes(perm);
}

export function isAdmin(user: Pick<UserRecord, 'role' | 'active'> | null): boolean {
  return Boolean(user && user.active && user.role === 'admin');
}

export function isReadOnly(user: Pick<UserRecord, 'role'> | null): boolean {
  return user?.role === 'viewer';
}

/**
 * Redacts monetary deal fields on the server when the user lacks `view_money`.
 */
export function redactOpportunity(
  opp: Opportunity,
  user: Pick<UserRecord, 'role' | 'permissions' | 'active'>
): Opportunity & { valueRedacted?: boolean } {
  if (hasPermission(user, 'view_money')) {
    return opp;
  }
  return {
    ...opp,
    estimatedValue: 0,
    featureFee: undefined,
    valueRedacted: true,
  };
}

/**
 * Redacts invoice records entirely unless user has `view_money` permission.
 */
export function filterInvoicesForUser(
  invoices: Invoice[],
  user: Pick<UserRecord, 'role' | 'permissions' | 'active'>
): Invoice[] {
  if (hasPermission(user, 'view_money')) return invoices;
  return [];
}
