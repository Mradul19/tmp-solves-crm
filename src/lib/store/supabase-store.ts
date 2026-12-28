import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Activity,
  AuditLogEntry,
  AutomationLog,
  ClientProject,
  Company,
  Contact,
  ContentItem,
  DatabaseState,
  Episode,
  ImportJob,
  Invoice,
  Meeting,
  NotificationDelivery,
  Opportunity,
  OutreachCampaign,
  OutreachDraft,
  ProofAsset,
  SuppressionEntry,
  Task,
  TaskUpdate,
  UserRecord,
  WhatsAppRule,
  WorkspaceSettings,
} from '../types';
import { createSupabaseAdminClient } from '../supabase/server';
import { createSeedState } from './seed';

// Generic snake_case <-> camelCase helpers for flat row mappings
function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function optStr(v: unknown): string | undefined {
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}
function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}
function arr<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

// ---------- MAPPERS ----------
const mapSettings = {
  toDb: (s: WorkspaceSettings) => ({
    id: 'default',
    workspace_name: s.workspaceName,
    default_timezone: s.defaultTimezone,
    quiet_hours_start: s.quietHoursStart,
    quiet_hours_end: s.quietHoursEnd,
    escalation_delay_hours: s.escalationDelayHours,
    allow_external_import_api: s.allowExternalImportApi,
    updated_at: s.updatedAt,
  }),
  fromDb: (r: Record<string, unknown>): WorkspaceSettings => ({
    workspaceName: str(r.workspace_name),
    defaultTimezone: str(r.default_timezone) || 'Asia/Kolkata',
    quietHoursStart: str(r.quiet_hours_start) || '22:30',
    quietHoursEnd: str(r.quiet_hours_end) || '08:00',
    escalationDelayHours: num(r.escalation_delay_hours, 2),
    allowExternalImportApi: Boolean(r.allow_external_import_api),
    updatedAt: str(r.updated_at),
  }),
};

const mapUser = {
  toDb: (u: UserRecord) => ({
    id: u.id,
    email: u.email,
    password_hash: u.passwordHash,
    name: u.name,
    initials: u.initials,
    title: u.title,
    role: u.role,
    active: u.active,
    permissions: u.permissions,
    whatsapp_number: u.whatsappNumber,
    whatsapp_opt_in: u.whatsappOptIn,
    whatsapp_opt_in_date: u.whatsappOptInDate || null,
    reminders_paused: u.remindersPaused,
    timezone: u.timezone,
    invite_token: u.inviteToken || null,
    invite_accepted: u.inviteAccepted ?? true,
    created_at: u.createdAt,
    updated_at: u.updatedAt,
  }),
  fromDb: (r: Record<string, unknown>): UserRecord => ({
    id: str(r.id),
    email: str(r.email),
    passwordHash: str(r.password_hash),
    name: str(r.name),
    initials: str(r.initials),
    title: str(r.title),
    role: r.role as UserRecord['role'],
    active: Boolean(r.active),
    permissions: arr(r.permissions),
    whatsappNumber: str(r.whatsapp_number),
    whatsappOptIn: Boolean(r.whatsapp_opt_in),
    whatsappOptInDate: optStr(r.whatsapp_opt_in_date),
    remindersPaused: Boolean(r.reminders_paused),
    timezone: str(r.timezone) || 'Asia/Kolkata',
    inviteToken: optStr(r.invite_token),
    inviteAccepted: r.invite_accepted !== false,
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
  }),
};

const mapCompany = {
  toDb: (c: Company) => ({
    id: c.id,
    name: c.name,
    website: c.website,
    country: c.country,
    city: c.city,
    industry: c.industry,
    niche: c.niche,
    founder_name: c.founderName,
    team_size: c.teamSize,
    revenue_signal: c.revenueSignal,
    funding_signal: c.fundingSignal,
    marketing_weakness: c.marketingWeakness,
    source: c.source,
    source_url: c.sourceUrl,
    qualification_score: c.qualificationScore,
    owner_id: c.ownerId,
    ventures: c.ventures,
    notes: c.notes,
    created_by: c.createdBy,
    updated_by: c.updatedBy,
    created_at: c.createdAt,
    updated_at: c.updatedAt,
    deleted_at: c.deletedAt || null,
  }),
  fromDb: (r: Record<string, unknown>): Company => ({
    id: str(r.id),
    name: str(r.name),
    website: str(r.website),
    country: str(r.country),
    city: str(r.city),
    industry: str(r.industry),
    niche: str(r.niche),
    founderName: str(r.founder_name),
    teamSize: str(r.team_size),
    revenueSignal: str(r.revenue_signal),
    fundingSignal: str(r.funding_signal),
    marketingWeakness: str(r.marketing_weakness),
    source: str(r.source),
    sourceUrl: str(r.source_url),
    qualificationScore: num(r.qualification_score, 50),
    ownerId: str(r.owner_id),
    ventures: arr(r.ventures),
    notes: str(r.notes),
    createdBy: str(r.created_by),
    updatedBy: str(r.updated_by),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
    deletedAt: optStr(r.deleted_at),
  }),
};

