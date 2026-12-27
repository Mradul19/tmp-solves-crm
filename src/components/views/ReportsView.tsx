'use client';

import React from 'react';
import { CalendarDays, Download } from 'lucide-react';
import { formatCurrency, formatDateIST, isTaskOverdue, VENTURE_LIST } from '@/lib/constants';
import { clientHasPerm, type WorkspacePayload } from '@/lib/client-types';
import { StatCard, VentureBadge } from '@/components/ui/GlassUI';

export function ReportsView({ data }: { data: WorkspacePayload }) {
  const canMoney = clientHasPerm(data.currentUser, 'view_money');

  const totalDrafts = data.outreachDrafts.length;
  const approvedDrafts = data.outreachDrafts.filter((d) => ['approved', 'edited_approved', 'sent'].includes(d.status)).length;
  const sentDrafts = data.outreachDrafts.filter((d) => d.status === 'sent').length;
  const repliedDrafts = data.outreachDrafts.filter((d) => d.replyStatus !== 'none' && d.replyStatus !== 'opted_out').length;
  const replyRate = sentDrafts > 0 ? Math.round((repliedDrafts / sentDrafts) * 100) : 0;

  const invoiced = data.invoices.reduce((a, b) => a + b.amount, 0);
  const received = data.invoices.filter((i) => i.status === 'paid').reduce((a, b) => a + b.amount, 0);
  const overdueMoney = data.invoices.filter((i) => i.status === 'overdue').reduce((a, b) => a + b.amount, 0);

  const verifiedProof = data.proofAssets.filter((p) => p.verified && p.permissionStatus === 'approved').length;
  const pendingProof = data.proofAssets.length - verifiedProof;

  // Unified calendar entries (meetings, tasks, content publish, recordings)
  const calendarEvents = [
    ...data.meetings.map((m) => ({ id: m.id, date: m.startTime, label: m.title, kind: 'Meeting', venture: m.venture })),
    ...data.tasks.filter((t) => t.status !== 'done').map((t) => ({ id: t.id, date: t.dueDate, label: t.title, kind: 'Task Due', venture: t.venture })),
    ...data.contentItems.map((c) => ({ id: c.id, date: c.scheduledPublishDate, label: `Publish: ${c.title}`, kind: 'Content', venture: c.venture })),
    ...data.episodes.map((e) => ({ id: e.id, date: e.recordingDate, label: `Record: ${e.title}`, kind: 'Episode', venture: e.venture })),
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Reports & Unified Calendar</h1>
          <p className="text-xs font-medium text-slate-600">
            Decision-focused metrics across outreach conversion, venture pipelines, team accountability and revenue.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/export?type=activities" className="btn-glass flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold">
            <Download className="h-3.5 w-3.5" /> Activities CSV
          </a>
          <a href="/api/export?type=deals" className="btn-glass flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold">
            <Download className="h-3.5 w-3.5" /> Deals CSV
          </a>
        </div>
      </div>

      {/* Outreach Funnel */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Researched" value={totalDrafts} />
        <StatCard label="Approved" value={approvedDrafts} valueClass="text-blue-700" />
        <StatCard label="Sent" value={sentDrafts} valueClass="text-violet-700" />
        <StatCard label="Replies" value={repliedDrafts} valueClass="text-emerald-700" sublabel={`${replyRate}% reply rate`} />
        <StatCard label="Proof Assets" value={`${verifiedProof} / ${data.proofAssets.length}`} sublabel={`${pendingProof} pending permission`} />
      </div>

      {/* Pipeline by Venture + Revenue */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="glass-panel p-5">
          <div className="text-xs font-black uppercase tracking-wider text-slate-800">Pipeline Value by Venture</div>
          <div className="mt-3 space-y-2.5 text-xs">
            {VENTURE_LIST.map((v) => {
              const vDeals = data.opportunities.filter((o) => o.venture === v.id);
              const val = vDeals.reduce((a, b) => a + b.estimatedValue, 0);
              return (
                <div key={v.id} className="flex items-center justify-between rounded-xl bg-white/55 px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <VentureBadge venture={v.id} />
                    <span className="font-semibold text-slate-700">{vDeals.length} deal(s)</span>
                  </div>
                  <span className="font-black text-slate-900 tabular-nums">
                    {canMoney ? formatCurrency(val) : 'Admin Only'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-panel p-5">
          <div className="text-xs font-black uppercase tracking-wider text-slate-800">Revenue Summary (Invoiced vs Received)</div>
          {canMoney ? (
            <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-white/60 p-3">
                <div className="text-[10px] font-bold uppercase text-slate-600">Invoiced</div>
                <div className="mt-1 text-lg font-black tabular-nums">{formatCurrency(invoiced)}</div>
              </div>
              <div className="rounded-xl bg-emerald-500/15 p-3">
                <div className="text-[10px] font-bold uppercase text-emerald-800">Received</div>
                <div className="mt-1 text-lg font-black text-emerald-900 tabular-nums">{formatCurrency(received)}</div>
              </div>
              <div className="rounded-xl bg-rose-500/15 p-3">
                <div className="text-[10px] font-bold uppercase text-rose-800">Overdue</div>
                <div className="mt-1 text-lg font-black text-rose-900 tabular-nums">{formatCurrency(overdueMoney)}</div>
              </div>
            </div>
          ) : (
            <div className="mt-3 rounded-xl bg-white/50 p-4 text-xs font-semibold text-slate-600">
              Revenue reports are restricted to Admin (Mradul) server-side.
            </div>
          )}

          <div className="mt-4 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
            Team Task Throughput
          </div>
          <div className="mt-2 space-y-1.5 text-xs">
            {data.users.filter((u) => u.active).map((u) => {
              const mine = data.tasks.filter((t) => t.ownerId === u.id);
              const done = mine.filter((t) => t.status === 'done').length;
              const late = mine.filter((t) => isTaskOverdue(t)).length;
              return (
                <div key={u.id} className="flex items-center justify-between rounded-lg bg-white/50 px-3 py-1.5">
                  <span className="font-bold">{u.name}</span>
                  <span className="tabular-nums text-[11px] font-semibold">
                    {done} done • {late > 0 ? <strong className="text-rose-600">{late} overdue</strong> : '0 overdue'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Unified Calendar Timeline */}
      <div className="glass-panel p-5">
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-800">
          <CalendarDays className="h-4 w-4 text-rose-600" /> Unified Schedule (Meetings, Deadlines, Recordings & Publishing)
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3 text-xs">
          {calendarEvents.slice(0, 12).map((ev) => (
            <div key={`${ev.kind}-${ev.id}`} className="rounded-xl border border-white/75 bg-white/55 p-3">
              <div className="flex items-center justify-between gap-2">
                <VentureBadge venture={ev.venture} />
                <span className="text-[10px] font-bold uppercase text-slate-600">{ev.kind}</span>
              </div>
              <div className="mt-1.5 font-bold text-slate-900">{ev.label}</div>
              <div className="mt-0.5 text-[11px] text-slate-600">{formatDateIST(ev.date)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
