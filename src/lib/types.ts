export type RoleKey = 'admin' | 'cto' | 'bd' | 'founders_office' | 'editor' | 'viewer';

export type VentureKey = 'tmpsolves' | 'mpshow' | 'tanktotable' | 'captable';

export type Permission =
  | 'view_money'
  | 'view_all_deals'
  | 'view_contacts'
  | 'view_team_performance'
  | 'approve_outreach'
  | 'manage_users'
  | 'manage_settings'
  | 'admin_override'
  | 'export_data';

export interface RoleDefinition {
  key: RoleKey;
  label: string;
  description: string;
  defaultPermissions: Permission[];
}

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string; // scrypt: salt:hash
  name: string;
  initials: string;
  title: string;
  role: RoleKey;
  active: boolean;
  permissions: Permission[];
  whatsappNumber: string;
  whatsappOptIn: boolean;
  whatsappOptInDate?: string;
  remindersPaused: boolean;
  timezone: string;
  createdAt: string;
  updatedAt: string;
  inviteToken?: string;
  inviteAccepted?: boolean;
}

export type PublicUser = Omit<UserRecord, 'passwordHash' | 'inviteToken'>;

export interface Venture {
  id: VentureKey;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  accentHex: string;
}

export type ContactType =
  | 'prospect'
  | 'client'
  | 'podcast_guest'
  | 'partner'
  | 'creator'
  | 'investor'
  | 'vendor'
  | 'team'
  | 'other';