const mapContact = {
  toDb: (c: Contact) => ({
    id: c.id,
    full_name: c.fullName,
    role_title: c.roleTitle,
    company_id: c.companyId || null,
    company_name: c.companyName,
    country: c.country,
    city: c.city,
    email: c.email,
    email_verification_status: c.emailVerificationStatus,
    phone: c.phone,
    whatsapp: c.whatsapp,
    linkedin_url: c.linkedinUrl,
    x_url: c.xUrl,
    instagram_url: c.instagramUrl,
    website: c.website,
    contact_type: c.contactType,
    ventures: c.ventures,
    source: c.source,
    source_url: c.sourceUrl,
    lead_score: c.leadScore,
    qualification_status: c.qualificationStatus,
    trigger_note: c.trigger,
    weak_point: c.weakPoint,
    last_contacted_date: c.lastContactedDate || null,
    next_follow_up_date: c.nextFollowUpDate || null,
    owner_id: c.ownerId,
    tags: c.tags,
    do_not_contact: c.doNotContact,
    dnc_reason: c.dncReason || null,
    notes: c.notes,
    created_by: c.createdBy,
    updated_by: c.updatedBy,
    created_at: c.createdAt,
    updated_at: c.updatedAt,
    deleted_at: c.deletedAt || null,
  }),
  fromDb: (r: Record<string, unknown>): Contact => ({
    id: str(r.id),
    fullName: str(r.full_name),
    roleTitle: str(r.role_title),
    companyId: optStr(r.company_id),
    companyName: str(r.company_name),
    country: str(r.country),
    city: str(r.city),
    email: str(r.email),
    emailVerificationStatus: (str(r.email_verification_status) || 'unknown') as Contact['emailVerificationStatus'],
    phone: str(r.phone),
    whatsapp: str(r.whatsapp),
    linkedinUrl: str(r.linkedin_url),
    xUrl: str(r.x_url),
    instagramUrl: str(r.instagram_url),
    website: str(r.website),
    contactType: (str(r.contact_type) || 'prospect') as Contact['contactType'],
    ventures: arr(r.ventures),
    source: str(r.source),
    sourceUrl: str(r.source_url),
    leadScore: num(r.lead_score, 50),
    qualificationStatus: (str(r.qualification_status) || 'unqualified') as Contact['qualificationStatus'],
    trigger: str(r.trigger_note),
    weakPoint: str(r.weak_point),
    lastContactedDate: optStr(r.last_contacted_date),
    nextFollowUpDate: optStr(r.next_follow_up_date),
    ownerId: str(r.owner_id),
    tags: arr(r.tags),
    doNotContact: Boolean(r.do_not_contact),
    dncReason: optStr(r.dnc_reason),
    notes: str(r.notes),
    createdBy: str(r.created_by),
    updatedBy: str(r.updated_by),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
    deletedAt: optStr(r.deleted_at),
  }),
};

const mapOpportunity = {
  toDb: (o: Opportunity) => ({
    id: o.id,
    title: o.title,
    contact_id: o.contactId,
    contact_name: o.contactName,
    company_id: o.companyId || null,
    company_name: o.companyName,
    venture: o.venture,
    owner_id: o.ownerId,
    stage: o.stage,
    estimated_value: o.estimatedValue,
    currency: o.currency,
    probability: o.probability,
    expected_close_date: o.expectedCloseDate,
    source: o.source,
    offer: o.offer,
    next_action: o.nextAction,
    next_action_date: o.nextActionDate,
    last_activity_date: o.lastActivityDate,
    loss_reason: o.lossReason || null,
    notes: o.notes,
    feature_fee: o.featureFee ?? null,
    payment_status: o.paymentStatus || null,
    recording_date: o.recordingDate || null,
    studio: o.studio || null,
    collab_commitments: o.collabCommitments || null,
    publish_date: o.publishDate || null,
    episode_link: o.episodeLink || null,
    testimonial_status: o.testimonialStatus || null,
    shark_tank_season: o.sharkTankSeason || null,
    shark_tank_episode: o.sharkTankEpisode || null,
    air_date: o.airDate || null,
    target_publish_date: o.targetPublishDate || null,
    intro_source: o.introSource || null,
    collab_status: o.collabStatus || null,
    sponsor_relevance: o.sponsorRelevance || null,
    event_name: o.eventName || null,
    attended: typeof o.attended === 'boolean' ? o.attended : null,
    created_by: o.createdBy,
    updated_by: o.updatedBy,
    created_at: o.createdAt,
    updated_at: o.updatedAt,
    deleted_at: o.deletedAt || null,
  }),
  fromDb: (r: Record<string, unknown>): Opportunity => ({
    id: str(r.id),
    title: str(r.title),
    contactId: str(r.contact_id),
    contactName: str(r.contact_name),
    companyId: optStr(r.company_id),
    companyName: str(r.company_name),
    venture: r.venture as Opportunity['venture'],
    ownerId: str(r.owner_id),
    stage: str(r.stage),
    estimatedValue: num(r.estimated_value, 0),
    currency: str(r.currency) || 'USD',
    probability: num(r.probability, 30),
    expectedCloseDate: str(r.expected_close_date),
    source: str(r.source),
    offer: str(r.offer),
    nextAction: str(r.next_action),
    nextActionDate: str(r.next_action_date),
    lastActivityDate: str(r.last_activity_date),
    lossReason: optStr(r.loss_reason),
    notes: str(r.notes),
    featureFee: r.feature_fee === null || r.feature_fee === undefined ? undefined : num(r.feature_fee),
    paymentStatus: optStr(r.payment_status) as Opportunity['paymentStatus'],
    recordingDate: optStr(r.recording_date),
    studio: optStr(r.studio),
    collabCommitments: optStr(r.collab_commitments),
    publishDate: optStr(r.publish_date),
    episodeLink: optStr(r.episode_link),
    testimonialStatus: optStr(r.testimonial_status) as Opportunity['testimonialStatus'],
    sharkTankSeason: optStr(r.shark_tank_season),
    sharkTankEpisode: optStr(r.shark_tank_episode),
    airDate: optStr(r.air_date),
    targetPublishDate: optStr(r.target_publish_date),
    introSource: optStr(r.intro_source),
    collabStatus: optStr(r.collab_status) as Opportunity['collabStatus'],
    sponsorRelevance: optStr(r.sponsor_relevance),
    eventName: optStr(r.event_name),
    attended: typeof r.attended === 'boolean' ? r.attended : undefined,
    createdBy: str(r.created_by),
    updatedBy: str(r.updated_by),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
    deletedAt: optStr(r.deleted_at),
  }),
};

