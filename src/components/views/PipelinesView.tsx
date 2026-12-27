'use client';

import React, { useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { CLOSED_STAGES, formatCurrency, formatDateTimeIST, PIPELINE_STAGES, VENTURES } from '@/lib/constants';
import { apiJson, clientHasPerm, type ToastTone, type WorkspacePayload } from '@/lib/client-types';
import type { Opportunity, VentureKey } from '@/lib/types';
import { GlassModal } from '@/components/ui/GlassUI';

export function PipelinesView({
  data,
  activePipeline,
  onChangePipeline,
  onRefresh,
  onToast,
}: {
  data: WorkspacePayload;
  activePipeline: VentureKey;
  onChangePipeline: (v: VentureKey) => void;
  onRefresh: () => Promise<void>;
  onToast: (title: string, subtitle?: string, tone?: ToastTone) => void;
}) {
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const canMoney = clientHasPerm(data.currentUser, 'view_money');
  const stages = PIPELINE_STAGES[activePipeline];
  const deals = data.opportunities.filter((d) => d.venture === activePipeline);
  const userName = (id: string) => data.users.find((u) => u.id === id)?.name.split(' ')[0] || '—';

  const [advancing, setAdvancing] = useState<{ deal: Opportunity; nextStage: string } | null>(null);
  const [advAction, setAdvAction] = useState('');
  const [advDate, setAdvDate] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContactId, setNewContactId] = useState(data.contacts[0]?.id || '');
  const [newValue, setNewValue] = useState('15000');
  const [newOffer, setNewOffer] = useState('Founder Launch Sprint');
  const [newNextAction, setNewNextAction] = useState('Send intro deck & teardown');
  const [newNextDate, setNewNextDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 16));

  const openAdvance = (deal: Opportunity, nextStage: string) => {
    setAdvancing({ deal, nextStage });
    setAdvAction(deal.nextAction || '');
    setAdvDate(new Date(Date.now() + 86400000).toISOString().slice(0, 16));
  };

  const confirmAdvance = async () => {
    if (!advancing) return;
    if (!CLOSED_STAGES.has(advancing.nextStage) && (!advAction.trim() || !advDate.trim())) {
      onToast('Next Action & Date Required', 'Active deals cannot move without both fields.', 'rose');
      return;
    }
    const res = await apiJson('/api/deals', {
      method: 'PATCH',
      body: JSON.stringify({
        id: advancing.deal.id,
        stage: advancing.nextStage,
        nextAction: advAction,
        nextActionDate: advDate ? new Date(advDate).toISOString() : '',
      }),
    });
    if (!res.ok) {
      onToast('Cannot Advance Deal', res.error, 'rose');
      return;
    }
    onToast(
      `Deal Moved → ${advancing.nextStage}`,
      advancing.nextStage === 'Won' ? 'Onboarding Project auto-created!' : advancing.deal.title,
      'emerald'
    );
    setAdvancing(null);
    await onRefresh();
  };

  const handleCreate = async () => {
    const contact = data.contacts.find((c) => c.id === newContactId) || data.contacts[0];
    if (!newTitle.trim() || !contact) {
      onToast('Title & Contact Required', '', 'amber');
      return;
    }
    const res = await apiJson('/api/deals', {
      method: 'POST',
      body: JSON.stringify({
        title: newTitle,
        contactId: contact.id,
        contactName: contact.fullName,
        companyId: contact.companyId,
        companyName: contact.companyName,
        venture: activePipeline,
        stage: stages[0],
        estimatedValue: Number(newValue) || 0,
        currency: 'USD',
        probability: 25,
        offer: newOffer,
        nextAction: newNextAction,
        nextActionDate: new Date(newNextDate).toISOString(),
      }),
    });
    if (!res.ok) {
      onToast('Create Deal Failed', res.error, 'rose');
      return;
    }
    setCreateOpen(false);
    setNewTitle('');
    onToast('Opportunity Created', `${VENTURES[activePipeline].label} • ${stages[0]}`, 'emerald');
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Venture Pipelines</h1>
          <p className="text-xs font-medium text-slate-600">
            Strictly separated pipelines by venture. Active deals require mandatory Next Action & Date. Moving to Won auto-creates an Onboarding Project.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCreateOpen(true)}
            className="btn-primary flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold"
          >
            <Plus className="h-3.5 w-3.5" /> New Deal
          </button>
          <a
            href="/api/export?type=deals"
            className="btn-glass flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </a>
          <button
            onClick={() => setViewMode('kanban')}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold ${viewMode === 'kanban' ? 'btn-primary' : 'btn-glass'}`}
          >
            Kanban
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold ${viewMode === 'table' ? 'btn-primary' : 'btn-glass'}`}
          >
            Table
          </button>
        </div>
      </div>

      {/* Venture Pipeline Switcher */}
      <div className="flex flex-wrap gap-2">
        {(['tmpsolves', 'mpshow', 'tanktotable', 'captable'] as VentureKey[]).map((pid) => (
          <button
            key={pid}
            onClick={() => onChangePipeline(pid)}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${
              activePipeline === pid ? 'btn-primary' : 'btn-glass'
            }`}
          >
            {VENTURES[pid].label} ({PIPELINE_STAGES[pid].length} stages)
          </button>
        ))}
      </div>

      {viewMode === 'kanban' ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {stages.map((stage, idx) => {
            const stageDeals = deals.filter((d) => d.stage === stage);
            const nextStage = stages[idx + 1];
            return (
              <div key={stage} className="glass-panel flex w-72 shrink-0 flex-col p-3.5">
                <div className="flex items-center justify-between border-b border-white/60 pb-2">
                  <span className="text-xs font-extrabold text-slate-900">{stage}</span>
                  <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold tabular-nums text-slate-800">
                    {stageDeals.length}
                  </span>
                </div>
                <div className="mt-3 space-y-3">
                  {stageDeals.map((d) => (
                    <div key={d.id} className="glass-card p-3.5">
                      <div className="text-xs font-extrabold text-slate-900">{d.title}</div>
                      <div className="mt-0.5 text-[11px] text-slate-600">{d.contactName}</div>
                      <div className="mt-2 flex items-center justify-between text-xs font-bold">
                        <span className="text-emerald-700 tabular-nums">
                          {canMoney
                            ? d.estimatedValue
                              ? formatCurrency(d.estimatedValue, d.currency)
                              : 'IP / Non-cash'
                            : 'Admin Only'}
                        </span>
                        <span className="text-slate-600">{userName(d.ownerId)}</span>
                      </div>

                      {d.sharkTankSeason ? (
                        <div className="mt-1.5 text-[10px] font-bold text-amber-800">
                          {d.sharkTankSeason} • {d.sharkTankEpisode || 'TBD'} • Collab: {d.collabStatus || 'pending'}
                        </div>
                      ) : null}
                      {d.paymentStatus ? (
                        <div className="mt-1.5 text-[10px] font-bold text-violet-800">
                          Payment: {d.paymentStatus.toUpperCase()} • {d.studio || 'Studio TBD'}
                        </div>
                      ) : null}

                      <div className="mt-2 rounded-lg bg-white/60 p-2 text-[11px]">
                        <div className="font-bold text-rose-700">Next: {d.nextAction || '—'}</div>
                        <div className="text-slate-600">{formatDateTimeIST(d.nextActionDate)}</div>
                      </div>

                      {nextStage ? (
                        <button
                          onClick={() => openAdvance(d, nextStage)}
                          className="btn-glass mt-2.5 w-full rounded-lg py-1.5 text-[11px] font-bold"
                        >
                          Advance → {nextStage}
                        </button>
                      ) : null}
                    </div>
                  ))}
                  {stageDeals.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-500/30 p-4 text-center text-[11px] text-slate-500">
                      Empty stage
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-panel overflow-x-auto p-4">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/60 text-[10px] uppercase text-slate-600">
              <tr>
                <th className="p-3">Deal</th>
                <th className="p-3">Contact</th>
                <th className="p-3">Stage</th>
                <th className="p-3">Value</th>
                <th className="p-3">Owner</th>
                <th className="p-3">Next Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/40">
              {deals.map((d) => (
                <tr key={d.id} className="hover:bg-white/35">
                  <td className="p-3 font-bold text-slate-900">{d.title}</td>
                  <td className="p-3 text-slate-700">{d.contactName}</td>
                  <td className="p-3">
                    <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-[10px] font-bold">
                      {d.stage}
                    </span>
                  </td>
                  <td className="p-3 font-bold text-emerald-700 tabular-nums">
                    {canMoney ? formatCurrency(d.estimatedValue, d.currency) : 'Admin Only'}
                  </td>
                  <td className="p-3">{userName(d.ownerId)}</td>
                  <td className="p-3">
                    <div className="font-semibold">{d.nextAction}</div>
                    <div className="text-[10px] text-slate-600">{formatDateTimeIST(d.nextActionDate)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Advance Stage Modal */}
      <GlassModal
        open={Boolean(advancing)}
        title={advancing ? `Advance Deal → ${advancing.nextStage}` : 'Advance Deal'}
        subtitle={advancing?.deal.title}
        onClose={() => setAdvancing(null)}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="font-bold uppercase text-slate-600">Mandatory Next Action</label>
            <input
              type="text"
              value={advAction}
              onChange={(e) => setAdvAction(e.target.value)}
              className="glass-input mt-1 w-full px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="font-bold uppercase text-slate-600">Next Action Date & Time</label>
            <input
              type="datetime-local"
              value={advDate}
              onChange={(e) => setAdvDate(e.target.value)}
              className="glass-input mt-1 w-full px-3 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setAdvancing(null)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">
              Cancel
            </button>
            <button onClick={confirmAdvance} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">
              Save & Advance
            </button>
          </div>
        </div>
      </GlassModal>

      {/* Create Opportunity Modal */}
      <GlassModal
        open={createOpen}
        title={`New ${VENTURES[activePipeline].label} Opportunity`}
        onClose={() => setCreateOpen(false)}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="font-bold uppercase text-slate-600">Deal / Opportunity Title</label>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Emaar Founder Launch Sprint"
              className="glass-input mt-1 w-full px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="font-bold uppercase text-slate-600">Contact</label>
              <select
                value={newContactId}
                onChange={(e) => setNewContactId(e.target.value)}
                className="glass-input mt-1 w-full px-3 py-2 text-xs"
              >
                {data.contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-bold uppercase text-slate-600">Estimated Value (USD)</label>
              <input
                type="number"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                className="glass-input mt-1 w-full px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="font-bold uppercase text-slate-600">Offer</label>
            <input
              value={newOffer}
              onChange={(e) => setNewOffer(e.target.value)}
              className="glass-input mt-1 w-full px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="font-bold uppercase text-slate-600">Mandatory Next Action</label>
              <input
                value={newNextAction}
                onChange={(e) => setNewNextAction(e.target.value)}
                className="glass-input mt-1 w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="font-bold uppercase text-slate-600">Next Action Date</label>
              <input
                type="datetime-local"
                value={newNextDate}
                onChange={(e) => setNewNextDate(e.target.value)}
                className="glass-input mt-1 w-full px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setCreateOpen(false)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">
              Cancel
            </button>
            <button onClick={handleCreate} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">
              Create Opportunity
            </button>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
