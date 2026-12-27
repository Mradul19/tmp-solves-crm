import { NextResponse } from 'next/server';
import { generateId } from '@/lib/auth/crypto';
import { requireAuth } from '@/lib/auth/provider';
import { redactOpportunity } from '@/lib/auth/rbac';
import { CLOSED_STAGES, PIPELINE_STAGES } from '@/lib/constants';
import { runDealWonAutomation, runProposalSentAutomation } from '@/lib/domain/automations';
import { opportunitySchema } from '@/lib/domain/validators';
import { appendAudit, mutateDb } from '@/lib/store/repository';
import type { Opportunity } from '@/lib/types';

export async function POST(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = opportunitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid opportunity' }, { status: 400 });
    }

    const data = parsed.data;
    if (!PIPELINE_STAGES[data.venture].includes(data.stage)) {
      return NextResponse.json({ error: `Invalid stage "${data.stage}" for ${data.venture}` }, { status: 400 });
    }
    if (!CLOSED_STAGES.has(data.stage) && (!data.nextAction.trim() || !data.nextActionDate.trim())) {
      return NextResponse.json(
        { error: 'Hard Rule: Active opportunities require a Next Action and Next Action Date.' },
        { status: 400 }
      );
    }

    const opp = await mutateDb((db) => {
      const now = new Date().toISOString();
      const item: Opportunity = {
        id: generateId('dl'),
        ...data,
        ownerId: data.ownerId || auth.user.id,
        lastActivityDate: now,
        createdBy: auth.user.id,
        updatedBy: auth.user.id,
        createdAt: now,
        updatedAt: now,
      };
      db.opportunities.unshift(item);
      if (item.stage === 'Proposal Sent') runProposalSentAutomation(db, item, auth.user.name);
      if (item.stage === 'Won') runDealWonAutomation(db, item, auth.user.name);

      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: 'DEAL_CREATED',
        entityType: 'opportunity',
        entityId: item.id,
        summary: `Created ${item.venture} deal "${item.title}" in stage "${item.stage}".`,
      });
      return item;
    });

    return NextResponse.json({ opportunity: redactOpportunity(opp, auth.user) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create opportunity' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as Partial<Opportunity> & { id: string; softDelete?: boolean };
    if (!body.id) return NextResponse.json({ error: 'Opportunity ID required' }, { status: 400 });

    const res = await mutateDb((db) => {
      const opp = db.opportunities.find((o) => o.id === body.id && !o.deletedAt);
      if (!opp) return { error: 'Opportunity not found', status: 404 as const };

      if (body.softDelete) {
        opp.deletedAt = new Date().toISOString();
        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: 'DEAL_SOFT_DELETED',
          entityType: 'opportunity',
          entityId: opp.id,
          summary: `Soft-deleted deal "${opp.title}".`,
        });
        return { ok: true };
      }

      const nextStage = body.stage ?? opp.stage;
      if (!PIPELINE_STAGES[opp.venture].includes(nextStage)) {
        return { error: `Invalid stage "${nextStage}" for ${opp.venture}`, status: 400 as const };
      }

      const nextAction = (body.nextAction ?? opp.nextAction).trim();
      const nextActionDate = (body.nextActionDate ?? opp.nextActionDate).trim();
      if (!CLOSED_STAGES.has(nextStage) && (!nextAction || !nextActionDate)) {
        return {
          error: 'Hard Rule: Active opportunities require both a Next Action and a Next Action Date.',
          status: 400 as const,
        };
      }

      const prevStage = opp.stage;
      Object.assign(opp, {
        title: body.title ?? opp.title,
        stage: nextStage,
        nextAction,
        nextActionDate,
        estimatedValue: typeof body.estimatedValue === 'number' ? body.estimatedValue : opp.estimatedValue,
        probability: typeof body.probability === 'number' ? body.probability : opp.probability,
        lossReason: body.lossReason ?? opp.lossReason,
        notes: body.notes ?? opp.notes,
        paymentStatus: body.paymentStatus ?? opp.paymentStatus,
        collabStatus: body.collabStatus ?? opp.collabStatus,
        testimonialStatus: body.testimonialStatus ?? opp.testimonialStatus,
        episodeLink: body.episodeLink ?? opp.episodeLink,
        lastActivityDate: new Date().toISOString(),
        updatedBy: auth.user.id,
        updatedAt: new Date().toISOString(),
      });

      if (prevStage !== nextStage) {
        if (nextStage === 'Proposal Sent') runProposalSentAutomation(db, opp, auth.user.name);
        if (nextStage === 'Won') runDealWonAutomation(db, opp, auth.user.name);
        db.activities.unshift({
          id: generateId('act'),
          venture: opp.venture,
          contactId: opp.contactId,
          companyId: opp.companyId,
          dealId: opp.id,
          channel: 'system',
          type: 'proposal',
          actorId: auth.user.id,
          actorName: auth.user.name,
          summary: `Deal "${opp.title}" moved from ${prevStage} → ${nextStage}. Next: ${nextAction}`,
          nextAction,
          nextFollowUpDate: nextActionDate,
          occurredAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });
      }

      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: prevStage !== nextStage ? 'DEAL_STAGE_CHANGED' : 'DEAL_UPDATED',
        entityType: 'opportunity',
        entityId: opp.id,
        summary: `${opp.title}: ${prevStage} → ${nextStage}`,
      });

      return { opportunity: redactOpportunity(opp, auth.user) };
    });

    if ('error' in res) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json(res);
  } catch {
    return NextResponse.json({ error: 'Failed to update opportunity' }, { status: 500 });
  }
}