const mapCampaign = {
  toDb: (c: OutreachCampaign) => ({
    id: c.id,
    name: c.name,
    venture: c.venture,
    channel: c.channel,
    description: c.description,
    created_by: c.createdBy,
    created_at: c.createdAt,
  }),
  fromDb: (r: Record<string, unknown>): OutreachCampaign => ({
    id: str(r.id),
    name: str(r.name),
    venture: r.venture as OutreachCampaign['venture'],
    channel: r.channel as OutreachCampaign['channel'],
    description: str(r.description),
    createdBy: str(r.created_by),
    createdAt: str(r.created_at),
  }),
};

const mapDraft = {
  toDb: (d: OutreachDraft) => ({
    id: d.id,
    campaign_id: d.campaignId,
    campaign_name: d.campaignName,
    batch_label: d.batchLabel,
    contact_id: d.contactId,
    contact_name: d.contactName,
    role_title: d.roleTitle,
    company_name: d.companyName,
    location: d.location,
    venture: d.venture,
    channel: d.channel,
    lead_score: d.leadScore,
    qualification_reason: d.qualificationReason,
    source_label: d.sourceLabel,
    source_url: d.sourceUrl,
    trigger_note: d.trigger,
    weak_point: d.weakPoint,
    subject: d.subject,
    body: d.body,
    proof_claim: d.proofClaim,
    proof_asset_id: d.proofAssetId || null,
    proof_verified: d.proofVerified,
    permission_recorded: d.permissionRecorded,
    status: d.status,
    sequence_step: d.sequenceStep,
    reviewer_id: d.reviewerId || null,
    review_date: d.reviewDate || null,
    review_note: d.reviewNote || null,
    sent_date: d.sentDate || null,
    sent_by: d.sentBy || null,
    reply_status: d.replyStatus,
    reply_summary: d.replySummary || null,
    created_by: d.createdBy,
    created_at: d.createdAt,
    updated_at: d.updatedAt,
  }),
  fromDb: (r: Record<string, unknown>): OutreachDraft => ({
    id: str(r.id),
    campaignId: str(r.campaign_id),
    campaignName: str(r.campaign_name),
    batchLabel: str(r.batch_label),
    contactId: str(r.contact_id),
    contactName: str(r.contact_name),
    roleTitle: str(r.role_title),
    companyName: str(r.company_name),
    location: str(r.location),
    venture: r.venture as OutreachDraft['venture'],
    channel: r.channel as OutreachDraft['channel'],
    leadScore: num(r.lead_score, 50),
    qualificationReason: str(r.qualification_reason),
    sourceLabel: str(r.source_label),
    sourceUrl: str(r.source_url),
    trigger: str(r.trigger_note),
    weakPoint: str(r.weak_point),
    subject: str(r.subject),
    body: str(r.body),
    proofClaim: str(r.proof_claim),
    proofAssetId: optStr(r.proof_asset_id),
    proofVerified: Boolean(r.proof_verified),
    permissionRecorded: Boolean(r.permission_recorded),
    status: r.status as OutreachDraft['status'],
    sequenceStep: num(r.sequence_step, 1),
    reviewerId: optStr(r.reviewer_id),
    reviewDate: optStr(r.review_date),
    reviewNote: optStr(r.review_note),
    sentDate: optStr(r.sent_date),
    sentBy: optStr(r.sent_by),
    replyStatus: (str(r.reply_status) || 'none') as OutreachDraft['replyStatus'],
    replySummary: optStr(r.reply_summary),
    createdBy: str(r.created_by),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
  }),
};

const mapTask = {
  toDb: (t: Task) => ({
    id: t.id,
    title: t.title,
    outcome: t.outcome,
    venture: t.venture,
    category: t.category,
    owner_id: t.ownerId,
    collaborator_ids: t.collaboratorIds,
    priority: t.priority,
    status: t.status,
    due_date: t.dueDate,
    linked_type: t.linkedType || null,
    linked_id: t.linkedId || null,
    linked_label: t.linkedLabel || null,
    dependency: t.dependency || null,
    blocker_reason: t.blockerReason || null,
    unblocker_id: t.unblockerId || null,
    last_update: t.lastUpdate,
    last_updated_at: t.lastUpdatedAt,
    next_update_due: t.nextUpdateDue || null,
    proof_of_completion: t.proofOfCompletion || null,
    admin_override_reason: t.adminOverrideReason || null,
    created_by: t.createdBy,
    assigned_by: t.assignedBy,
    created_at: t.createdAt,
    updated_at: t.updatedAt,
    deleted_at: t.deletedAt || null,
  }),
  fromDb: (r: Record<string, unknown>): Task => ({
    id: str(r.id),
    title: str(r.title),
    outcome: str(r.outcome),
    venture: r.venture as Task['venture'],
    category: (str(r.category) || 'general') as Task['category'],
    ownerId: str(r.owner_id),
    collaboratorIds: arr(r.collaborator_ids),
    priority: r.priority as Task['priority'],
    status: r.status as Task['status'],
    dueDate: str(r.due_date),
    linkedType: optStr(r.linked_type) as Task['linkedType'],
    linkedId: optStr(r.linked_id),
    linkedLabel: optStr(r.linked_label),
    dependency: optStr(r.dependency),
    blockerReason: optStr(r.blocker_reason),
    unblockerId: optStr(r.unblocker_id),
    lastUpdate: str(r.last_update),
    lastUpdatedAt: str(r.last_updated_at),
    nextUpdateDue: optStr(r.next_update_due),
    proofOfCompletion: optStr(r.proof_of_completion),
    adminOverrideReason: optStr(r.admin_override_reason),
    createdBy: str(r.created_by),
    assignedBy: str(r.assigned_by),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
    deletedAt: optStr(r.deleted_at),
  }),
};

