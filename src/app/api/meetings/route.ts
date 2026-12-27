import { NextResponse } from 'next/server';
import { generateId } from '@/lib/auth/crypto';
import { requireAuth } from '@/lib/auth/provider';
import { runCallBookedAutomation } from '@/lib/domain/automations';
import { appendAudit, mutateDb } from '@/lib/store/repository';
import type { Meeting, VentureKey } from '@/lib/types';

export async function POST(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as Partial<Meeting>;
    if (!body.title?.trim() || !body.startTime) {
      return NextResponse.json({ error: 'Meeting title and start time are required.' }, { status: 400 });
    }
    const meeting = await mutateDb((db) => {
      const now = new Date().toISOString();
      const item: Meeting = {
        id: generateId('mt'),
        title: body.title!.trim(),
        venture: (body.venture as VentureKey) || 'tmpsolves',
        meetingType: body.meetingType || 'sales_call',
        contactId: body.contactId,
        contactName: body.contactName || 'TBD Contact',
        companyName: body.companyName || '',
        ownerId: body.ownerId || auth.user.id,
        participantIds: body.participantIds || [auth.user.id],
        startTime: body.startTime!,
        durationMinutes: body.durationMinutes || 30,
        timezone: body.timezone || db.settings.defaultTimezone,
        meetingLink: body.meetingLink || '',
        location: body.location || 'Google Meet',
        purpose: body.purpose || '',
        prepNotes: body.prepNotes || '',
        status: 'scheduled',
        createdBy: auth.user.id,
        createdAt: now,
        updatedAt: now,
      };
      db.meetings.unshift(item);
      runCallBookedAutomation(db, item, auth.user.name);

      if (item.contactId) {
        db.activities.unshift({
          id: generateId('act'),
          venture: item.venture,
          contactId: item.contactId,
          channel: 'meeting',
          type: 'meeting',
          actorId: auth.user.id,
          actorName: auth.user.name,
          summary: `Booked ${item.meetingType}: "${item.title}".`,
          nextAction: 'Prepare & attend call',
          nextFollowUpDate: item.startTime,
          occurredAt: now,
          createdAt: now,
        });
      }

      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: 'MEETING_BOOKED',
        entityType: 'meeting',
        entityId: item.id,
        summary: `Booked meeting "${item.title}".`,
      });
      return item;
    });
    return NextResponse.json({ meeting }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create meeting' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as Partial<Meeting> & { id: string };
    if (!body.id) return NextResponse.json({ error: 'Meeting ID required' }, { status: 400 });

    const res = await mutateDb((db) => {
      const m = db.meetings.find((x) => x.id === body.id);
      if (!m) return { error: 'Meeting not found', status: 404 as const };

      if (body.status === 'done' && (!body.outcome?.trim() || !body.nextAction?.trim())) {
        return {
          error: 'Hard Rule: Marking a call Done requires both an Outcome and a Next Action.',
          status: 400 as const,
        };
      }

      Object.assign(m, {
        status: body.status ?? m.status,
        outcome: body.outcome ?? m.outcome,
        decisions: body.decisions ?? m.decisions,
        nextAction: body.nextAction ?? m.nextAction,
        followUpDate: body.followUpDate ?? m.followUpDate,
        recordingLink: body.recordingLink ?? m.recordingLink,
        prepNotes: body.prepNotes ?? m.prepNotes,
        updatedAt: new Date().toISOString(),
      });

      if (body.status === 'done' && m.contactId) {
        db.activities.unshift({
          id: generateId('act'),
          venture: m.venture,
          contactId: m.contactId,
          channel: 'meeting',
          type: 'meeting',
          actorId: auth.user.id,
          actorName: auth.user.name,
          summary: `Call completed: "${m.title}". Outcome: ${m.outcome}`,
          nextAction: m.nextAction,
          nextFollowUpDate: m.followUpDate,
          occurredAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });
      }

      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: 'MEETING_UPDATED',
        entityType: 'meeting',
        entityId: m.id,
        summary: `Updated meeting "${m.title}" (${m.status}).`,
      });
      return { meeting: m };
    });

    if ('error' in res) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json(res);
  } catch {
    return NextResponse.json({ error: 'Failed to update meeting' }, { status: 500 });
  }
}
