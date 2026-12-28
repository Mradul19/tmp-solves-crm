import { beginGlobalLoad, endGlobalLoad, inferLoadingLabel } from './loading';
import type {
  Activity,
  AuditLogEntry,
  AutomationLog,
  ClientProject,
  Company,
  Contact,
  ContentItem,
  Episode,
  ImportJob,
  Invoice,
  Meeting,
  NotificationDelivery,
  Opportunity,
  OutreachCampaign,
  OutreachDraft,
  Permission,
  ProofAsset,
  PublicUser,
  SuppressionEntry,
  Task,
  TaskUpdate,
  VentureKey,
  WhatsAppRule,
  WorkspaceSettings,
} from './types';

export interface DuplicatePair {
  a: Contact;
  b: Contact;
  reasons: string[];
  score: number;
}

export interface WorkspacePayload {
  currentUser: PublicUser;
  settings: WorkspaceSettings;
  providers: Record<string, string>;
  users: PublicUser[];
  contacts: Contact[];
  companies: Company[];
  duplicatePairs: DuplicatePair[];
  opportunities: Array<Opportunity & { valueRedacted?: boolean }>;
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

export type ActiveTab =
  | 'command'
  | 'outreach'
  | 'pipelines'
  | 'tasks'
  | 'contacts'
  | 'meetings'
  | 'content'
  | 'delivery'
  | 'whatsapp'
  | 'reports'
  | 'settings';

export type ToastTone = 'rose' | 'emerald' | 'amber' | 'blue';

export interface ToastItem {
  id: string;
  title: string;
  subtitle?: string;
  tone: ToastTone;
}

export function clientHasPerm(user: PublicUser, perm: Permission): boolean {
  if (user.role === 'admin') return true;
  return user.permissions.includes(perm);
}

export function filterByVenture<T extends { venture: VentureKey }>(
  items: T[],
  activeVenture: 'all' | VentureKey
): T[] {
  return activeVenture === 'all' ? items : items.filter((i) => i.venture === activeVenture);
}

export async function apiJson<T = unknown>(
  url: string,
  options?: RequestInit
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number; raw?: unknown }> {
  const method = (options?.method || 'GET').toUpperCase();
  const isMutation = method !== 'GET' && method !== 'HEAD';
  const loadId = beginGlobalLoad(inferLoadingLabel(url, method), isMutation);
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      },
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : {};
    if (!res.ok) {
      return {
        ok: false,
        error: json.error || `Request failed (${res.status})`,
        status: res.status,
        raw: json,
      };
    }
    return { ok: true, data: json as T };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error',
      status: 0,
    };
  } finally {
    endGlobalLoad(loadId);
  }
}