const mapTaskUpdate = {
  toDb: (u: TaskUpdate) => ({
    id: u.id,
    task_id: u.taskId,
    author_id: u.authorId,
    author_name: u.authorName,
    note: u.note,
    from_status: u.fromStatus || null,
    to_status: u.toStatus || null,
    proof_link: u.proofLink || null,
    created_at: u.createdAt,
  }),
  fromDb: (r: Record<string, unknown>): TaskUpdate => ({
    id: str(r.id),
    taskId: str(r.task_id),
    authorId: str(r.author_id),
    authorName: str(r.author_name),
    note: str(r.note),
    fromStatus: optStr(r.from_status) as TaskUpdate['fromStatus'],
    toStatus: optStr(r.to_status) as TaskUpdate['toStatus'],
    proofLink: optStr(r.proof_link),
    createdAt: str(r.created_at),
  }),
};

const mapActivity = {
  toDb: (a: Activity) => ({
    id: a.id,
    venture: a.venture,
    contact_id: a.contactId,
    company_id: a.companyId || null,
    deal_id: a.dealId || null,
    channel: a.channel,
    type: a.type,
    actor_id: a.actorId,
    actor_name: a.actorName,
    what_pitched: a.whatPitched || null,
    summary: a.summary,
    reply: a.reply || null,
    interest_level: a.interestLevel || null,
    next_action: a.nextAction || null,
    next_follow_up_date: a.nextFollowUpDate || null,
    occurred_at: a.occurredAt,
    created_at: a.createdAt,
  }),
  fromDb: (r: Record<string, unknown>): Activity => ({
    id: str(r.id),
    venture: r.venture as Activity['venture'],
    contactId: str(r.contact_id),
    companyId: optStr(r.company_id),
    dealId: optStr(r.deal_id),
    channel: r.channel as Activity['channel'],
    type: r.type as Activity['type'],
    actorId: str(r.actor_id),
    actorName: str(r.actor_name),
    whatPitched: optStr(r.what_pitched),
    summary: str(r.summary),
    reply: optStr(r.reply),
    interestLevel: optStr(r.interest_level) as Activity['interestLevel'],
    nextAction: optStr(r.next_action),
    nextFollowUpDate: optStr(r.next_follow_up_date),
    occurredAt: str(r.occurred_at),
    createdAt: str(r.created_at),
  }),
};

const mapMeeting = {
  toDb: (m: Meeting) => ({
    id: m.id,
    title: m.title,
    venture: m.venture,
    meeting_type: m.meetingType,
    contact_id: m.contactId || null,
    contact_name: m.contactName,
    company_name: m.companyName,
    owner_id: m.ownerId,
    participant_ids: m.participantIds,
    start_time: m.startTime,
    duration_minutes: m.durationMinutes,
    timezone: m.timezone,
    meeting_link: m.meetingLink,
    location: m.location,
    purpose: m.purpose,
    prep_notes: m.prepNotes,
    outcome: m.outcome || null,
    decisions: m.decisions || null,
    next_action: m.nextAction || null,
    follow_up_date: m.followUpDate || null,
    recording_link: m.recordingLink || null,
    status: m.status,
    created_by: m.createdBy,
    created_at: m.createdAt,
    updated_at: m.updatedAt,
  }),
  fromDb: (r: Record<string, unknown>): Meeting => ({
    id: str(r.id),
    title: str(r.title),
    venture: r.venture as Meeting['venture'],
    meetingType: r.meeting_type as Meeting['meetingType'],
    contactId: optStr(r.contact_id),
    contactName: str(r.contact_name),
    companyName: str(r.company_name),
    ownerId: str(r.owner_id),
    participantIds: arr(r.participant_ids),
    startTime: str(r.start_time),
    durationMinutes: num(r.duration_minutes, 30),
    timezone: str(r.timezone) || 'Asia/Kolkata',
    meetingLink: str(r.meeting_link),
    location: str(r.location),
    purpose: str(r.purpose),
    prepNotes: str(r.prep_notes),
    outcome: optStr(r.outcome),
    decisions: optStr(r.decisions),
    nextAction: optStr(r.next_action),
    followUpDate: optStr(r.follow_up_date),
    recordingLink: optStr(r.recording_link),
    status: r.status as Meeting['status'],
    createdBy: str(r.created_by),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
  }),
};

