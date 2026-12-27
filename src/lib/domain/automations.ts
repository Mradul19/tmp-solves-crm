import { generateId } from '../auth/crypto';
import { isTaskOverdue } from '../constants';
import { dispatchWhatsAppReminder } from '../providers/whatsapp';
import { appendAutomationLog } from '../store/repository';
import type {
  ClientProject,
  Contact,
  ContentItem,
  DatabaseState,
  Episode,
  Meeting,
  Opportunity,
  OutreachDraft,
  Task,
  VentureKey,
} from '../types';

function plusDaysIso(days: number): string {
  return new Date(Date.now() + days * 86400 * 1000).toISOString();
}

function plusHoursIso(hours: number): string {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

function hasTaskWithKey(db: DatabaseState, titleMatch: string, linkedId?: string): boolean {
  return db.tasks.some(
    (t) =>
      !t.deletedAt &&
      t.title.toLowerCase() === titleMatch.toLowerCase() &&
      (!linkedId || t.linkedId === linkedId)
  );
}

function createAutoTask(
  db: DatabaseState,
  input: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdatedAt' | 'lastUpdate' | 'assignedBy' | 'createdBy'> & {
    actorName: string;
    rule: string;
    triggerEntity: string;
  }
): Task | null {
  if (hasTaskWithKey(db, input.title, input.linkedId)) return null;
  const now = new Date().toISOString();
  const task: Task = {
    id: generateId('tk'),
    title: input.title,
    outcome: input.outcome,
    venture: input.venture,
    category: input.category,
    ownerId: input.ownerId,
    collaboratorIds: input.collaboratorIds,
    priority: input.priority,
    status: input.status,
    dueDate: input.dueDate,
    linkedType: input.linkedType,
    linkedId: input.linkedId,
    linkedLabel: input.linkedLabel,
    lastUpdate: `Auto-created by rule: ${input.rule}`,
    lastUpdatedAt: now,
    createdBy: 'system',
    assignedBy: 'system',
    createdAt: now,
    updatedAt: now,
  };
  db.tasks.unshift(task);
  appendAutomationLog(db, {
    rule: input.rule,
    triggerEntity: input.triggerEntity,
    detail: `Auto-created task "${task.title}"`,
    actorName: input.actorName,
  });
  return task;
}

export function runOutreachSentAutomation(db: DatabaseState, draft: OutreachDraft, actorName: string): void {
  const ownerId = db.users.find((u) => u.role === 'bd' && u.active)?.id || 'usr-mradul';
  createAutoTask(db, {
    title: `Follow up with ${draft.contactName} (Step ${draft.sequenceStep + 1})`,
    outcome: `Log reply or send Step ${draft.sequenceStep + 1} follow-up on ${draft.channel}`,
    venture: draft.venture,
    category: 'follow_up',
    ownerId,
    collaboratorIds: [],
    priority: 'normal',
    status: 'not_started',
    dueDate: plusDaysIso(2),
    linkedType: 'contact',
    linkedId: draft.contactId,
    linkedLabel: draft.contactName,
    actorName,
    rule: 'Outreach Sent → Follow-up Task',
    triggerEntity: draft.id,
  });
}

export function runReplyReceivedAutomation(db: DatabaseState, draft: OutreachDraft, actorName: string): void {
  createAutoTask(db, {
    title: `Respond to reply from ${draft.contactName}`,
    outcome: 'Send tailored reply and move prospect to teardown or call booked',
    venture: draft.venture,
    category: 'bd_followup',
    ownerId: 'usr-mradul',
    collaboratorIds: [db.users.find((u) => u.role === 'bd' && u.active)?.id || 'usr-mradul'],
    priority: 'urgent',
    status: 'not_started',
    dueDate: plusHoursIso(4),
    linkedType: 'contact',
    linkedId: draft.contactId,
    linkedLabel: draft.contactName,
    actorName,
    rule: 'Reply Received → Urgent Action Task',
    triggerEntity: draft.id,
  });
}

