import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/provider';
import { appendAudit, mutateDb } from '@/lib/store/repository';

export async function PATCH(req: Request) {
  const auth = await requireAuth({ permission: 'manage_settings', allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as {
      workspaceName?: string;
      defaultTimezone?: string;
      quietHoursStart?: string;
      quietHoursEnd?: string;
      escalationDelayHours?: number;
      allowExternalImportApi?: boolean;
    };

    const settings = await mutateDb((db) => {
      if (body.workspaceName?.trim()) db.settings.workspaceName = body.workspaceName.trim();
      if (body.defaultTimezone?.trim()) db.settings.defaultTimezone = body.defaultTimezone.trim();
      if (body.quietHoursStart?.trim()) db.settings.quietHoursStart = body.quietHoursStart.trim();
      if (body.quietHoursEnd?.trim()) db.settings.quietHoursEnd = body.quietHoursEnd.trim();
      if (typeof body.escalationDelayHours === 'number' && body.escalationDelayHours >= 1) {
        db.settings.escalationDelayHours = body.escalationDelayHours;
      }
      if (typeof body.allowExternalImportApi === 'boolean') {
        db.settings.allowExternalImportApi = body.allowExternalImportApi;
      }
      db.settings.updatedAt = new Date().toISOString();

      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: 'SETTINGS_UPDATED',
        entityType: 'settings',
        entityId: 'workspace',
        summary: `Updated workspace settings (TZ: ${db.settings.defaultTimezone}, Quiet Hours: ${db.settings.quietHoursStart}–${db.settings.quietHoursEnd}).`,
      });
      return db.settings;
    });

    return NextResponse.json({ settings });
  } catch {
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
