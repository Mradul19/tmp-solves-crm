import { NextResponse } from 'next/server';
import { generateId } from '@/lib/auth/crypto';
import { requireAuth } from '@/lib/auth/provider';
import { hasPermission } from '@/lib/auth/rbac';
import { runProjectLaunchedAutomation } from '@/lib/domain/automations';
import { appendAudit, mutateDb } from '@/lib/store/repository';
import type { ClientProject, Invoice, ProofAsset, VentureKey } from '@/lib/types';

export async function POST(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const kind = body.kind as 'project' | 'invoice' | 'proof';

    if (kind === 'invoice') {
      if (!hasPermission(auth.user, 'view_money')) {
        return NextResponse.json({ error: 'Permission denied: view_money required.' }, { status: 403 });
      }
      const invoice = await mutateDb((db) => {
        const now = new Date().toISOString();
        const item: Invoice = {
          id: generateId('inv'),
          invoiceNumber: body.invoiceNumber || `TMP-${Math.floor(1000 + Math.random() * 9000)}`,
          clientName: body.clientName || 'Client',
          companyName: body.companyName || '',
          venture: (body.venture as VentureKey) || 'tmpsolves',
          ownerId: body.ownerId || auth.user.id,
          amount: Number(body.amount) || 0,
          currency: body.currency || 'USD',
          issueDate: now,
          dueDate: body.dueDate || new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
          status: body.status || 'sent',
          notes: body.notes || '',
          createdAt: now,
          updatedAt: now,
        };
        db.invoices.unshift(item);
        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: 'INVOICE_CREATED',
          entityType: 'invoice',
          entityId: item.id,
          summary: `Created invoice ${item.invoiceNumber} (${item.currency} ${item.amount}).`,
        });
        return item;
      });
      return NextResponse.json({ invoice }, { status: 201 });
    }

    if (kind === 'proof') {
      const proof = await mutateDb((db) => {
        const now = new Date().toISOString();
        const permissionStatus = body.permissionStatus || 'pending';
        const verified = Boolean(body.verified) && permissionStatus === 'approved';
        const item: ProofAsset = {
          id: generateId('pf'),
          clientName: body.clientName || 'Client',
          companyName: body.companyName || '',
          venture: (body.venture as VentureKey) || 'tmpsolves',
          result: body.result || '',
          metricNumber: body.metricNumber || '',
          timeframe: body.timeframe || '',
          verified,
          permissionStatus,
          publicUseAllowed: verified && Boolean(body.publicUseAllowed),
          testimonialLink: body.testimonialLink || '',
          videoLink: body.videoLink || '',
          allowedChannels: Array.isArray(body.allowedChannels) ? body.allowedChannels : ['Internal Only'],
          notes: body.notes || '',
          createdAt: now,
          updatedAt: now,
        };
        db.proofAssets.unshift(item);
        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: 'PROOF_CREATED',
          entityType: 'proof_asset',
          entityId: item.id,
          summary: `Added proof asset for ${item.clientName} (verified: ${item.verified}).`,
        });
        return item;
      });
      return NextResponse.json({ proof }, { status: 201 });
    }

    // Default: Project
    const project = await mutateDb((db) => {
      const now = new Date().toISOString();
      const item: ClientProject = {
        id: generateId('pr'),
        name: body.name || 'New Client Project',
        clientName: body.clientName || '',
        companyName: body.companyName || '',
        venture: (body.venture as VentureKey) || 'tmpsolves',
        offerSold: body.offerSold || 'Founder Launch Sprint',
        startDate: now,
        targetCompletionDate: body.targetCompletionDate || new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
        ownerId: body.ownerId || auth.user.id,
        milestones: [],
        deliverables: [],
        assetsReceived: '',
        blockers: '',
        reviewStatus: 'on_track',
        launchLink: '',
        caseStudyStatus: 'not_started',
        testimonialStatus: 'not_started',
        retainerStatus: 'none',
        progress: 0,
        createdAt: now,
        updatedAt: now,
      };
      db.projects.unshift(item);
      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: 'PROJECT_CREATED',
        entityType: 'project',
        entityId: item.id,
        summary: `Created client delivery project "${item.name}".`,
      });
      return item;
    });
    return NextResponse.json({ project }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Delivery creation failed' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { kind, id, action } = body as { kind: 'project' | 'invoice' | 'proof'; id: string; action?: string };

    const res = await mutateDb((db) => {
      const now = new Date().toISOString();

      if (kind === 'invoice') {
        if (!hasPermission(auth.user, 'view_money')) {
          return { error: 'Permission denied: view_money required.', status: 403 as const };
        }
        const inv = db.invoices.find((i) => i.id === id);
        if (!inv) return { error: 'Invoice not found', status: 404 as const };
        if (action === 'mark_paid') {
          inv.status = 'paid';
          inv.receivedDate = now;
          inv.paymentMethod = body.paymentMethod || 'Bank Transfer';
        } else if (body.status) {
          inv.status = body.status;
        }
        inv.updatedAt = now;
        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: 'INVOICE_UPDATED',
          entityType: 'invoice',
          entityId: inv.id,
          summary: `Invoice ${inv.invoiceNumber} marked ${inv.status}.`,
        });
        return { invoice: inv };
      }

      if (kind === 'proof') {
        if (!hasPermission(auth.user, 'admin_override')) {
          return { error: 'Only Admin can verify proof assets.', status: 403 as const };
        }
        const pf = db.proofAssets.find((p) => p.id === id);
        if (!pf) return { error: 'Proof asset not found', status: 404 as const };
        if (action === 'verify') {
          pf.permissionStatus = 'approved';
          pf.verified = true;
          pf.publicUseAllowed = true;
          pf.allowedChannels = ['Outreach', 'Deck', 'Website'];
        } else if (action === 'revoke') {
          pf.permissionStatus = 'pending';
          pf.verified = false;
          pf.publicUseAllowed = false;
          pf.allowedChannels = ['Internal Only'];
        }
        pf.updatedAt = now;
        return { proof: pf };
      }

      const pr = db.projects.find((p) => p.id === id);
      if (!pr) return { error: 'Project not found', status: 404 as const };

      if (action === 'toggle_milestone' && body.milestoneId) {
        const ms = pr.milestones.find((m) => m.id === body.milestoneId);
        if (ms) {
          ms.completed = !ms.completed;
          ms.completedAt = ms.completed ? now : undefined;
          const done = pr.milestones.filter((m) => m.completed).length;
          pr.progress = pr.milestones.length ? Math.round((done / pr.milestones.length) * 100) : pr.progress;
        }
      } else if (action === 'launch') {
        pr.reviewStatus = 'launched';
        pr.progress = 100;
        if (body.launchLink) pr.launchLink = body.launchLink;
        runProjectLaunchedAutomation(db, pr, auth.user.name);
      } else if (typeof body.blockers === 'string') {
        pr.blockers = body.blockers;
      }
      pr.updatedAt = now;
      return { project: pr };
    });

    if ('error' in res) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json(res);
  } catch {
    return NextResponse.json({ error: 'Delivery update failed' }, { status: 500 });
  }
}