const mapContent = {
  toDb: (c: ContentItem) => ({
    id: c.id,
    title: c.title,
    venture: c.venture,
    platform: c.platform,
    pillar: c.pillar,
    hook: c.hook,
    script: c.script,
    owner_id: c.ownerId,
    editor_id: c.editorId,
    shoot_date: c.shootDate || null,
    edit_deadline: c.editDeadline,
    approval_status: c.approvalStatus,
    status: c.status,
    scheduled_publish_date: c.scheduledPublishDate,
    published_link: c.publishedLink || null,
    raw_footage_link: c.rawFootageLink || null,
    reference_video_link: c.referenceVideoLink || null,
    caption: c.caption || null,
    pinned_comment: c.pinnedComment || null,
    cta_keyword: c.ctaKeyword || null,
    cta_resource: c.ctaResource || null,
    revision_notes: c.revisionNotes || null,
    metrics: c.metrics,
    created_by: c.createdBy,
    created_at: c.createdAt,
    updated_at: c.updatedAt,
  }),
  fromDb: (r: Record<string, unknown>): ContentItem => ({
    id: str(r.id),
    title: str(r.title),
    venture: r.venture as ContentItem['venture'],
    platform: r.platform as ContentItem['platform'],
    pillar: str(r.pillar),
    hook: str(r.hook),
    script: str(r.script),
    ownerId: str(r.owner_id),
    editorId: str(r.editor_id),
    shootDate: optStr(r.shoot_date),
    editDeadline: str(r.edit_deadline),
    approvalStatus: r.approval_status as ContentItem['approvalStatus'],
    status: r.status as ContentItem['status'],
    scheduledPublishDate: str(r.scheduled_publish_date),
    publishedLink: optStr(r.published_link),
    rawFootageLink: optStr(r.raw_footage_link),
    referenceVideoLink: optStr(r.reference_video_link),
    caption: optStr(r.caption),
    pinnedComment: optStr(r.pinned_comment),
    ctaKeyword: optStr(r.cta_keyword),
    ctaResource: optStr(r.cta_resource),
    revisionNotes: optStr(r.revision_notes),
    metrics: (r.metrics as ContentItem['metrics']) || {
      views: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      profileVisits: 0,
      dms: 0,
      callsAttributed: 0,
    },
    createdBy: str(r.created_by),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
  }),
};

const mapEpisode = {
  toDb: (e: Episode) => ({
    id: e.id,
    title: e.title,
    venture: e.venture,
    guest_contact_id: e.guestContactId || null,
    guest_name: e.guestName,
    company_name: e.companyName,
    recording_date: e.recordingDate,
    venue: e.venue,
    raw_footage_link: e.rawFootageLink,
    edit_status: e.editStatus,
    clips_count: e.clipsCount,
    collab_status: e.collabStatus,
    publish_date: e.publishDate,
    youtube_link: e.youtubeLink,
    spotify_link: e.spotifyLink,
    testimonial_captured: e.testimonialCaptured,
    notes: e.notes,
    status: e.status,
    created_at: e.createdAt,
    updated_at: e.updatedAt,
  }),
  fromDb: (r: Record<string, unknown>): Episode => ({
    id: str(r.id),
    title: str(r.title),
    venture: r.venture as Episode['venture'],
    guestContactId: optStr(r.guest_contact_id),
    guestName: str(r.guest_name),
    companyName: str(r.company_name),
    recordingDate: str(r.recording_date),
    venue: str(r.venue),
    rawFootageLink: str(r.raw_footage_link),
    editStatus: r.edit_status as Episode['editStatus'],
    clipsCount: num(r.clips_count, 0),
    collabStatus: r.collab_status as Episode['collabStatus'],
    publishDate: str(r.publish_date),
    youtubeLink: str(r.youtube_link),
    spotifyLink: str(r.spotify_link),
    testimonialCaptured: Boolean(r.testimonial_captured),
    notes: str(r.notes),
    status: r.status as Episode['status'],
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
  }),
};

const mapProject = {
  toDb: (p: ClientProject) => ({
    id: p.id,
    name: p.name,
    client_name: p.clientName,
    company_name: p.companyName,
    contact_id: p.contactId || null,
    deal_id: p.dealId || null,
    venture: p.venture,
    offer_sold: p.offerSold,
    start_date: p.startDate,
    target_completion_date: p.targetCompletionDate,
    owner_id: p.ownerId,
    milestones: p.milestones,
    deliverables: p.deliverables,
    assets_received: p.assetsReceived,
    blockers: p.blockers,
    review_status: p.reviewStatus,
    launch_link: p.launchLink,
    case_study_status: p.caseStudyStatus,
    testimonial_status: p.testimonialStatus,
    retainer_status: p.retainerStatus,
    progress: p.progress,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  }),
  fromDb: (r: Record<string, unknown>): ClientProject => ({
    id: str(r.id),
    name: str(r.name),
    clientName: str(r.client_name),
    companyName: str(r.company_name),
    contactId: optStr(r.contact_id),
    dealId: optStr(r.deal_id),
    venture: r.venture as ClientProject['venture'],
    offerSold: str(r.offer_sold),
    startDate: str(r.start_date),
    targetCompletionDate: str(r.target_completion_date),
    ownerId: str(r.owner_id),
    milestones: arr(r.milestones),
    deliverables: arr(r.deliverables),
    assetsReceived: str(r.assets_received),
    blockers: str(r.blockers),
    reviewStatus: r.review_status as ClientProject['reviewStatus'],
    launchLink: str(r.launch_link),
    caseStudyStatus: r.case_study_status as ClientProject['caseStudyStatus'],
    testimonialStatus: r.testimonial_status as ClientProject['testimonialStatus'],
    retainerStatus: r.retainer_status as ClientProject['retainerStatus'],
    progress: num(r.progress, 0),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
  }),
};

