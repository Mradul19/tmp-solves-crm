import { generateId } from '../auth/crypto';
import type { DatabaseState, NotificationDelivery, UserRecord } from '../types';

export interface WhatsAppSendRequest {
  recipient: Pick<UserRecord, 'id' | 'name' | 'whatsappNumber' | 'whatsappOptIn' | 'remindersPaused' | 'timezone'>;
  ruleKey: string;
  ruleLabel: string;
  templateName: string;
  message: string;
  crmPath: string;
  dedupeKey: string;
  forceIgnoreQuietHours?: boolean;
}

export interface WhatsAppSendResult {
  delivery: NotificationDelivery;
  deduplicated: boolean;
}

export interface WhatsAppProvider {
  name: 'mock' | 'meta';
  sendTemplateMessage(req: {
    to: string;
    templateName: string;
    bodyText: string;
    link: string;
  }): Promise<{ ok: boolean; externalId?: string; error?: string }>;
}

class MockWhatsAppProvider implements WhatsAppProvider {
  name: 'mock' = 'mock';

  async sendTemplateMessage(): Promise<{ ok: boolean; externalId: string }> {
    return {
      ok: true,
      externalId: `mock_wa_${Date.now()}`,
    };
  }
}

class MetaCloudWhatsAppProvider implements WhatsAppProvider {
  name: 'meta' = 'meta';

  async sendTemplateMessage(req: {
    to: string;
    templateName: string;
    bodyText: string;
    link: string;
  }): Promise<{ ok: boolean; externalId?: string; error?: string }> {
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const token = process.env.WHATSAPP_ACCESS_TOKEN;
    const version = process.env.WHATSAPP_API_VERSION || 'v21.0';

    if (!phoneId || !token) {
      return { ok: false, error: 'Missing WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN' };
    }

    const toDigits = req.to.replace(/\D/g, '');
    if (toDigits.length < 8) {
      return { ok: false, error: 'Invalid WhatsApp recipient number' };
    }

    try {
      const res = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: toDigits,
          type: 'template',
          template: {
            name: req.templateName,
            language: { code: 'en' },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: req.bodyText.slice(0, 900) },
                  { type: 'text', text: req.link },
                ],
              },
            ],
          },
        }),
      });
      const json = (await res.json()) as { messages?: Array<{ id: string }>; error?: { message: string } };
      if (!res.ok) {
        return { ok: false, error: json.error?.message || `Meta API HTTP ${res.status}` };
      }
      return { ok: true, externalId: json.messages?.[0]?.id };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
    }
  }
}

export function getWhatsAppProvider(): WhatsAppProvider {
  const mode = (process.env.WHATSAPP_PROVIDER || 'mock').toLowerCase();
  if (mode === 'meta' && process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN) {
    return new MetaCloudWhatsAppProvider();
  }
  return new MockWhatsAppProvider();
}

export function isWithinQuietHours(
  now: Date,
  timezone: string,
  quietStart: string,
  quietEnd: string
): boolean {
  const parseMinutes = (hhmm: string): number => {
    const [h, m] = hhmm.split(':').map((n) => Number(n) || 0);
    return h * 60 + m;
  };
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone || 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
    const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    const current = h * 60 + m;
    const start = parseMinutes(quietStart);
    const end = parseMinutes(quietEnd);

    if (start === end) return false;
    // Overnight window e.g. 22:30 -> 08:00
    if (start > end) {
      return current >= start || current < end;
    }
    return current >= start && current < end;
  } catch {
    return false;
  }
}

export async function dispatchWhatsAppReminder(
  db: DatabaseState,
  req: WhatsAppSendRequest
): Promise<WhatsAppSendResult> {
  // Deduplicate by key
  const existing = db.notificationDeliveries.find((d) => d.dedupeKey === req.dedupeKey);
  if (existing) {
    return { delivery: existing, deduplicated: true };
  }

  const provider = getWhatsAppProvider();
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const crmLink = req.crmPath.startsWith('http') ? req.crmPath : `${baseUrl}${req.crmPath}`;

  const delivery: NotificationDelivery = {
    id: generateId('nd'),
    dedupeKey: req.dedupeKey,
    ruleKey: req.ruleKey,
    ruleLabel: req.ruleLabel,
    recipientUserId: req.recipient.id,
    recipientName: req.recipient.name,
    recipientPhone: req.recipient.whatsappNumber || 'Not set',
    channel: 'whatsapp',
    provider: provider.name,
    message: req.message,
    crmLink,
    status: 'queued',
    attempts: 1,
    createdAt: new Date().toISOString(),
  };

  if (req.recipient.remindersPaused) {
    delivery.status = 'skipped_paused';
    delivery.error = 'Reminders paused for user';
    db.notificationDeliveries.unshift(delivery);
    return { delivery, deduplicated: false };
  }

  if (!req.recipient.whatsappOptIn || !req.recipient.whatsappNumber) {
    delivery.status = 'skipped_opt_out';
    delivery.error = 'User has not opted in or WhatsApp number is missing';
    db.notificationDeliveries.unshift(delivery);
    return { delivery, deduplicated: false };
  }

  if (
    !req.forceIgnoreQuietHours &&
    isWithinQuietHours(
      new Date(),
      req.recipient.timezone || db.settings.defaultTimezone,
      db.settings.quietHoursStart,
      db.settings.quietHoursEnd
    )
  ) {
    delivery.status = 'skipped_quiet_hours';
    delivery.error = `Deferred due to quiet hours (${db.settings.quietHoursStart}–${db.settings.quietHoursEnd})`;
    db.notificationDeliveries.unshift(delivery);
    return { delivery, deduplicated: false };
  }

  const res = await provider.sendTemplateMessage({
    to: req.recipient.whatsappNumber,
    templateName: req.templateName,
    bodyText: req.message,
    link: crmLink,
  });

  if (res.ok) {
    delivery.status = 'delivered';
  } else {
    delivery.status = 'failed';
    delivery.error = res.error || 'Provider delivery failed';
  }

  db.notificationDeliveries.unshift(delivery);
  if (db.notificationDeliveries.length > 500) {
    db.notificationDeliveries = db.notificationDeliveries.slice(0, 500);
  }
  return { delivery, deduplicated: false };
}