export interface Contact {
  id: string;
  fullName: string;
  roleTitle: string;
  companyId?: string;
  companyName: string;
  country: string;
  city: string;
  email: string;
  emailVerificationStatus: 'verified' | 'unverified' | 'risky' | 'unknown';
  phone: string;
  whatsapp: string;
  linkedinUrl: string;
  xUrl: string;
  instagramUrl: string;
  website: string;
  contactType: ContactType;
  ventures: VentureKey[];
  source: string;
  sourceUrl: string;
  leadScore: number;
  qualificationStatus: 'unqualified' | 'qualified' | 'priority' | 'disqualified';
  trigger: string;
  weakPoint: string;
  lastContactedDate?: string;
  nextFollowUpDate?: string;
  ownerId: string;
  tags: string[];
  doNotContact: boolean;
  dncReason?: string;
  notes: string;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface Company {
  id: string;
  name: string;
  website: string;
  country: string;
  city: string;
  industry: string;
  niche: string;
  founderName: string;
  teamSize: string;
  revenueSignal: string;
  fundingSignal: string;
  marketingWeakness: string;
  source: string;
  sourceUrl: string;
  qualificationScore: number;
  ownerId: string;
  ventures: VentureKey[];
  notes: string;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface Opportunity {
  id: string;
  title: string;
  contactId: string;
  contactName: string;
  companyId?: string;
  companyName: string;
  venture: VentureKey;
  ownerId: string;
  stage: string;
  estimatedValue: number;
  currency: string;
  probability: number;
  expectedCloseDate: string;
  source: string;
  offer: string;
  nextAction: string;
  nextActionDate: string;
  lastActivityDate: string;
  lossReason?: string;
  notes: string;
  // MP Show specific
  featureFee?: number;
  paymentStatus?: 'pending' | 'partial' | 'paid' | 'waived';
  recordingDate?: string;
  studio?: string;
  collabCommitments?: string;
  publishDate?: string;
  episodeLink?: string;
  testimonialStatus?: 'not_requested' | 'requested' | 'received';
  // Tank To Table specific
  sharkTankSeason?: string;
  sharkTankEpisode?: string;
  airDate?: string;
  targetPublishDate?: string;
  introSource?: string;
  collabStatus?: 'pending' | 'confirmed' | 'posted';
  sponsorRelevance?: string;
  // Cap Table specific
  eventName?: string;
  attended?: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export type OutreachChannel = 'email' | 'linkedin' | 'x' | 'instagram' | 'whatsapp';
export type DraftStatus =
  | 'pending'
  | 'approved'
  | 'edited_approved'
  | 'rejected'
  | 'parked'
  | 'sent';

export interface OutreachCampaign {
  id: string;
  name: string;
  venture: VentureKey;
  channel: OutreachChannel;
  description: string;
  createdBy: string;
  createdAt: string;
}

export interface OutreachDraft {
  id: string;
  campaignId: string;
  campaignName: string;
  batchLabel: string;
  contactId: string;
  contactName: string;
  roleTitle: string;
  companyName: string;
  location: string;
  venture: VentureKey;
  channel: OutreachChannel;
  leadScore: number;
  qualificationReason: string;
  sourceLabel: string;
  sourceUrl: string;
  trigger: string;
  weakPoint: string;
  subject: string;
  body: string;
  proofClaim: string;
  proofAssetId?: string;
  proofVerified: boolean;
  permissionRecorded: boolean;
  status: DraftStatus;
  sequenceStep: number;
  reviewerId?: string;
  reviewDate?: string;
  reviewNote?: string;
  sentDate?: string;
  sentBy?: string;
  replyStatus: 'none' | 'replied' | 'positive' | 'objection' | 'opted_out';
  replySummary?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskPriority = 'urgent' | 'high' | 'normal' | 'low';
export type TaskStatus =
  | 'not_started'
  | 'in_progress'
  | 'waiting'
  | 'blocked'
  | 'review'
  | 'done';

export type TaskCategory =
  | 'general'
  | 'meeting_prep'
  | 'follow_up'
  | 'approval'
  | 'bd_followup'
  | 'content'
  | 'delivery'
  | 'deployment'
  | 'bug'
  | 'metrics'
  | 'testimonial';

export interface TaskUpdate {
  id: string;
  taskId: string;
  authorId: string;
  authorName: string;
  note: string;
  fromStatus?: TaskStatus;
  toStatus?: TaskStatus;
  proofLink?: string;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  outcome: string;
  venture: VentureKey;
  category: TaskCategory;
  ownerId: string;
  collaboratorIds: string[];
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string; // ISO string
  linkedType?: 'contact' | 'company' | 'deal' | 'content' | 'episode' | 'project' | 'meeting' | 'invoice';
  linkedId?: string;
  linkedLabel?: string;
  dependency?: string;
  blockerReason?: string;
  unblockerId?: string;
  lastUpdate: string;
  lastUpdatedAt: string;
  nextUpdateDue?: string;
  proofOfCompletion?: string;
  adminOverrideReason?: string;
  createdBy: string;
  assignedBy: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface Activity {
  id: string;
  venture: VentureKey;
  contactId: string;
  companyId?: string;
  dealId?: string;
  channel: OutreachChannel | 'call' | 'meeting' | 'system' | 'proposal' | 'payment';
  type:
    | 'research'
    | 'draft'
    | 'approval'
    | 'message'
    | 'reply'
    | 'call'
    | 'meeting'
    | 'proposal'
    | 'payment'
    | 'content'
    | 'task'
    | 'note';
  actorId: string;
  actorName: string;
  whatPitched?: string;
  summary: string;
  reply?: string;
  interestLevel?: 'cold' | 'warm' | 'hot' | 'not_interested';
  nextAction?: string;
  nextFollowUpDate?: string;
  occurredAt: string;
  createdAt: string;
}

export interface Meeting {
  id: string;
  title: string;
  venture: VentureKey;
  meetingType: 'sales_call' | 'discovery' | 'closing' | 'guest_prep' | 'client_review' | 'internal' | 'event';
  contactId?: string;
  contactName: string;
  companyName: string;
  ownerId: string;
  participantIds: string[];
  startTime: string; // ISO
  durationMinutes: number;
  timezone: string;
  meetingLink: string;
  location: string;
  purpose: string;
  prepNotes: string;
  outcome?: string;
  decisions?: string;
  nextAction?: string;
  followUpDate?: string;
  recordingLink?: string;
  status: 'scheduled' | 'done' | 'cancelled' | 'no_show';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContentItem {
  id: string;
  title: string;
  venture: VentureKey;
  platform: 'YouTube' | 'Instagram Reels' | 'LinkedIn' | 'X' | 'Spotify' | 'Multi-platform';
  pillar: string;
  hook: string;
  script: string;
  ownerId: string;
  editorId: string;
  shootDate?: string;
  editDeadline: string;
  approvalStatus: 'draft' | 'in_review' | 'approved' | 'revision_requested';
  status: 'planned' | 'recording' | 'recorded' | 'editing' | 'review' | 'scheduled' | 'published';
  scheduledPublishDate: string;
  publishedLink?: string;
  rawFootageLink?: string;
  referenceVideoLink?: string;
  caption?: string;
  pinnedComment?: string;
  ctaKeyword?: string;
  ctaResource?: string;
  revisionNotes?: string;
  metrics: {
    views: number;
    comments: number;
    shares: number;
    saves: number;
    profileVisits: number;
    dms: number;
    callsAttributed: number;
  };
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Episode {
  id: string;
  title: string;
  venture: 'mpshow' | 'tanktotable';
  guestContactId?: string;
  guestName: string;
  companyName: string;
  recordingDate: string;
  venue: string;
  rawFootageLink: string;
  editStatus: 'awaiting_footage' | 'rough_cut' | 'review' | 'clips_pending' | 'final_approved';
  clipsCount: number;
  collabStatus: 'not_started' | 'pending' | 'confirmed' | 'posted';
  publishDate: string;
  youtubeLink: string;
  spotifyLink: string;
  testimonialCaptured: boolean;
  notes: string;
  status: 'scheduled' | 'recorded' | 'editing' | 'published';
  createdAt: string;
  updatedAt: string;
}

export interface Milestone {
  id: string;
  title: string;
  dueDate: string;
  ownerId: string;
  completed: boolean;
  completedAt?: string;
}

export interface ClientProject {
  id: string;
  name: string;
  clientName: string;
  companyName: string;
  contactId?: string;
  dealId?: string;
  venture: VentureKey;
  offerSold: string;
  startDate: string;
  targetCompletionDate: string;
  ownerId: string;
  milestones: Milestone[];
  deliverables: string[];
  assetsReceived: string;
  blockers: string;
  reviewStatus: 'on_track' | 'at_risk' | 'in_review' | 'launched';
  launchLink: string;
  caseStudyStatus: 'not_started' | 'requested' | 'in_progress' | 'published';
  testimonialStatus: 'not_started' | 'requested' | 'received';
  retainerStatus: 'none' | 'pitching' | 'active' | 'paused';
  progress: number;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientName: string;
  companyName: string;
  venture: VentureKey;
  dealId?: string;
  projectId?: string;
  ownerId: string;
  amount: number;
  currency: string;
  issueDate: string;
  dueDate: string;
  status: 'draft' | 'sent' | 'overdue' | 'partial' | 'paid' | 'void';
  paymentMethod?: string;
  receivedDate?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProofAsset {
  id: string;
  clientName: string;
  companyName: string;
  venture: VentureKey;
  result: string;
  metricNumber: string;
  timeframe: string;
  verified: boolean;
  permissionStatus: 'pending' | 'approved' | 'internal_only' | 'denied';
  publicUseAllowed: boolean;
  testimonialLink: string;
  videoLink: string;
  allowedChannels: string[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SuppressionEntry {
  id: string;
  contactId?: string;
  identifier: string; // email / linkedin / phone / name
  reason: string;
  source: string;
  addedBy: string;
  createdAt: string;
}

export interface WhatsAppRule {
  id: string;
  key:
    | 'morning_summary'
    | 'deadline_2h'
    | 'task_overdue'
    | 'overdue_retry_2h'
    | 'escalation_admin'
    | 'evening_update'
    | 'meeting_reminder'
    | 'followup_due'
    | 'payment_due';
  label: string;
  description: string;
  enabled: boolean;
  templateName: string;
  scheduleLabel: string;
}

export interface NotificationDelivery {
  id: string;
  dedupeKey: string;
  ruleKey: string;
  ruleLabel: string;
  recipientUserId: string;
  recipientName: string;
  recipientPhone: string;
  channel: 'whatsapp' | 'in_app';
  provider: 'mock' | 'meta';
  message: string;
  crmLink: string;
  status: 'queued' | 'delivered' | 'skipped_quiet_hours' | 'skipped_paused' | 'skipped_opt_out' | 'failed';
  attempts: number;
  error?: string;
  createdAt: string;
}

export interface AutomationLog {
  id: string;
  rule: string;
  triggerEntity: string;
  detail: string;
  dedupeKey?: string;
  actorName: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  before?: string;
  after?: string;
  createdAt: string;
}

export interface ImportJob {
  id: string;
  kind: 'contacts_csv' | 'outreach_csv' | 'outreach_json' | 'outreach_api';
  fileName: string;
  totalRows: number;
  importedCount: number;
  skippedCount: number;
  duplicateCount: number;
  warnings: string[];
  importedBy: string;
  createdAt: string;
}

export interface WorkspaceSettings {
  workspaceName: string;
  defaultTimezone: string;
  quietHoursStart: string;
  quietHoursEnd: string;
  escalationDelayHours: number;
  allowExternalImportApi: boolean;
  updatedAt: string;
}

export interface DatabaseState {
  version: number;
  settings: WorkspaceSettings;
  users: UserRecord[];
  contacts: Contact[];
  companies: Company[];
  opportunities: Opportunity[];
  campaigns: OutreachCampaign[];
  outreachDrafts: OutreachDraft[];
  tasks: Task[];
  taskUpdates: TaskUpdate[];
  activities: Activity[];
  meetings: Meeting[];
  contentItems: ContentItem[];
  episodes: Episode[];
  projects: ClientProject[];
  invoices: Invoice[];
  proofAssets: ProofAsset[];
  suppressions: SuppressionEntry[];
  whatsappRules: WhatsAppRule[];
  notificationDeliveries: NotificationDelivery[];
  automationLogs: AutomationLog[];
  auditLogs: AuditLogEntry[];
  importJobs: ImportJob[];
}