const mapInvoice = {
  toDb: (i: Invoice) => ({
    id: i.id,
    invoice_number: i.invoiceNumber,
    client_name: i.clientName,
    company_name: i.companyName,
    venture: i.venture,
    deal_id: i.dealId || null,
    project_id: i.projectId || null,
    owner_id: i.ownerId,
    amount: i.amount,
    currency: i.currency,
    issue_date: i.issueDate,
    due_date: i.dueDate,
    status: i.status,
    payment_method: i.paymentMethod || null,
    received_date: i.receivedDate || null,
    notes: i.notes,
    created_at: i.createdAt,
    updated_at: i.updatedAt,
  }),
  fromDb: (r: Record<string, unknown>): Invoice => ({
    id: str(r.id),
    invoiceNumber: str(r.invoice_number),
    clientName: str(r.client_name),
    companyName: str(r.company_name),
    venture: r.venture as Invoice['venture'],
    dealId: optStr(r.deal_id),
    projectId: optStr(r.project_id),
    ownerId: str(r.owner_id),
    amount: num(r.amount, 0),
    currency: str(r.currency) || 'USD',
    issueDate: str(r.issue_date),
    dueDate: str(r.due_date),
    status: r.status as Invoice['status'],
    paymentMethod: optStr(r.payment_method),
    receivedDate: optStr(r.received_date),
    notes: str(r.notes),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
  }),
};

const mapProof = {
  toDb: (p: ProofAsset) => ({
    id: p.id,
    client_name: p.clientName,
    company_name: p.companyName,
    venture: p.venture,
    result: p.result,
    metric_number: p.metricNumber,
    timeframe: p.timeframe,
    verified: p.verified,
    permission_status: p.permissionStatus,
    public_use_allowed: p.publicUseAllowed,
    testimonial_link: p.testimonialLink,
    video_link: p.videoLink,
    allowed_channels: p.allowedChannels,
    notes: p.notes,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  }),
  fromDb: (r: Record<string, unknown>): ProofAsset => ({
    id: str(r.id),
    clientName: str(r.client_name),
    companyName: str(r.company_name),
    venture: r.venture as ProofAsset['venture'],
    result: str(r.result),
    metricNumber: str(r.metric_number),
    timeframe: str(r.timeframe),
    verified: Boolean(r.verified),
    permissionStatus: r.permission_status as ProofAsset['permissionStatus'],
    publicUseAllowed: Boolean(r.public_use_allowed),
    testimonialLink: str(r.testimonial_link),
    videoLink: str(r.video_link),
    allowedChannels: arr(r.allowed_channels),
    notes: str(r.notes),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
  }),
};

const mapSuppression = {
  toDb: (s: SuppressionEntry) => ({
    id: s.id,
    contact_id: s.contactId || null,
    identifier: s.identifier,
    reason: s.reason,
    source: s.source,
    added_by: s.addedBy,
    created_at: s.createdAt,
  }),
  fromDb: (r: Record<string, unknown>): SuppressionEntry => ({
    id: str(r.id),
    contactId: optStr(r.contact_id),
    identifier: str(r.identifier),
    reason: str(r.reason),
    source: str(r.source),
    addedBy: str(r.added_by),
    createdAt: str(r.created_at),
  }),
};

const mapRule = {
  toDb: (w: WhatsAppRule) => ({
    id: w.id,
    key: w.key,
    label: w.label,
    description: w.description,
    enabled: w.enabled,
    template_name: w.templateName,
    schedule_label: w.scheduleLabel,
  }),
  fromDb: (r: Record<string, unknown>): WhatsAppRule => ({
    id: str(r.id),
    key: r.key as WhatsAppRule['key'],
    label: str(r.label),
    description: str(r.description),
    enabled: Boolean(r.enabled),
    templateName: str(r.template_name),
    scheduleLabel: str(r.schedule_label),
  }),
};

const mapNotification = {
  toDb: (n: NotificationDelivery) => ({
    id: n.id,
    dedupe_key: n.dedupeKey,
    rule_key: n.ruleKey,
    rule_label: n.ruleLabel,
    recipient_user_id: n.recipientUserId,
    recipient_name: n.recipientName,
    recipient_phone: n.recipientPhone,
    channel: n.channel,
    provider: n.provider,
    message: n.message,
    crm_link: n.crmLink,
    status: n.status,
    attempts: n.attempts,
    error: n.error || null,
    created_at: n.createdAt,
  }),
  fromDb: (r: Record<string, unknown>): NotificationDelivery => ({
    id: str(r.id),
    dedupeKey: str(r.dedupe_key),
    ruleKey: str(r.rule_key),
    ruleLabel: str(r.rule_label),
    recipientUserId: str(r.recipient_user_id),
    recipientName: str(r.recipient_name),
    recipientPhone: str(r.recipient_phone),
    channel: r.channel as NotificationDelivery['channel'],
    provider: r.provider as NotificationDelivery['provider'],
    message: str(r.message),
    crmLink: str(r.crm_link),
    status: r.status as NotificationDelivery['status'],
    attempts: num(r.attempts, 1),
    error: optStr(r.error),
    createdAt: str(r.created_at),
  }),
};

const mapAutomationLog = {
  toDb: (a: AutomationLog) => ({
    id: a.id,
    rule: a.rule,
    trigger_entity: a.triggerEntity,
    detail: a.detail,
    dedupe_key: a.dedupeKey || null,
    actor_name: a.actorName,
    created_at: a.createdAt,
  }),
  fromDb: (r: Record<string, unknown>): AutomationLog => ({
    id: str(r.id),
    rule: str(r.rule),
    triggerEntity: str(r.trigger_entity),
    detail: str(r.detail),
    dedupeKey: optStr(r.dedupe_key),
    actorName: str(r.actor_name),
    createdAt: str(r.created_at),
  }),
};