export function runCallBookedAutomation(db: DatabaseState, meeting: Meeting, actorName: string): void {
  if (meeting.meetingType === 'sales_call' || meeting.meetingType === 'discovery' || meeting.meetingType === 'closing') {
    createAutoTask(db, {
      title: `Prep for ${meeting.title}`,
      outcome: 'Review founder research, weak point teardown & offer sheet before call',
      venture: meeting.venture,
      category: 'meeting_prep',
      ownerId: 'usr-mradul',
      collaboratorIds: meeting.participantIds,
      priority: 'high',
      status: 'not_started',
      dueDate: new Date(Math.max(Date.now() + 3600 * 1000, new Date(meeting.startTime).getTime() - 2 * 3600 * 1000)).toISOString(),
      linkedType: 'meeting',
      linkedId: meeting.id,
      linkedLabel: meeting.title,
      actorName,
      rule: 'Call Booked → Prep Task',
      triggerEntity: meeting.id,
    });
  }
}

export function runProposalSentAutomation(db: DatabaseState, opp: Opportunity, actorName: string): void {
  createAutoTask(db, {
    title: `Follow up on proposal — ${opp.companyName || opp.contactName}`,
    outcome: 'Confirm decision timeline or address objections',
    venture: opp.venture,
    category: 'follow_up',
    ownerId: opp.ownerId,
    collaboratorIds: [],
    priority: 'high',
    status: 'not_started',
    dueDate: plusDaysIso(2),
    linkedType: 'deal',
    linkedId: opp.id,
    linkedLabel: opp.title,
    actorName,
    rule: 'Proposal Sent → 2-Day Follow-up Task',
    triggerEntity: opp.id,
  });
}

export function runDealWonAutomation(db: DatabaseState, opp: Opportunity, actorName: string): void {
  const existing = db.projects.find((p) => p.dealId === opp.id);
  if (existing) return;

  const ownerId = db.users.find((u) => u.role === 'cto' && u.active)?.id || opp.ownerId;
  const now = new Date().toISOString();
  const project: ClientProject = {
    id: generateId('pr'),
    name: `${opp.companyName || opp.contactName} — Onboarding`,
    clientName: opp.contactName,
    companyName: opp.companyName,
    contactId: opp.contactId,
    dealId: opp.id,
    venture: opp.venture,
    offerSold: opp.offer || opp.title,
    startDate: now,
    targetCompletionDate: plusDaysIso(30),
    ownerId,
    milestones: [
      { id: generateId('ms'), title: 'Kickoff call & asset collection', dueDate: plusDaysIso(3), ownerId, completed: false },
      { id: generateId('ms'), title: 'Core build / production sprint', dueDate: plusDaysIso(18), ownerId, completed: false },
      { id: generateId('ms'), title: 'QA review & launch', dueDate: plusDaysIso(30), ownerId, completed: false },
    ],
    deliverables: [opp.offer || 'Deliverables per signed scope'],
    assetsReceived: 'Awaiting onboarding form',
    blockers: '',
    reviewStatus: 'on_track',
    launchLink: '',
    caseStudyStatus: 'not_started',
    testimonialStatus: 'not_started',
    retainerStatus: 'none',
    progress: 10,
    createdAt: now,
    updatedAt: now,
  };
  db.projects.unshift(project);

  createAutoTask(db, {
    title: `Onboard new client: ${opp.companyName || opp.contactName}`,
    outcome: 'Send kickoff form, collect brand assets, schedule kickoff call',
    venture: opp.venture,
    category: 'delivery',
    ownerId,
    collaboratorIds: ['usr-mradul'],
    priority: 'urgent',
    status: 'not_started',
    dueDate: plusDaysIso(1),
    linkedType: 'project',
    linkedId: project.id,
    linkedLabel: project.name,
    actorName,
    rule: 'Deal Won → Onboarding Project',
    triggerEntity: opp.id,
  });
}

