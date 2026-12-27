import { NextResponse } from 'next/server';
import { generateId } from '@/lib/auth/crypto';
import { requireAuth } from '@/lib/auth/provider';
import { hasPermission } from '@/lib/auth/rbac';
import {
  runContactOptOutAutomation,
  runOutreachSentAutomation,
  runReplyReceivedAutomation,
} from '@/lib/domain/automations';
import { appendAudit, mutateDb } from '@/lib/store/repository';

export async function PATCH(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as {
      action: 'approve' | 'edit_approve' | 'reject' | 'park' | 'bulk_approve' | 'mark_sent' | 'record_reply';
      id?: string;
      ids?: string[];
      subject?: string;
      bodyText?: string;
      reviewNote?: string;
      replyStatus?: 'replied' | 'positive' | 'objection' | 'opted_out';
      replySummary?: string;
    };

    const res = await mutateDb((db) => {
      const now = new Date().toISOString();

      if (body.action === 'bulk_approve') {
        if (!hasPermission(auth.user, 'approve_outreach')) {
          return { error: 'Only Admin / approvers can approve outreach drafts.', status: 403 as const };
        }
        const ids = body.ids || [];
        let approved = 0;
        let blocked = 0;
        for (const id of ids) {
          const d = db.outreachDrafts.find((x) => x.id === id);
          if (!d) continue;
          const contact = db.contacts.find((c) => c.id === d.contactId);
          if (contact?.doNotContact) {
            blocked++;
            continue;
          }
          if (d.status !== 'sent') {
            d.status = 'approved';
            d.reviewerId = auth.user.id;
            d.reviewDate = now;
            d.updatedAt = now;
            approved++;
          }
        }
        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: 'OUTREACH_BULK_APPROVED',
          entityType: 'outreach_draft',
          entityId: ids.join(','),
          summary: `Bulk approved ${approved} draft(s) (${blocked} blocked due to DNC).`,
        });
        return { approved, blocked };
      }

      if (!body.id) return { error: 'Draft ID required', status: 400 as const };
      const draft = db.outreachDrafts.find((d) => d.id === body.id);
      if (!draft) return { error: 'Draft not found', status: 404 as const };
      const contact = db.contacts.find((c) => c.id === draft.contactId);
      const isSuppressed =
        Boolean(contact?.doNotContact) ||
        db.suppressions.some(
          (s) =>
            s.contactId === draft.contactId ||
            (contact?.email && s.identifier.toLowerCase() === contact.email.toLowerCase())
        );

      if (body.action === 'approve' || body.action === 'edit_approve') {
        if (!hasPermission(auth.user, 'approve_outreach')) {
          return { error: 'Only Admin / approvers can approve outreach drafts.', status: 403 as const };
        }
        if (isSuppressed) {
          return { error: 'Hard Rule: Cannot approve outreach for a Do-Not-Contact / suppressed person.', status: 400 as const };
        }
        const edited =
          (typeof body.subject === 'string' && body.subject !== draft.subject) ||
          (typeof body.bodyText === 'string' && body.bodyText !== draft.body);
        if (typeof body.subject === 'string') draft.subject = body.subject;
        if (typeof body.bodyText === 'string') draft.body = body.bodyText;
        draft.status = edited || body.action === 'edit_approve' ? 'edited_approved' : 'approved';
        draft.reviewerId = auth.user.id;
        draft.reviewDate = now;
        draft.reviewNote = body.reviewNote;
        draft.updatedAt = now;

        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: 'OUTREACH_APPROVED',
          entityType: 'outreach_draft',
          entityId: draft.id,
          summary: `Approved outreach draft for ${draft.contactName} (${draft.status}).`,
        });
        return { draft };
      }

      if (body.action === 'reject' || body.action === 'park') {
        if (!hasPermission(auth.user, 'approve_outreach')) {
          return { error: 'Only Admin / approvers can reject or park drafts.', status: 403 as const };
        }
        if (typeof body.subject === 'string') draft.subject = body.subject;
        if (typeof body.bodyText === 'string') draft.body = body.bodyText;
        draft.status = body.action === 'reject' ? 'rejected' : 'parked';
        draft.reviewerId = auth.user.id;
        draft.reviewDate = now;
        draft.reviewNote = body.reviewNote;
        draft.updatedAt = now;
        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: `OUTREACH_${draft.status.toUpperCase()}`,
          entityType: 'outreach_draft',
          entityId: draft.id,
          summary: `Marked outreach draft for ${draft.contactName} as ${draft.status}.`,
        });
        return { draft };
      }

      if (body.action === 'mark_sent') {
        if (isSuppressed) {
          return { error: 'Hard Rule: Blocked — contact is suppressed / Do-Not-Contact.', status: 400 as const };
        }
        if (draft.status !== 'approved' && draft.status !== 'edited_approved') {
          return {
            error: 'Hard Rule: Outreach message cannot move to Sent without explicit approval.',
            status: 400 as const,
          };
        }
        draft.status = 'sent';
        draft.sentDate = now;
        draft.sentBy = auth.user.id;
        draft.updatedAt = now;

        if (contact) {
          contact.lastContactedDate = now;
          contact.nextFollowUpDate = new Date(Date.now() + 2 * 86400 * 1000).toISOString();
          contact.updatedAt = now;
        }

        db.activities.unshift({
          id: generateId('act'),
          venture: draft.venture,
          contactId: draft.contactId,
          channel: draft.channel,
          type: 'message',
          actorId: auth.user.id,
          actorName: auth.user.name,
          whatPitched: draft.subject,
          summary: `Sent approved ${draft.channel} outreach (Step ${draft.sequenceStep}).`,
          nextAction: 'Check reply / follow up in 2 days',
          nextFollowUpDate: new Date(Date.now() + 2 * 86400 * 1000).toISOString(),
          occurredAt: now,
          createdAt: now,
        });

        runOutreachSentAutomation(db, draft, auth.user.name);
        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: 'OUTREACH_MARKED_SENT',
          entityType: 'outreach_draft',
          entityId: draft.id,
          summary: `Marked outreach sent for ${draft.contactName} via ${draft.channel}. Follow-up task auto-created.`,
        });
        return { draft };
      }

      if (body.action === 'record_reply') {
        const replyStatus = body.replyStatus || 'replied';
        const replySummary = (body.replySummary || 'Reply received').trim();
        draft.replyStatus = replyStatus;
        draft.replySummary = replySummary;
        draft.updatedAt = now;

        db.activities.unshift({
          id: generateId('act'),
          venture: draft.venture,
          contactId: draft.contactId,
          channel: draft.channel,
          type: 'reply',
          actorId: auth.user.id,
          actorName: auth.user.name,
          summary: `Reply recorded (${replyStatus}): ${replySummary}`,
          reply: replySummary,
          interestLevel: replyStatus === 'positive' ? 'hot' : replyStatus === 'opted_out' ? 'not_interested' : 'warm',
          occurredAt: now,
          createdAt: now,
        });

        if (replyStatus === 'opted_out' && contact) {
          contact.doNotContact = true;
          contact.dncReason = 'Opted out via outreach reply';
          runContactOptOutAutomation(db, contact, auth.user.name);
        } else {
          runReplyReceivedAutomation(db, draft, auth.user.name);
        }

        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: 'OUTREACH_REPLY_RECORDED',
          entityType: 'outreach_draft',
          entityId: draft.id,
          summary: `Reply (${replyStatus}) recorded for ${draft.contactName}.`,
        });
        return { draft };
      }

      return { error: 'Unsupported action', status: 400 as const };
    });

    if ('error' in res) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json(res);
  } catch {
    return NextResponse.json({ error: 'Outreach update failed' }, { status: 500 });
  }
}
