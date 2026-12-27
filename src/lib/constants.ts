import type { Permission, RoleDefinition, RoleKey, Venture, VentureKey, WhatsAppRule } from './types';

export const VENTURES: Record<VentureKey, Venture> = {
  tmpsolves: {
    id: 'tmpsolves',
    label: 'TMPSolves',
    shortLabel: 'TMPSolves',
    description: 'AI-enabled growth & automation consultancy (Founder Launch Sprint).',
    badgeClass: 'bg-rose-600/15 text-rose-800 border-rose-600/30',
    accentHex: '#e11d48',
  },
  mpshow: {
    id: 'mpshow',
    label: 'The Mradul Parmar Show',
    shortLabel: 'MP Show',
    description: 'Cash-flow podcast product & paid founder features.',
    badgeClass: 'bg-violet-600/15 text-violet-800 border-violet-600/30',
    accentHex: '#7c3aed',
  },
  tanktotable: {
    id: 'tanktotable',
    label: 'Tank To Table',
    shortLabel: 'Tank To Table',
    description: 'Dedicated podcast IP for Shark Tank India founders.',
    badgeClass: 'bg-amber-600/15 text-amber-900 border-amber-600/35',
    accentHex: '#d97706',
  },
  captable: {
    id: 'captable',
    label: 'Cap Table',
    shortLabel: 'Cap Table',
    description: 'Curated founder community, private dinners & events.',
    badgeClass: 'bg-emerald-600/15 text-emerald-800 border-emerald-600/30',
    accentHex: '#059669',
  },
};

export const VENTURE_LIST: Venture[] = Object.values(VENTURES);

export const PIPELINE_STAGES: Record<VentureKey, string[]> = {
  tmpsolves: [
    'Researched',
    'Qualified',
    'Draft Ready',
    'Approved',
    'Contacted',
    'Follow-up Due',
    'Replied',
    'Teardown Sent',
    'Call Booked',
    'Call Done',
    'Proposal Sent',
    'Negotiation',
    'Won',
    'Lost',
    'Nurture',
  ],
  mpshow: [
    'Lead',
    'Contacted',
    'Replied',
    'Call Booked',
    'Slot Held',
    'Paid',
    'Recorded',
    'Editing',
    'Published',
    'Testimonial Requested',
    'Referral Requested',
    'Lost or Nurture',
  ],
  tanktotable: [
    'Target',
    'Warm Intro Needed',
    'Contacted',
    'Replied',
    'Confirmed',
    'Recorded',
    'Editing',
    'Published',
    'Collab Posted',
    'Sponsor Follow-up',
    'Lost or Nurture',
  ],
  captable: [
    'Target',
    'Contacted',
    'Replied',
    'Confirmed',
    'Attended',
    'Follow-up',
    'Partner or Sponsor',
    'Lost or Nurture',
  ],
};

export const CLOSED_STAGES = new Set(['Won', 'Lost', 'Nurture', 'Lost or Nurture', 'Published', 'Attended']);

export const ALL_PERMISSIONS: Permission[] = [
  'view_money',
  'view_all_deals',
  'view_contacts',
  'view_team_performance',
  'approve_outreach',
  'manage_users',
  'manage_settings',
  'admin_override',
  'export_data',
];

export const ROLE_DEFINITIONS: Record<RoleKey, RoleDefinition> = {
  admin: {
    key: 'admin',
    label: 'Admin / Founder',
    description: 'Full access, approvals, team performance, financials and settings.',
    defaultPermissions: [...ALL_PERMISSIONS],
  },
  cto: {
    key: 'cto',
    label: 'CTO / Delivery',
    description: 'Build tasks, deployments, bugs, client delivery and technical milestones.',
    defaultPermissions: ['view_contacts', 'view_all_deals', 'export_data'],
  },
  bd: {
    key: 'bd',
    label: 'Business Development',
    description: 'Outreach, pitches, replies, guest & partner follow-ups.',
    defaultPermissions: ['view_contacts', 'view_all_deals', 'export_data'],
  },
  founders_office: {
    key: 'founders_office',
    label: "Founder's Office",
    description: 'Outreach ops, social media, sales coordination and operations.',
    defaultPermissions: ['view_contacts', 'view_all_deals', 'export_data'],
  },
  editor: {
    key: 'editor',
    label: 'Video Editor',
    description: 'Assigned video edits, raw footage, clips, revisions and publish dates.',
    defaultPermissions: [],
  },
  viewer: {
    key: 'viewer',
    label: 'Viewer',
    description: 'Read-only access to assigned workspace views.',
    defaultPermissions: [],
  },
};

