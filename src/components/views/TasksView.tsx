'use client';

import React, { useState } from 'react';
import { Download, History, Plus } from 'lucide-react';
import {
  formatDateTimeIST,
  isTaskOverdue,
  PRIORITY_META,
  TASK_STATUS_META,
} from '@/lib/constants';
import {
  apiJson,
  clientHasPerm,
  filterByVenture,
  type ToastTone,
  type WorkspacePayload,
} from '@/lib/client-types';
import type { Task, TaskPriority, TaskStatus, VentureKey } from '@/lib/types';
import { GlassModal, VentureBadge } from '@/components/ui/GlassUI';

const TASK_VIEWS: Array<{ id: string; label: string }> = [
  { id: 'my_day', label: 'My Day' },
  { id: 'team', label: 'Team Board' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'blocked', label: 'Blocked' },
  { id: 'waiting', label: 'Waiting Update' },
  { id: 'approval', label: 'Approvals Needed' },
  { id: 'meeting_prep', label: 'Meetings & Calls' },
  { id: 'bd_followup', label: 'BD Follow-ups' },
  { id: 'content', label: 'Content Due' },
  { id: 'delivery', label: 'Delivery Due' },
];

export function TasksView({
  data,
  activeVenture,
  onRefresh,
  onToast,
}: {
  data: WorkspacePayload;
  activeVenture: 'all' | VentureKey;
  onRefresh: () => Promise<void>;
  onToast: (title: string, subtitle?: string, tone?: ToastTone) => void;
}) {
  const canOverride = clientHasPerm(data.currentUser, 'admin_override');
  const [filter, setFilter] = useState('team');
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const [proofTask, setProofTask] = useState<Task | null>(null);
  const [proofInput, setProofInput] = useState('');
  const [overrideChecked, setOverrideChecked] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');

  const [blockTask, setBlockTask] = useState<Task | null>(null);
  const [blockReason, setBlockReason] = useState('');
  const [unblockerId, setUnblockerId] = useState('usr-mradul');

  const [quickNote, setQuickNote] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newOutcome, setNewOutcome] = useState('');
  const [newVenture, setNewVenture] = useState<VentureKey>(activeVenture === 'all' ? 'tmpsolves' : activeVenture);
  const [newOwner, setNewOwner] = useState(data.currentUser.id);
  const [newPriority, setNewPriority] = useState<TaskPriority>('high');
  const [newDue, setNewDue] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 16));

  const userName = (id?: string) => data.users.find((u) => u.id === id)?.name || 'Unassigned';

  let list = filterByVenture(data.tasks, activeVenture);
  if (filter === 'my_day') list = list.filter((t) => t.ownerId === data.currentUser.id && t.status !== 'done');
  if (filter === 'overdue') list = list.filter((t) => isTaskOverdue(t));
  if (filter === 'blocked') list = list.filter((t) => t.status === 'blocked');
  if (filter === 'waiting') list = list.filter((t) => t.status === 'waiting');
  if (filter === 'approval') list = list.filter((t) => t.category === 'approval' || t.status === 'review');
  if (filter === 'meeting_prep') list = list.filter((t) => t.category === 'meeting_prep');
  if (filter === 'bd_followup') list = list.filter((t) => t.category === 'bd_followup' || t.category === 'follow_up');
  if (filter === 'content') list = list.filter((t) => t.category === 'content' || t.category === 'metrics');
  if (filter === 'delivery') list = list.filter((t) => t.category === 'delivery' || t.category === 'deployment' || t.category === 'bug');

  const confirmDone = async () => {
    if (!proofTask) return;
    const res = await apiJson('/api/tasks', {
      method: 'PATCH',
      body: JSON.stringify({
        id: proofTask.id,
        status: 'done',
        proofOfCompletion: proofInput,
        adminOverride: overrideChecked,
        adminOverrideReason: overrideReason,
      }),
    });
    if (!res.ok) {
      onToast('Completion Blocked', res.error, 'rose');
      return;
    }
    setProofTask(null);
    setProofInput('');
    setOverrideChecked(false);
    setOverrideReason('');
    onToast('Task Completed ✓', proofTask.title, 'emerald');
    await onRefresh();
  };

  const confirmBlock = async () => {
    if (!blockTask) return;
    const res = await apiJson('/api/tasks', {
      method: 'PATCH',
      body: JSON.stringify({
        id: blockTask.id,
        status: 'blocked',
        blockerReason: blockReason,
        unblockerId,
      }),
    });
    if (!res.ok) {
      onToast('Cannot Mark Blocked', res.error, 'rose');
      return;
    }
    setBlockTask(null);
    setBlockReason('');
    onToast('Task Marked Blocked', `Notified ${userName(unblockerId)}`, 'amber');
    await onRefresh();
  };

  const postQuickUpdate = async (task: Task, status?: TaskStatus) => {
    const res = await apiJson('/api/tasks', {
      method: 'PATCH',
      body: JSON.stringify({
        id: task.id,
        status: status || task.status,
        note: quickNote.trim() || undefined,
      }),
    });
    if (!res.ok) {
      onToast('Update Failed', res.error, 'rose');
      return;
    }
    setQuickNote('');
    onToast('Task Updated', task.title, 'blue');
    await onRefresh();
  };

  const handleCreate = async () => {
    if (!newTitle.trim() || !newOutcome.trim()) {
      onToast('Title & Outcome Required', 'Every task needs a clear definition of done.', 'amber');
      return;
    }
    const res = await apiJson('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: newTitle,
        outcome: newOutcome,
        venture: newVenture,
        ownerId: newOwner,
        priority: newPriority,
        status: 'not_started',
        dueDate: new Date(newDue).toISOString(),
      }),
    });
    if (!res.ok) {
      onToast('Create Failed', res.error, 'rose');
      return;
    }
    setCreateOpen(false);
    setNewTitle('');
    setNewOutcome('');
    onToast('Task Assigned ✓', userName(newOwner), 'emerald');
    await onRefresh();
  };

  const taskHistory = selectedTask ? data.taskUpdates.filter((u) => u.taskId === selectedTask.id) : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Tasks & Team Accountability</h1>
          <p className="text-xs font-medium text-slate-600">
            Hard Rules: Overdue auto-calculated • Done requires Proof of Completion (or Admin Override + reason) • Blocked requires Blocker & Unblocker.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCreateOpen(true)}
            className="btn-primary flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <Plus className="h-3.5 w-3.5" /> Assign Task
          </button>
          <a
            href="/api/export?type=tasks"
            className="btn-glass flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </a>
        </div>
      </div>

      {/* View Filter Chips */}
      <div className="flex flex-wrap gap-1.5">
        {TASK_VIEWS.map((v) => (
          <button
            key={v.id}
            onClick={() => setFilter(v.id)}
            className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
              filter === v.id ? 'btn-primary' : 'btn-glass'
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {/* Task List */}
      <div className="space-y-3">
        {list.map((t) => {
          const overdue = isTaskOverdue(t);
          const sm = TASK_STATUS_META[t.status] || TASK_STATUS_META.not_started;
          const pm = PRIORITY_META[t.priority] || PRIORITY_META.normal;
          return (
            <div key={t.id} className="glass-card flex flex-col justify-between gap-3 p-4 lg:flex-row lg:items-center">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <VentureBadge venture={t.venture} />
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${pm.badge}`}>
                    {pm.label}
                  </span>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${sm.badge}`}>
                    {sm.label}
                  </span>
                  {overdue ? (
                    <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white">
                      OVERDUE
                    </span>
                  ) : null}
                </div>
                <div className="text-sm font-extrabold text-slate-900">{t.title}</div>
                <div className="text-xs text-slate-600">
                  Outcome: <strong>{t.outcome}</strong>
                </div>
                <div className="text-[11px] text-slate-600">
                  Owner: <strong>{userName(t.ownerId)}</strong> • Due: <strong>{formatDateTimeIST(t.dueDate)}</strong>
                  {t.linkedLabel ? ` • Linked: ${t.linkedLabel}` : ''}
                </div>
                {t.blockerReason ? (
                  <div className="inline-block rounded-lg border border-amber-500/40 bg-amber-400/25 px-2.5 py-1 text-[11px] font-semibold text-amber-950">
                    Blocker: {t.blockerReason} • Unblocker: <strong>{userName(t.unblockerId)}</strong>
                  </div>
                ) : null}
                {t.proofOfCompletion ? (
                  <div className="text-[11px] font-bold text-emerald-800">
                    Proof: {t.proofOfCompletion}
                  </div>
                ) : null}
              </div>

              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  onClick={() => setSelectedTask(t)}
                  className="btn-glass flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold"
                >
                  <History className="h-3.5 w-3.5" /> Update
                </button>
                {t.status !== 'done' ? (
                  <>
                    <button
                      onClick={() => {
                        setBlockTask(t);
                        setBlockReason(t.blockerReason || '');
                        setUnblockerId(t.unblockerId || 'usr-mradul');
                      }}
                      className="btn-glass rounded-xl px-3 py-2 text-xs font-bold text-amber-900"
                    >
                      Block
                    </button>
                    <button
                      onClick={() => setProofTask(t)}
                      className="btn-primary rounded-xl px-4 py-2 text-xs font-bold"
                    >
                      Mark Done
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          );
        })}
        {list.length === 0 ? (
          <div className="glass-panel p-8 text-center text-xs text-slate-600">
            No tasks match this filter.
          </div>
        ) : null}
      </div>

      {/* Mark Done Proof Modal */}
      <GlassModal
        open={Boolean(proofTask)}
        title="Proof of Completion Required"
        subtitle={proofTask?.title}
        onClose={() => setProofTask(null)}
      >
        <div className="space-y-3 text-xs">
          <textarea
            rows={3}
            value={proofInput}
            onChange={(e) => setProofInput(e.target.value)}
            placeholder="Paste deliverable URL, Frame.io link, sent-message ref, or written output..."
            className="glass-input w-full p-3 text-xs"
          />
          {canOverride ? (
            <div className="rounded-xl border border-amber-500/35 bg-amber-400/15 p-3">
              <label className="flex cursor-pointer items-center gap-2 font-bold text-amber-950">
                <input
                  type="checkbox"
                  checked={overrideChecked}
                  onChange={(e) => setOverrideChecked(e.target.checked)}
                  className="accent-rose-600"
                />
                Admin Override (reason required)
              </label>
              {overrideChecked ? (
                <input
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Reason for completing without proof link..."
                  className="glass-input mt-2 w-full px-3 py-2 text-xs"
                />
              ) : null}
            </div>
          ) : null}
          <div className="flex justify-end gap-2">
            <button onClick={() => setProofTask(null)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">
              Cancel
            </button>
            <button onClick={confirmDone} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">
              Complete Task
            </button>
          </div>
        </div>
      </GlassModal>

      {/* Mark Blocked Modal */}
      <GlassModal
        open={Boolean(blockTask)}
        title="Mark Task Blocked"
        subtitle="Auto-sends a WhatsApp reminder to the person who can unblock it."
        onClose={() => setBlockTask(null)}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="font-bold uppercase text-slate-600">Blocker Reason</label>
            <input
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="e.g., Waiting on client Meta Business Manager OTP"
              className="glass-input mt-1 w-full px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="font-bold uppercase text-slate-600">Who Can Unblock It?</label>
            <select
              value={unblockerId}
              onChange={(e) => setUnblockerId(e.target.value)}
              className="glass-input mt-1 w-full px-3 py-2 text-xs"
            >
              {data.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} — {u.title}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setBlockTask(null)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">
              Cancel
            </button>
            <button onClick={confirmBlock} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">
              Save Blocker
            </button>
          </div>
        </div>
      </GlassModal>

      {/* Task Update & History Modal */}
      <GlassModal
        open={Boolean(selectedTask)}
        title={selectedTask?.title || 'Task History'}
        subtitle={selectedTask ? `Outcome: ${selectedTask.outcome}` : undefined}
        onClose={() => setSelectedTask(null)}
      >
        {selectedTask ? (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {(['in_progress', 'waiting', 'review'] as TaskStatus[]).map((st) => (
                <button
                  key={st}
                  onClick={() => postQuickUpdate(selectedTask, st)}
                  className="btn-glass rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize"
                >
                  Move → {st.replace('_', ' ')}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                placeholder="Log quick progress update..."
                className="glass-input flex-1 px-3 py-2 text-xs"
              />
              <button
                onClick={() => postQuickUpdate(selectedTask)}
                className="btn-primary rounded-xl px-3.5 py-2 text-xs font-bold"
              >
                Post
              </button>
            </div>
            <div className="border-t border-white/60 pt-3">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                Task History
              </div>
              <div className="mt-2 space-y-2 max-h-60 overflow-y-auto">
                {taskHistory.map((u) => (
                  <div key={u.id} className="rounded-xl bg-white/60 p-2.5">
                    <div className="flex justify-between text-[10px] font-bold text-slate-500">
                      <span className="text-slate-900">{u.authorName}</span>
                      <span>{formatDateTimeIST(u.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-slate-800">{u.note}</p>
                  </div>
                ))}
                {taskHistory.length === 0 ? (
                  <div className="text-slate-500">No updates yet.</div>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </GlassModal>

      {/* Create Task Modal */}
      <GlassModal open={createOpen} title="Assign New Task" onClose={() => setCreateOpen(false)}>
        <div className="space-y-3 text-xs">
          <div>
            <label className="font-bold uppercase text-slate-600">Title</label>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="glass-input mt-1 w-full px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="font-bold uppercase text-slate-600">Clear Outcome / Definition of Done</label>
            <input
              value={newOutcome}
              onChange={(e) => setNewOutcome(e.target.value)}
              className="glass-input mt-1 w-full px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="font-bold uppercase text-slate-600">Venture</label>
              <select
                value={newVenture}
                onChange={(e) => setNewVenture(e.target.value as VentureKey)}
                className="glass-input mt-1 w-full px-3 py-2 text-xs"
              >
                <option value="tmpsolves">TMPSolves</option>
                <option value="mpshow">The Mradul Parmar Show</option>
                <option value="tanktotable">Tank To Table</option>
                <option value="captable">25th Hour</option>
              </select>
            </div>
            <div>
              <label className="font-bold uppercase text-slate-600">Owner</label>
              <select
                value={newOwner}
                onChange={(e) => setNewOwner(e.target.value)}
                className="glass-input mt-1 w-full px-3 py-2 text-xs"
              >
                {data.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="font-bold uppercase text-slate-600">Priority</label>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                className="glass-input mt-1 w-full px-3 py-2 text-xs"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label className="font-bold uppercase text-slate-600">Due Date & Time</label>
              <input
                type="datetime-local"
                value={newDue}
                onChange={(e) => setNewDue(e.target.value)}
                className="glass-input mt-1 w-full px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setCreateOpen(false)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">
              Cancel
            </button>
            <button onClick={handleCreate} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">
              Create Task
            </button>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