const mapAuditLog = {
  toDb: (a: AuditLogEntry) => ({
    id: a.id,
    actor_id: a.actorId,
    actor_name: a.actorName,
    action: a.action,
    entity_type: a.entityType,
    entity_id: a.entityId,
    summary: a.summary,
    before_state: a.before || null,
    after_state: a.after || null,
    created_at: a.createdAt,
  }),
  fromDb: (r: Record<string, unknown>): AuditLogEntry => ({
    id: str(r.id),
    actorId: str(r.actor_id),
    actorName: str(r.actor_name),
    action: str(r.action),
    entityType: str(r.entity_type),
    entityId: str(r.entity_id),
    summary: str(r.summary),
    before: optStr(r.before_state),
    after: optStr(r.after_state),
    createdAt: str(r.created_at),
  }),
};

const mapImportJob = {
  toDb: (j: ImportJob) => ({
    id: j.id,
    kind: j.kind,
    file_name: j.fileName,
    total_rows: j.totalRows,
    imported_count: j.importedCount,
    skipped_count: j.skippedCount,
    duplicate_count: j.duplicateCount,
    warnings: j.warnings,
    imported_by: j.importedBy,
    created_at: j.createdAt,
  }),
  fromDb: (r: Record<string, unknown>): ImportJob => ({
    id: str(r.id),
    kind: r.kind as ImportJob['kind'],
    fileName: str(r.file_name),
    totalRows: num(r.total_rows, 0),
    importedCount: num(r.imported_count, 0),
    skippedCount: num(r.skipped_count, 0),
    duplicateCount: num(r.duplicate_count, 0),
    warnings: arr(r.warnings),
    importedBy: str(r.imported_by),
    createdAt: str(r.created_at),
  }),
};

async function upsertTable(client: SupabaseClient, table: string, rows: Array<Record<string, unknown>>): Promise<void> {
  if (rows.length === 0) return;
  const { error } = await client.from(table).upsert(rows, { onConflict: 'id' });
  if (error) {
    throw new Error(`Supabase upsert failed on "${table}": ${error.message}`);
  }
}

async function selectTable(client: SupabaseClient, table: string, orderBy?: string): Promise<Array<Record<string, unknown>>> {
  let query = client.from(table).select('*');
  if (orderBy) query = query.order(orderBy, { ascending: false });
  const { data, error } = await query;
  if (error) {
    throw new Error(`Supabase select failed on "${table}": ${error.message}`);
  }
  return (data || []) as Array<Record<string, unknown>>;
}

export async function seedSupabaseDatabase(client?: SupabaseClient): Promise<DatabaseState> {
  const sb = client || createSupabaseAdminClient();
  const seed = createSeedState();

  await upsertTable(sb, 'workspace_settings', [mapSettings.toDb(seed.settings)]);
  await upsertTable(sb, 'users', seed.users.map(mapUser.toDb));
  await upsertTable(sb, 'companies', seed.companies.map(mapCompany.toDb));
  await upsertTable(sb, 'contacts', seed.contacts.map(mapContact.toDb));
  await upsertTable(sb, 'opportunities', seed.opportunities.map(mapOpportunity.toDb));
  await upsertTable(sb, 'outreach_campaigns', seed.campaigns.map(mapCampaign.toDb));
  await upsertTable(sb, 'outreach_drafts', seed.outreachDrafts.map(mapDraft.toDb));
  await upsertTable(sb, 'tasks', seed.tasks.map(mapTask.toDb));
  await upsertTable(sb, 'task_updates', seed.taskUpdates.map(mapTaskUpdate.toDb));
  await upsertTable(sb, 'activities', seed.activities.map(mapActivity.toDb));
  await upsertTable(sb, 'meetings', seed.meetings.map(mapMeeting.toDb));
  await upsertTable(sb, 'content_items', seed.contentItems.map(mapContent.toDb));
  await upsertTable(sb, 'episodes', seed.episodes.map(mapEpisode.toDb));
  await upsertTable(sb, 'projects', seed.projects.map(mapProject.toDb));
  await upsertTable(sb, 'invoices', seed.invoices.map(mapInvoice.toDb));
  await upsertTable(sb, 'proof_assets', seed.proofAssets.map(mapProof.toDb));
  await upsertTable(sb, 'suppressions', seed.suppressions.map(mapSuppression.toDb));
  await upsertTable(sb, 'whatsapp_rules', seed.whatsappRules.map(mapRule.toDb));
  await upsertTable(sb, 'notification_deliveries', seed.notificationDeliveries.map(mapNotification.toDb));
  await upsertTable(sb, 'automation_logs', seed.automationLogs.map(mapAutomationLog.toDb));
  await upsertTable(sb, 'audit_logs', seed.auditLogs.map(mapAuditLog.toDb));
  await upsertTable(sb, 'import_jobs', seed.importJobs.map(mapImportJob.toDb));

  return seed;
}