export function runRecordingCompleteAutomation(
  db: DatabaseState,
  target: { id: string; title: string; venture: VentureKey; editDeadline: string; kind: 'content' | 'episode' },
  actorName: string
): void {
  const editorId = db.users.find((u) => u.role === 'editor' && u.active)?.id || 'usr-mradul';
  createAutoTask(db, {
    title: `Edit master video — ${target.title}`,
    outcome: 'Master 4K cut uploaded and shared for founder review',
    venture: target.venture,
    category: 'content',
    ownerId: editorId,
    collaboratorIds: [],
    priority: 'high',
    status: 'not_started',
    dueDate: target.editDeadline || plusDaysIso(4),
    linkedType: target.kind,
    linkedId: target.id,
    linkedLabel: target.title,
    actorName,
    rule: 'Recording Complete → Edit Task',
    triggerEntity: target.id,
  });
  createAutoTask(db, {
    title: `Cut 6 short-form clips — ${target.title}`,
    outcome: '6 vertical captioned reels ready for scheduling',
    venture: target.venture,
    category: 'content',
    ownerId: editorId,
    collaboratorIds: [],
    priority: 'normal',
    status: 'not_started',
    dueDate: target.editDeadline || plusDaysIso(5),
    linkedType: target.kind,
    linkedId: target.id,
    linkedLabel: target.title,
    actorName,
    rule: 'Recording Complete → Clips Task',
    triggerEntity: target.id,
  });
}

export function runContentPublishedAutomation(
  db: DatabaseState,
  item: ContentItem | Episode,
  actorName: string
): void {
  const foId = db.users.find((u) => u.role === 'founders_office' && u.active)?.id || 'usr-mradul';
  createAutoTask(db, {
    title: `24h Metrics Check — ${item.title}`,
    outcome: 'Log views, comments, saves, shares, DMs & attributed calls',
    venture: item.venture,
    category: 'metrics',
    ownerId: foId,
    collaboratorIds: [],
    priority: 'normal',
    status: 'not_started',
    dueDate: plusDaysIso(1),
    linkedType: 'content',
    linkedId: item.id,
    linkedLabel: item.title,
    actorName,
    rule: 'Content Published → 24h Metrics Check',
    triggerEntity: item.id,
  });
  createAutoTask(db, {
    title: `7-Day Metrics Check — ${item.title}`,
    outcome: 'Log 7-day retention, saves, DMs & pipeline attribution',
    venture: item.venture,
    category: 'metrics',
    ownerId: foId,
    collaboratorIds: [],
    priority: 'normal',
    status: 'not_started',
    dueDate: plusDaysIso(7),
    linkedType: 'content',
    linkedId: item.id,
    linkedLabel: item.title,
    actorName,
    rule: 'Content Published → 7d Metrics Check',
    triggerEntity: item.id,
  });
}

export function runProjectLaunchedAutomation(db: DatabaseState, project: ClientProject, actorName: string): void {
  createAutoTask(db, {
    title: `Request testimonial — ${project.clientName}`,
    outcome: 'Written or video testimonial captured with public-use permission',
    venture: project.venture,
    category: 'testimonial',
    ownerId: 'usr-mradul',
    collaboratorIds: [],
    priority: 'high',
    status: 'not_started',
    dueDate: plusDaysIso(3),
    linkedType: 'project',
    linkedId: project.id,
    linkedLabel: project.name,
    actorName,
    rule: 'Project Launched → Testimonial Task',
    triggerEntity: project.id,
  });
  createAutoTask(db, {
    title: `Draft case study proof asset — ${project.companyName}`,
    outcome: 'Create proof asset entry with verified metrics & permission flag',
    venture: project.venture,
    category: 'testimonial',
    ownerId: db.users.find((u) => u.role === 'founders_office' && u.active)?.id || 'usr-mradul',
    collaboratorIds: ['usr-mradul'],
    priority: 'normal',
    status: 'not_started',
    dueDate: plusDaysIso(5),
    linkedType: 'project',
    linkedId: project.id,
    linkedLabel: project.name,
    actorName,
    rule: 'Project Launched → Case Study Task',
    triggerEntity: project.id,
  });
}

