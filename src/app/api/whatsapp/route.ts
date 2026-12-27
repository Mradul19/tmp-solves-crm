import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/provider';
import { runSchedulerTick } from '@/lib/domain/automations';
import { dispatchWhatsAppReminder } from '@/lib/providers/whatsapp';
import { appendAudit, mutateDb } from '@/lib/store/repository';

export async function POST(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as {
      action: 'send_test' | 'run_scheduler' | 'toggle_rule';
      recipientUserId?: string;
      ruleId?: string;
      enabled?: boolean;
      forceIgnoreQuietHours?: boolean;
    };

    if (body.action === 'toggle_rule') {
      const manageAuth = await requireAuth({ permission: 'manage_settings', allowReadOnly: false });
      if (!manageAuth.ok) return manageAuth.response;
      const rule = await mutateDb((db) => {
        const r = db.whatsappRules.find((x) => x.id === body.ruleId);
        if (!r) return null;
        r.enabled = typeof body.enabled === 'boolean' ? body.enabled : !r.enabled;
        return r;
      });
      if (!rule) return NextResponse.json({ error: 'Rule not found' }, { status: 404 });
      return NextResponse.json({ rule });
    }

    if (body.action === 'run_scheduler') {
      const result = await mutateDb(async (db) => runSchedulerTick(db));
      return NextResponse.json(result);
    }

    // send_test
    const result = await mutateDb(async (db) => {
      const target =
        db.users.find((u) => u.id === body.recipientUserId) ||
        db.users.find((u) => u.id === auth.user.id);
      if (!target) return { error: 'Recipient not found', status: 404 as const };

      const sendRes = await dispatchWhatsAppReminder(db, {
        recipient: target,
        ruleKey: 'admin_test',
        ruleLabel: 'Admin Test Reminder',
        templateName: 'tmps_test_reminder_v1',
        message: `TEST: TMPSolves Command Centre WhatsApp reminder for ${target.name}. Quiet hours ${db.settings.quietHoursStart}–${db.settings.quietHoursEnd} (${db.settings.defaultTimezone}).`,
        crmPath: '/whatsapp',
        dedupeKey: `admin_test:${target.id}:${Date.now()}`,
        forceIgnoreQuietHours: body.forceIgnoreQuietHours !== false,
      });

      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: 'WHATSAPP_TEST_SENT',
        entityType: 'notification',
        entityId: sendRes.delivery.id,
        summary: `Triggered test WhatsApp reminder to ${target.name} (${sendRes.delivery.status}).`,
      });
      return sendRes;
    });

    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'WhatsApp action failed' }, { status: 500 });
  }
}
