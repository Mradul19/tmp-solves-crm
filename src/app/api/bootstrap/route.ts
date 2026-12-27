import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/provider';
import { filterInvoicesForUser, hasPermission, redactOpportunity, sanitizeUser } from '@/lib/auth/rbac';
import { detectContactDuplicatePairs } from '@/lib/domain/duplicates';
import { getProviderStatuses } from '@/lib/providers/integrations';
import { readDb } from '@/lib/store/repository';

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const db = await readDb();
  const user = auth.user;

  const canSeeContacts = hasPermission(user, 'view_contacts') || user.role === 'editor' || user.role === 'viewer';
  const activeContacts = db.contacts.filter((c) => !c.deletedAt);
  const contacts = canSeeContacts
    ? user.role === 'editor'
      ? activeContacts.filter((c) => c.contactType === 'podcast_guest' || c.contactType === 'creator')
      : activeContacts
    : [];

  const activeOpportunities = db.opportunities
    .filter((o) => !o.deletedAt)
    .map((o) => redactOpportunity(o, user));

  const visibleOpportunities =
    user.role === 'editor'
      ? []
      : hasPermission(user, 'view_all_deals') || user.role === 'viewer'
      ? activeOpportunities
      : activeOpportunities.filter((o) => o.ownerId === user.id);

  const visibleTasks = db.tasks.filter((t) => !t.deletedAt);
  const visibleInvoices = filterInvoicesForUser(db.invoices, user);
  const duplicatePairs = canSeeContacts && user.role !== 'editor' ? detectContactDuplicatePairs(activeContacts) : [];

  return NextResponse.json({
    currentUser: user,
    settings: db.settings,
    providers: getProviderStatuses(),
    users: db.users.map(sanitizeUser),
    contacts,
    companies: canSeeContacts && user.role !== 'editor' ? db.companies.filter((c) => !c.deletedAt) : [],
    duplicatePairs,
    opportunities: visibleOpportunities,
    campaigns: db.campaigns,
    outreachDrafts: user.role === 'editor' ? [] : db.outreachDrafts,
    tasks: visibleTasks,
    taskUpdates: db.taskUpdates,
    activities: user.role === 'editor' ? [] : db.activities,
    meetings: db.meetings,
    contentItems: db.contentItems,
    episodes: db.episodes,
    projects: db.projects,
    invoices: visibleInvoices,
    proofAssets: db.proofAssets,
    suppressions: db.suppressions,
    whatsappRules: db.whatsappRules,
    notificationDeliveries: hasPermission(user, 'manage_settings')
      ? db.notificationDeliveries
      : db.notificationDeliveries.filter((d) => d.recipientUserId === user.id),
    automationLogs: db.automationLogs,
    auditLogs: hasPermission(user, 'manage_settings') ? db.auditLogs : db.auditLogs.slice(0, 25),
    importJobs: db.importJobs,
  });
}