export async function loadDatabaseFromSupabase(): Promise<DatabaseState> {
  const sb = createSupabaseAdminClient();
  const [settingsRows, userRows] = await Promise.all([
    selectTable(sb, 'workspace_settings'),
    selectTable(sb, 'users'),
  ]);

  // Auto-seed on very first run if schema exists and database is empty
  if (settingsRows.length === 0 && userRows.length === 0) {
    return seedSupabaseDatabase(sb);
  }

  const [
    companyRows,
    contactRows,
    oppRows,
    campaignRows,
    draftRows,
    taskRows,
    taskUpdateRows,
    activityRows,
    meetingRows,
    contentRows,
    episodeRows,
    projectRows,
    invoiceRows,
    proofRows,
    suppressionRows,
    ruleRows,
    deliveryRows,
    automationRows,
    auditRows,
    importRows,
  ] = await Promise.all([
    selectTable(sb, 'companies', 'created_at'),
    selectTable(sb, 'contacts', 'created_at'),
    selectTable(sb, 'opportunities', 'created_at'),
    selectTable(sb, 'outreach_campaigns', 'created_at'),
    selectTable(sb, 'outreach_drafts', 'created_at'),
    selectTable(sb, 'tasks', 'created_at'),
    selectTable(sb, 'task_updates', 'created_at'),
    selectTable(sb, 'activities', 'occurred_at'),
    selectTable(sb, 'meetings', 'start_time'),
    selectTable(sb, 'content_items', 'created_at'),
    selectTable(sb, 'episodes', 'created_at'),
    selectTable(sb, 'projects', 'created_at'),
    selectTable(sb, 'invoices', 'created_at'),
    selectTable(sb, 'proof_assets', 'created_at'),
    selectTable(sb, 'suppressions', 'created_at'),
    selectTable(sb, 'whatsapp_rules'),
    selectTable(sb, 'notification_deliveries', 'created_at'),
    selectTable(sb, 'automation_logs', 'created_at'),
    selectTable(sb, 'audit_logs', 'created_at'),
    selectTable(sb, 'import_jobs', 'created_at'),
  ]);

  return {
    version: 1,
    settings: settingsRows[0] ? mapSettings.fromDb(settingsRows[0]) : createSeedState().settings,
    users: userRows.map(mapUser.fromDb),
    companies: companyRows.map(mapCompany.fromDb),
    contacts: contactRows.map(mapContact.fromDb),
    opportunities: oppRows.map(mapOpportunity.fromDb),
    campaigns: campaignRows.map(mapCampaign.fromDb),
    outreachDrafts: draftRows.map(mapDraft.fromDb),
    tasks: taskRows.map(mapTask.fromDb),
    taskUpdates: taskUpdateRows.map(mapTaskUpdate.fromDb),
    activities: activityRows.map(mapActivity.fromDb),
    meetings: meetingRows.map(mapMeeting.fromDb),
    contentItems: contentRows.map(mapContent.fromDb),
    episodes: episodeRows.map(mapEpisode.fromDb),
    projects: projectRows.map(mapProject.fromDb),
    invoices: invoiceRows.map(mapInvoice.fromDb),
    proofAssets: proofRows.map(mapProof.fromDb),
    suppressions: suppressionRows.map(mapSuppression.fromDb),
    whatsappRules: ruleRows.map(mapRule.fromDb),
    notificationDeliveries: deliveryRows.map(mapNotification.fromDb),
    automationLogs: automationRows.map(mapAutomationLog.fromDb),
    auditLogs: auditRows.map(mapAuditLog.fromDb),
    importJobs: importRows.map(mapImportJob.fromDb),
  };
}

/**
 * Diffs mutated state against previous snapshot and upserts only changed rows in Supabase.
 * Fast, safe, and keeps all 22 normalized Postgres tables in sync.
 */
export async function syncDiffToSupabase(prev: DatabaseState, next: DatabaseState): Promise<void> {
  const sb = createSupabaseAdminClient();
  const tasks: Array<Promise<void>> = [];

  if (JSON.stringify(prev.settings) !== JSON.stringify(next.settings)) {
    tasks.push(upsertTable(sb, 'workspace_settings', [mapSettings.toDb(next.settings)]));
  }

  const syncCollection = <T extends { id: string }>(
    table: string,
    prevArr: T[],
    nextArr: T[],
    toDb: (item: T) => Record<string, unknown>
  ) => {
    const prevMap = new Map(prevArr.map((item) => [item.id, JSON.stringify(item)]));
    const changed = nextArr.filter((item) => prevMap.get(item.id) !== JSON.stringify(item));
    if (changed.length > 0) {
      tasks.push(upsertTable(sb, table, changed.map(toDb)));
    }
  };

  syncCollection('users', prev.users, next.users, mapUser.toDb);
  syncCollection('companies', prev.companies, next.companies, mapCompany.toDb);
  syncCollection('contacts', prev.contacts, next.contacts, mapContact.toDb);
  syncCollection('opportunities', prev.opportunities, next.opportunities, mapOpportunity.toDb);
  syncCollection('outreach_campaigns', prev.campaigns, next.campaigns, mapCampaign.toDb);
  syncCollection('outreach_drafts', prev.outreachDrafts, next.outreachDrafts, mapDraft.toDb);
  syncCollection('tasks', prev.tasks, next.tasks, mapTask.toDb);
  syncCollection('task_updates', prev.taskUpdates, next.taskUpdates, mapTaskUpdate.toDb);
  syncCollection('activities', prev.activities, next.activities, mapActivity.toDb);
  syncCollection('meetings', prev.meetings, next.meetings, mapMeeting.toDb);
  syncCollection('content_items', prev.contentItems, next.contentItems, mapContent.toDb);
  syncCollection('episodes', prev.episodes, next.episodes, mapEpisode.toDb);
  syncCollection('projects', prev.projects, next.projects, mapProject.toDb);
  syncCollection('invoices', prev.invoices, next.invoices, mapInvoice.toDb);
  syncCollection('proof_assets', prev.proofAssets, next.proofAssets, mapProof.toDb);
  syncCollection('suppressions', prev.suppressions, next.suppressions, mapSuppression.toDb);
  syncCollection('whatsapp_rules', prev.whatsappRules, next.whatsappRules, mapRule.toDb);
  syncCollection('notification_deliveries', prev.notificationDeliveries, next.notificationDeliveries, mapNotification.toDb);
  syncCollection('automation_logs', prev.automationLogs, next.automationLogs, mapAutomationLog.toDb);
  syncCollection('audit_logs', prev.auditLogs, next.auditLogs, mapAuditLog.toDb);
  syncCollection('import_jobs', prev.importJobs, next.importJobs, mapImportJob.toDb);

  await Promise.all(tasks);
}