export function runContactOptOutAutomation(db: DatabaseState, contact: Contact, actorName: string): void {
  const already = db.suppressions.some(
    (s) => s.contactId === contact.id || (contact.email && s.identifier.toLowerCase() === contact.email.toLowerCase())
  );
  if (!already) {
    db.suppressions.unshift({
      id: generateId('sup'),
      contactId: contact.id,
      identifier: contact.email || contact.linkedinUrl || contact.fullName,
      reason: contact.dncReason || 'Contact opted out / marked Do Not Contact',
      source: 'CRM DNC Toggle',
      addedBy: actorName,
      createdAt: new Date().toISOString(),
    });
  }

  // Cancel open outreach follow-up tasks linked to this contact
  let cancelled = 0;
  for (const t of db.tasks) {
    if (
      t.linkedType === 'contact' &&
      t.linkedId === contact.id &&
      (t.category === 'follow_up' || t.category === 'bd_followup') &&
      t.status !== 'done'
    ) {
      t.status = 'done';
      t.proofOfCompletion = 'Auto-cancelled: Contact marked Do-Not-Contact / Opted Out';
      t.lastUpdate = 'Auto-cancelled due to DNC suppression';
      t.updatedAt = new Date().toISOString();
      cancelled++;
    }
  }

  // Park pending drafts
  for (const d of db.outreachDrafts) {
    if (d.contactId === contact.id && d.status !== 'sent' && d.status !== 'rejected') {
      d.status = 'rejected';
      d.reviewNote = 'Blocked: Contact opted out / DNC';
      d.replyStatus = 'opted_out';
      d.updatedAt = new Date().toISOString();
    }
  }

  appendAutomationLog(db, {
    rule: 'Contact Opt-Out → Suppress & Cancel Tasks',
    triggerEntity: contact.id,
    detail: `Added ${contact.fullName} to suppression list and cancelled ${cancelled} future follow-up task(s).`,
    actorName,
  });
}

export async function runTaskBlockedNotification(db: DatabaseState, task: Task): Promise<void> {
  if (!task.unblockerId) return;
  const unblocker = db.users.find((u) => u.id === task.unblockerId);
  if (!unblocker) return;
  await dispatchWhatsAppReminder(db, {
    recipient: unblocker,
    ruleKey: 'task_overdue',
    ruleLabel: 'Blocked Task Needs Unblock',
    templateName: 'tmps_task_blocked_v1',
    message: `BLOCKED: "${task.title}" needs you to unblock. Reason: ${task.blockerReason || 'See CRM'}.`,
    crmPath: `/tasks?id=${task.id}`,
    dedupeKey: `task_blocked:${task.id}:${task.updatedAt.slice(0, 13)}`,
  });
}

/**
 * Evaluates due/overdue reminder rules with deduplication and quiet-hours enforcement.
 */
