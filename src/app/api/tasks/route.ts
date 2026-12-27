import { NextResponse } from 'next/server';
import { generateId } from '@/lib/auth/crypto';
import { requireAuth } from '@/lib/auth/provider';
import { hasPermission } from '@/lib/auth/rbac';
import { runTaskBlockedNotification } from '@/lib/domain/automations';
import { taskCreateSchema } from '@/lib/domain/validators';
import { appendAudit, mutateDb } from '@/lib/store/repository';
import type { Task, TaskStatus } from '@/lib/types';

export async function POST(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = taskCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid task' }, { status: 400 });
    }

    const d = parsed.data;
    if (d.status === 'blocked' && (!d.blockerReason?.trim() || !d.unblockerId?.trim())) {
      return NextResponse.json(
        { error: 'Hard Rule: A blocked task must include a blocker reason and who can unblock it.' },
        { status: 400 }
      );
    }

    const task = await mutateDb(async (db) => {
      const now = new Date().toISOString();
      const item: Task = {
        id: generateId('tk'),
        ...d,
        lastUpdate: 'Task created.',
        lastUpdatedAt: now,
        createdBy: auth.user.id,
        assignedBy: auth.user.id,
        createdAt: now,
        updatedAt: now,
      };
      db.tasks.unshift(item);
      db.taskUpdates.unshift({
        id: generateId('tu'),
        taskId: item.id,
        authorId: auth.user.id,
        authorName: auth.user.name,
        note: `Created task assigned to ${db.users.find((u) => u.id === item.ownerId)?.name || item.ownerId}.`,
        toStatus: item.status,
        createdAt: now,
      });

      if (item.status === 'blocked') {
        await runTaskBlockedNotification(db, item);
      }

      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: 'TASK_CREATED',
        entityType: 'task',
        entityId: item.id,
        summary: `Created task "${item.title}".`,
      });
      return item;
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create task' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as {
      id: string;
      status?: TaskStatus;
      note?: string;
      proofOfCompletion?: string;
      adminOverride?: boolean;
      adminOverrideReason?: string;
      blockerReason?: string;
      unblockerId?: string;
      ownerId?: string;
      dueDate?: string;
      softDelete?: boolean;
    };
    if (!body.id) return NextResponse.json({ error: 'Task ID required' }, { status: 400 });

    const res = await mutateDb(async (db) => {
      const task = db.tasks.find((t) => t.id === body.id && !t.deletedAt);
      if (!task) return { error: 'Task not found', status: 404 as const };

      if (body.softDelete) {
        task.deletedAt = new Date().toISOString();
        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: 'TASK_SOFT_DELETED',
          entityType: 'task',
          entityId: task.id,
          summary: `Soft-deleted task "${task.title}".`,
        });
        return { ok: true };
      }

      const prevStatus = task.status;
      const nextStatus = body.status ?? task.status;

      // Hard rule: Cannot mark done without proof of completion or explicit Admin override + reason
      if (nextStatus === 'done' && prevStatus !== 'done') {
        const hasProof = Boolean(body.proofOfCompletion?.trim());
        const canOverride = Boolean(body.adminOverride) && hasPermission(auth.user, 'admin_override');
        const hasOverrideReason = Boolean(body.adminOverrideReason?.trim());

        if (!hasProof && !(canOverride && hasOverrideReason)) {
          return {
            error: hasPermission(auth.user, 'admin_override')
              ? 'Hard Rule: Provide Proof of Completion, or enable Admin Override with a reason.'
              : 'Hard Rule: Task cannot be marked Done without Proof of Completion.',
            status: 400 as const,
          };
        }
        task.proofOfCompletion = hasProof
          ? body.proofOfCompletion!.trim()
          : `Admin Override (${auth.user.name}): ${body.adminOverrideReason!.trim()}`;
        if (!hasProof && canOverride) {
          task.adminOverrideReason = body.adminOverrideReason!.trim();
        }
      }

      // Hard rule: Blocked task must include blocker + unblocker
      if (nextStatus === 'blocked') {
        const reason = (body.blockerReason ?? task.blockerReason ?? '').trim();
        const unblockerId = (body.unblockerId ?? task.unblockerId ?? '').trim();
        if (!reason || !unblockerId) {
          return {
            error: 'Hard Rule: A blocked task must include both a blocker reason and who can unblock it.',
            status: 400 as const,
          };
        }
        task.blockerReason = reason;
        task.unblockerId = unblockerId;
      }

      if (body.ownerId) task.ownerId = body.ownerId;
      if (body.dueDate) task.dueDate = body.dueDate;
      task.status = nextStatus;

      const now = new Date().toISOString();
      const summaryNote =
        body.note?.trim() ||
        (nextStatus === 'done'
          ? `Marked Done. Proof: ${task.proofOfCompletion}`
          : nextStatus === 'blocked'
          ? `Marked Blocked: ${task.blockerReason}`
          : `Status updated: ${prevStatus} → ${nextStatus}`);

      task.lastUpdate = summaryNote;
      task.lastUpdatedAt = now;
      task.updatedAt = now;

      db.taskUpdates.unshift({
        id: generateId('tu'),
        taskId: task.id,
        authorId: auth.user.id,
        authorName: auth.user.name,
        note: summaryNote,
        fromStatus: prevStatus,
        toStatus: nextStatus,
        proofLink: nextStatus === 'done' ? task.proofOfCompletion : undefined,
        createdAt: now,
      });

      if (nextStatus === 'blocked' && prevStatus !== 'blocked') {
        await runTaskBlockedNotification(db, task);
      }

      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: prevStatus !== nextStatus ? 'TASK_STATUS_CHANGED' : 'TASK_UPDATED',
        entityType: 'task',
        entityId: task.id,
        summary: `${task.title}: ${prevStatus} → ${nextStatus}`,
      });

      return { task };
    });

    if ('error' in res) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json(res);
  } catch {
    return NextResponse.json({ error: 'Failed to update task' }, { status: 500 });
  }
}