export const DEFAULT_WHATSAPP_RULES: WhatsAppRule[] = [
  {
    id: 'rule-1',
    key: 'morning_summary',
    label: 'Morning Task Summary',
    description: 'Sends each team member their list of tasks due today.',
    enabled: true,
    templateName: 'tmps_morning_summary_v1',
    scheduleLabel: 'Daily 09:00 IST',
  },
  {
    id: 'rule-2',
    key: 'deadline_2h',
    label: '2-Hour Deadline Reminder',
    description: 'Reminder sent 2 hours before an important deadline.',
    enabled: true,
    templateName: 'tmps_deadline_2h_v1',
    scheduleLabel: '2h before due',
  },
  {
    id: 'rule-3',
    key: 'task_overdue',
    label: 'Immediate Overdue Alert',
    description: 'Sent immediately when an open task passes its due time.',
    enabled: true,
    templateName: 'tmps_task_overdue_v1',
    scheduleLabel: 'At due + 1m',
  },
  {
    id: 'rule-4',
    key: 'overdue_retry_2h',
    label: 'Overdue Second Reminder (+2h)',
    description: 'Sent if no update was logged 2 hours after the deadline.',
    enabled: true,
    templateName: 'tmps_overdue_retry_v1',
    scheduleLabel: 'At due + 2h',
  },
  {
    id: 'rule-5',
    key: 'escalation_admin',
    label: 'Escalation to Mradul',
    description: 'Escalates to Admin if there is still no update after the second reminder.',
    enabled: true,
    templateName: 'tmps_admin_escalation_v1',
    scheduleLabel: 'At due + 4h',
  },
  {
    id: 'rule-6',
    key: 'evening_update',
    label: 'Evening Daily Update',
    description: 'Prompts team to log EOD progress before quiet hours.',
    enabled: true,
    templateName: 'tmps_evening_update_v1',
    scheduleLabel: 'Daily 19:30 IST',
  },
  {
    id: 'rule-7',
    key: 'meeting_reminder',
    label: 'Meeting & Call Reminder',
    description: 'Pre-call reminder with prep notes and direct CRM link.',
    enabled: true,
    templateName: 'tmps_meeting_reminder_v1',
    scheduleLabel: '1h before call',
  },
  {
    id: 'rule-8',
    key: 'followup_due',
    label: 'Follow-up Due Reminder',
    description: 'Alerts owner when a prospect or partner follow-up is due.',
    enabled: true,
    templateName: 'tmps_followup_due_v1',
    scheduleLabel: 'Daily 11:00 IST',
  },
  {
    id: 'rule-9',
    key: 'payment_due',
    label: 'Payment Due Alert',
    description: 'Notifies invoice owner and Mradul when payment is due or overdue.',
    enabled: true,
    templateName: 'tmps_payment_due_v1',
    scheduleLabel: 'Daily 10:00 IST',
  },
];

export const TASK_STATUS_META: Record<
  string,
  { label: string; badge: string }
> = {
  not_started: { label: 'Not Started', badge: 'bg-slate-500/15 text-slate-800 border-slate-400/30' },
  in_progress: { label: 'In Progress', badge: 'bg-blue-500/15 text-blue-800 border-blue-500/30' },
  waiting: { label: 'Waiting', badge: 'bg-violet-500/15 text-violet-800 border-violet-500/30' },
  blocked: { label: 'Blocked', badge: 'bg-amber-500/20 text-amber-900 border-amber-500/40' },
  review: { label: 'In Review', badge: 'bg-cyan-500/15 text-cyan-800 border-cyan-500/30' },
  done: { label: 'Done ✓', badge: 'bg-emerald-500/20 text-emerald-900 border-emerald-500/35' },
};

export const PRIORITY_META: Record<string, { label: string; badge: string }> = {
  urgent: { label: 'Urgent', badge: 'bg-rose-600 text-white' },
  high: { label: 'High', badge: 'bg-orange-500/20 text-orange-900 border border-orange-500/35' },
  normal: { label: 'Normal', badge: 'bg-blue-500/15 text-blue-800 border border-blue-500/25' },
  low: { label: 'Low', badge: 'bg-slate-500/15 text-slate-700 border border-slate-400/25' },
};

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export function formatDateTimeIST(iso: string | undefined, timezone = DEFAULT_TIMEZONE): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: timezone,
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return d.toISOString();
  }
}

export function formatDateIST(iso: string | undefined, timezone = DEFAULT_TIMEZONE): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: timezone,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function isTaskOverdue(task: { dueDate: string; status: string }, now = new Date()): boolean {
  if (task.status === 'done') return false;
  const due = new Date(task.dueDate);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < now.getTime();
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}