export async function runSchedulerTick(db: DatabaseState): Promise<{ sent: number; deduplicated: number; skipped: number }> {
  const now = new Date();
  const dateKey = now.toISOString().slice(0, 10);
  let sent = 0;
  let deduplicated = 0;
  let skipped = 0;

  const adminUser = db.users.find((u) => u.role === 'admin' && u.active);
  const rulesMap = new Map(db.whatsappRules.map((r) => [r.key, r]));

  const recordResult = (status: string, isDedupe: boolean) => {
    if (isDedupe) deduplicated++;
    else if (status === 'delivered') sent++;
    else skipped++;
  };

  // 1. Overdue tasks -> immediate alert + +2h retry + admin escalation
  for (const task of db.tasks) {
    if (task.deletedAt || !isTaskOverdue(task, now)) continue;
    const owner = db.users.find((u) => u.id === task.ownerId);
    if (!owner) continue;

    const hoursPast = (now.getTime() - new Date(task.dueDate).getTime()) / 3600000;
    const ruleImmediate = rulesMap.get('task_overdue');
    if (ruleImmediate?.enabled) {
      const res = await dispatchWhatsAppReminder(db, {
        recipient: owner,
        ruleKey: ruleImmediate.key,
        ruleLabel: ruleImmediate.label,
        templateName: ruleImmediate.templateName,
        message: `OVERDUE: "${task.title}" (Owner: ${owner.name}). Due: ${new Date(task.dueDate).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}.`,
        crmPath: `/tasks?id=${task.id}`,
        dedupeKey: `task_overdue:${task.id}:${dateKey}`,
      });
      recordResult(res.delivery.status, res.deduplicated);
    }

    const ruleRetry = rulesMap.get('overdue_retry_2h');
    if (ruleRetry?.enabled && hoursPast >= 2) {
      const res = await dispatchWhatsAppReminder(db, {
        recipient: owner,
        ruleKey: ruleRetry.key,
        ruleLabel: ruleRetry.label,
        templateName: ruleRetry.templateName,
        message: `2ND REMINDER (No update +2h): "${task.title}" (Owner: ${owner.name}). Please log progress or mark blocked.`,
        crmPath: `/tasks?id=${task.id}`,
        dedupeKey: `overdue_retry_2h:${task.id}:${dateKey}`,
      });
      recordResult(res.delivery.status, res.deduplicated);
    }

    const ruleEsc = rulesMap.get('escalation_admin');
    if (ruleEsc?.enabled && adminUser && hoursPast >= 4 && owner.id !== adminUser.id) {
      const res = await dispatchWhatsAppReminder(db, {
        recipient: adminUser,
        ruleKey: ruleEsc.key,
        ruleLabel: ruleEsc.label,
        templateName: ruleEsc.templateName,
        message: `ESCALATION: "${task.title}" owned by ${owner.name} is ${Math.floor(hoursPast)}h overdue with no resolution.`,
        crmPath: `/tasks?id=${task.id}`,
        dedupeKey: `escalation_admin:${task.id}:${dateKey}`,
      });
      recordResult(res.delivery.status, res.deduplicated);
    }
  }

  // 2. Payment due / overdue reminders
  const rulePay = rulesMap.get('payment_due');
  if (rulePay?.enabled) {
    for (const inv of db.invoices) {
      if (inv.status === 'paid' || inv.status === 'void' || inv.status === 'draft') continue;
      const due = new Date(inv.dueDate);
      if (due.getTime() - now.getTime() <= 48 * 3600000) {
        const recipients = [
          db.users.find((u) => u.id === inv.ownerId),
          adminUser,
        ].filter((u, idx, arr): u is NonNullable<typeof u> => Boolean(u) && arr.findIndex((x) => x?.id === u?.id) === idx);
        for (const r of recipients) {
          const res = await dispatchWhatsAppReminder(db, {
            recipient: r,
            ruleKey: rulePay.key,
            ruleLabel: rulePay.label,
            templateName: rulePay.templateName,
            message: `PAYMENT ${inv.status.toUpperCase()}: ${inv.invoiceNumber} (${inv.clientName}) ${inv.currency} ${inv.amount.toLocaleString()}.`,
            crmPath: `/delivery?tab=invoices`,
            dedupeKey: `payment_due:${inv.id}:${r.id}:${dateKey}`,
          });
          recordResult(res.delivery.status, res.deduplicated);
        }
      }
    }
  }

  // 3. Upcoming meetings (next 2 hours)
  const ruleMtg = rulesMap.get('meeting_reminder');
  if (ruleMtg?.enabled) {
    for (const m of db.meetings) {
      if (m.status !== 'scheduled') continue;
      const diffHours = (new Date(m.startTime).getTime() - now.getTime()) / 3600000;
      if (diffHours > 0 && diffHours <= 2.5) {
        const owner = db.users.find((u) => u.id === m.ownerId);
        if (!owner) continue;
        const res = await dispatchWhatsAppReminder(db, {
          recipient: owner,
          ruleKey: ruleMtg.key,
          ruleLabel: ruleMtg.label,
          templateName: ruleMtg.templateName,
          message: `UPCOMING CALL: "${m.title}" with ${m.contactName} in ~${Math.max(15, Math.round(diffHours * 60))}m.`,
          crmPath: `/meetings?id=${m.id}`,
          dedupeKey: `meeting_reminder:${m.id}:${dateKey}`,
        });
        recordResult(res.delivery.status, res.deduplicated);
      }
    }
  }

  appendAutomationLog(db, {
    rule: 'Scheduler Tick Evaluated',
    triggerEntity: 'scheduler',
    detail: `Evaluated reminder rules: ${sent} delivered, ${deduplicated} deduplicated, ${skipped} skipped.`,
    actorName: 'Scheduler',
  });

  return { sent, deduplicated, skipped };
}
