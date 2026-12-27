'use client';

import React from 'react';
import { AlertTriangle, Calendar, CheckCircle2, FileCheck2, Flame, IndianRupee, Video } from 'lucide-react';
import { formatCurrency, formatDateTimeIST, isTaskOverdue, ROLE_DEFINITIONS, VENTURES } from '@/lib/constants';
import {
  clientHasPerm,
  filterByVenture,
  type ActiveTab,
  type WorkspacePayload,
} from '@/lib/client-types';
import type { VentureKey } from '@/lib/types';
import { StatCard, VentureBadge } from '@/components/ui/GlassUI';

export function CommandCentreView({
  data,
  activeVenture,
  onNavigate,
  onSelectDraft,
}: {
  data: WorkspacePayload;
  activeVenture: 'all' | VentureKey;
  onNavigate: (tab: ActiveTab) => void;
  onSelectDraft: (id: string) => void;
}) {
  const user = data.currentUser;
  const canMoney = clientHasPerm(user, 'view_money');
  const drafts = filterByVenture(data.outreachDrafts, activeVenture);
  const pendingDrafts = drafts.filter((d) => d.status === 'pending');
  const deals = filterByVenture(data.opportunities, activeVenture);
  const tasks = filterByVenture(data.tasks, activeVenture);
  const overdueTasks = tasks.filter((t) => isTaskOverdue(t));
  const blockedTasks = tasks.filter((t) => t.status === 'blocked');
  const meetings = filterByVenture(data.meetings, activeVenture).filter((m) => m.status === 'scheduled');
  const contentDue = filterByVenture(data.contentItems, activeVenture).filter((c) => c.status !== 'published');
  const overdueInvoices = filterByVenture(data.invoices, activeVenture).filter((i) => i.status === 'overdue' || i.status === 'sent');
  const pipelineVal = deals.reduce((acc, d) => acc + (d.estimatedValue || 0), 0);
  const userName = (id?: string) => data.users.find((u) => u.id === id)?.name || 'Unassigned';

  // Editor-tailored Command Centre
  if (user.role === 'editor') {
    const myTasks = tasks.filter((t) => t.ownerId === user.id || t.category === 'content');
    const myVideos = contentDue.filter((c) => c.editorId === user.id || true);
    return (
      <div className="space-y-6">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-widest text-rose-600">
            Video Editor Workspace
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            Production & Edit Queue
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-600">
            Assigned videos, raw footage links, edit deadlines, revisions and publish dates.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Assigned Edit Tasks" value={myTasks.length} sublabel={`${myTasks.filter((t) => isTaskOverdue(t)).length} overdue`} />
          <StatCard label="Videos In Pipeline" value={myVideos.length} valueClass="text-violet-700" />
          <StatCard label="In Review / Revisions" value={myVideos.filter((v) => v.approvalStatus === 'in_review' || v.approvalStatus === 'revision_requested').length} valueClass="text-amber-700" />
          <StatCard label="Episodes Scheduled" value={data.episodes.length} valueClass="text-blue-700" />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="glass-panel p-5">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-800">
              <Video className="h-4 w-4 text-rose-600" /> Assigned Videos & Footage
            </div>
            <div className="mt-3 space-y-2.5 text-xs">
              {myVideos.map((v) => (
                <div key={v.id} className="rounded-xl border border-white/80 bg-white/55 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{v.title}</span>
                    <VentureBadge venture={v.venture} />
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600">
                    Edit Due: <strong>{formatDateTimeIST(v.editDeadline)}</strong> • Publish:{' '}
                    {formatDateTimeIST(v.scheduledPublishDate)}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-3 text-[11px] font-bold">
                    {v.rawFootageLink ? (
                      <a href={v.rawFootageLink} target="_blank" rel="noreferrer" className="text-blue-700 underline">
                        Raw Footage ↗
                      </a>
                    ) : null}
                    {v.referenceVideoLink ? (
                      <a href={v.referenceVideoLink} target="_blank" rel="noreferrer" className="text-violet-700 underline">
                        Reference ↗
                      </a>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel p-5">
            <div className="text-xs font-black uppercase tracking-wider text-slate-800">My Edit Tasks</div>
            <div className="mt-3 space-y-2.5 text-xs">
              {myTasks.map((t) => (
                <div key={t.id} className="rounded-xl border border-white/80 bg-white/55 p-3">
                  <div className="font-bold">{t.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-600">
                    Outcome: {t.outcome} • Due {formatDateTimeIST(t.dueDate)}
                  </div>
                </div>
              ))}
            </div>
            <button onClick={() => onNavigate('tasks')} className="btn-primary mt-4 rounded-xl px-4 py-2 text-xs font-bold">
              Open Task Board →
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Team overdue breakdown by person
  const overdueByPerson = data.users
    .filter((u) => u.active && u.role !== 'viewer')
    .map((u) => ({
      user: u,
      open: tasks.filter((t) => t.ownerId === u.id && t.status !== 'done').length,
      overdue: overdueTasks.filter((t) => t.ownerId === u.id).length,
      blocked: blockedTasks.filter((t) => t.ownerId === u.id).length,
    }))
    .filter((row) => row.open > 0 || row.overdue > 0 || row.blocked > 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-widest text-rose-600">
            {ROLE_DEFINITIONS[user.role]?.label || user.role} Workspace
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            {user.role === 'admin'
              ? 'Command Centre'
              : user.role === 'cto'
              ? 'Engineering & Delivery Desk'
              : user.role === 'bd'
              ? 'Business Development Desk'
              : user.role === 'founders_office'
              ? "Founder's Office Operations"
              : 'Workspace Overview'}
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-600">
            Immediate clarity on decisions, blockers, and revenue-generating actions today ({data.settings.defaultTimezone}).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user.role !== 'viewer' ? (
            <button
              onClick={() => onNavigate('outreach')}
              className="btn-primary rounded-xl px-4 py-2 text-xs font-bold"
            >
              Review {pendingDrafts.length} Draft{pendingDrafts.length === 1 ? '' : 's'}
            </button>
          ) : null}
          <button onClick={() => onNavigate('tasks')} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">
            Team Board
          </button>
          <button onClick={() => onNavigate('meetings')} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">
            Calls ({meetings.length})
          </button>
        </div>
      </div>

      {/* KPI Glass Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active Pipeline Value"
          value={canMoney ? formatCurrency(pipelineVal) : 'Admin Only'}
          sublabel={`${deals.length} active opportunities`}
          sublabelClass="text-emerald-700"
        />
        <StatCard
          label="Pending Approvals"
          value={pendingDrafts.length}
          valueClass="text-rose-600"
          sublabel="Outreach drafts awaiting review"
        />
        <StatCard
          label="Overdue Tasks"
          value={overdueTasks.length}
          valueClass="text-amber-600"
          sublabel={`${blockedTasks.length} blocked needing unblock`}
        />
        <StatCard
          label="Scheduled Calls"
          value={meetings.length}
          valueClass="text-blue-700"
          sublabel="Prep tasks auto-generated"
        />
      </div>

      {/* 3 Executive Questions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="glass-panel p-5">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-700">
            <FileCheck2 className="h-4 w-4" /> 1. What needs Mradul&apos;s decision?
          </div>
          <div className="mt-3 space-y-2.5 text-xs">
            {pendingDrafts.slice(0, 4).map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/55 p-3"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold text-slate-900">{d.contactName}</div>
                  <div className="truncate text-[11px] text-slate-600">
                    {d.companyName} • Score {d.leadScore}
                    {!d.proofVerified && d.proofClaim ? ' • ⚠ Unverified Proof' : ''}
                  </div>
                </div>
                <button
                  onClick={() => {
                    onSelectDraft(d.id);
                    onNavigate('outreach');
                  }}
                  className="shrink-0 font-extrabold text-rose-600 hover:underline"
                >
                  Review →
                </button>
              </div>
            ))}
            {pendingDrafts.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-500/12 p-3 font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4" /> All outreach drafts reviewed!
              </div>
            ) : null}
          </div>
        </div>

        <div className="glass-panel p-5">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-800">
            <AlertTriangle className="h-4 w-4" /> 2. Who is blocked or overdue?
          </div>
          <div className="mt-3 space-y-2.5 text-xs">
            {[...blockedTasks, ...overdueTasks.filter((t) => t.status !== 'blocked')].slice(0, 4).map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-amber-500/35 bg-amber-400/20 p-3"
              >
                <div className="font-bold text-slate-900">{t.title}</div>
                <div className="mt-1 text-[11px] text-slate-700">
                  Owner: <strong>{userName(t.ownerId)}</strong>
                  {t.unblockerId ? (
                    <>
                      {' '}
                      • Unblocker: <strong className="text-rose-700">{userName(t.unblockerId)}</strong>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
            {overdueTasks.length === 0 && blockedTasks.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-500/12 p-3 font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4" /> Zero overdue or blocked tasks.
              </div>
            ) : null}
          </div>
        </div>

        <div className="glass-panel p-5">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-800">
            <Flame className="h-4 w-4" /> 3. Revenue actions today
          </div>
          <div className="mt-3 space-y-2.5 text-xs">
            {deals.slice(0, 4).map((d) => (
              <div key={d.id} className="rounded-xl border border-white/80 bg-white/55 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold text-slate-900">{d.contactName}</span>
                  <span className="shrink-0 font-extrabold text-emerald-700 tabular-nums">
                    {canMoney
                      ? d.estimatedValue
                        ? formatCurrency(d.estimatedValue, d.currency)
                        : 'IP'
                      : '—'}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600">
                  {d.stage} • Next: {d.nextAction}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Team Overdue Accountability + Calls + Payments/Content */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="glass-panel p-5 lg:col-span-5">
          <div className="text-xs font-black uppercase tracking-wider text-slate-800">
            Team Accountability (Overdue / Blocked)
          </div>
          <div className="mt-3 space-y-2 text-xs">
            {overdueByPerson.map((row) => (
              <div
                key={row.user.id}
                className="flex items-center justify-between rounded-xl border border-white/75 bg-white/55 px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-blue-600 text-[10px] font-black text-white">
                    {row.user.initials}
                  </div>
                  <div>
                    <div className="font-bold text-slate-900">{row.user.name}</div>
                    <div className="text-[10px] text-slate-600">{row.user.title}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 tabular-nums">
                  <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                    {row.open} open
                  </span>
                  {row.overdue > 0 ? (
                    <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      {row.overdue} late
                    </span>
                  ) : null}
                  {row.blocked > 0 ? (
                    <span className="rounded-full bg-amber-500/25 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      {row.blocked} blk
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel p-5 lg:col-span-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-800">
            <Calendar className="h-4 w-4 text-blue-700" /> Upcoming Calls & Deadlines
          </div>
          <div className="mt-3 space-y-2.5 text-xs">
            {meetings.slice(0, 3).map((m) => (
              <div key={m.id} className="rounded-xl border border-white/75 bg-white/55 p-3">
                <div className="flex items-center justify-between gap-2">
                  <VentureBadge venture={m.venture} />
                  <span className="text-[10px] font-bold text-slate-600">{formatDateTimeIST(m.startTime)}</span>
                </div>
                <div className="mt-1 font-bold text-slate-900">{m.title}</div>
                <div className="text-[11px] text-slate-600">{m.contactName}</div>
              </div>
            ))}
            {contentDue.slice(0, 2).map((c) => (
              <div key={c.id} className="rounded-xl border border-white/75 bg-white/45 p-2.5">
                <div className="font-bold text-slate-900">Content: {c.title}</div>
                <div className="text-[10px] text-slate-600">
                  {VENTURES[c.venture].shortLabel} • Publish {formatDateTimeIST(c.scheduledPublishDate)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel p-5 lg:col-span-3">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-800">
            <IndianRupee className="h-4 w-4 text-emerald-700" /> Payments Due
          </div>
          {canMoney ? (
            <div className="mt-3 space-y-2 text-xs">
              {overdueInvoices.map((inv) => (
                <div key={inv.id} className="rounded-xl border border-white/75 bg-white/55 p-3">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-slate-900">{inv.invoiceNumber}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-black uppercase ${
                        inv.status === 'overdue'
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-500/20 text-amber-900'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600">{inv.clientName}</div>
                  <div className="mt-1 font-black text-slate-900 tabular-nums">
                    {formatCurrency(inv.amount, inv.currency)}
                  </div>
                </div>
              ))}
              {overdueInvoices.length === 0 ? (
                <div className="text-slate-600">No pending or overdue invoices.</div>
              ) : null}
            </div>
          ) : (
            <div className="mt-3 rounded-xl border border-white/70 bg-white/45 p-3 text-xs font-semibold text-slate-600">
              Financial totals & invoices are restricted to Admin (Mradul) on the server.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
