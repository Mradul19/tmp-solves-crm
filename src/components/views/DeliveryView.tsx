'use client';

import React, { useState } from 'react';
import { CheckCircle2, Lock, Plus, ShieldCheck } from 'lucide-react';
import { formatCurrency, formatDateIST } from '@/lib/constants';
import { apiJson, clientHasPerm, filterByVenture, type ToastTone, type WorkspacePayload } from '@/lib/client-types';
import type { VentureKey } from '@/lib/types';
import { GlassModal, VentureBadge } from '@/components/ui/GlassUI';

export function DeliveryView({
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
  const canMoney = clientHasPerm(data.currentUser, 'view_money');
  const isAdmin = clientHasPerm(data.currentUser, 'admin_override');
  const userName = (id: string) => data.users.find((u) => u.id === id)?.name || id;

  const [invOpen, setInvOpen] = useState(false);
  const [invClient, setInvClient] = useState('');
  const [invAmount, setInvAmount] = useState('5000');

  const projects = filterByVenture(data.projects, activeVenture);
  const invoices = filterByVenture(data.invoices, activeVenture);
  const proofs = filterByVenture(data.proofAssets, activeVenture);

  const toggleMilestone = async (projectId: string, milestoneId: string) => {
    const res = await apiJson('/api/delivery', {
      method: 'PATCH',
      body: JSON.stringify({ kind: 'project', id: projectId, action: 'toggle_milestone', milestoneId }),
    });
    if (!res.ok) {
      onToast('Update Failed', res.error, 'rose');
      return;
    }
    await onRefresh();
  };

  const launchProject = async (projectId: string) => {
    const res = await apiJson('/api/delivery', {
      method: 'PATCH',
      body: JSON.stringify({ kind: 'project', id: projectId, action: 'launch' }),
    });
    if (!res.ok) {
      onToast('Launch Failed', res.error, 'rose');
      return;
    }
    onToast('Project Launched ✓', 'Auto-created Testimonial & Case Study tasks.', 'emerald');
    await onRefresh();
  };

  const markInvoicePaid = async (id: string) => {
    const res = await apiJson('/api/delivery', {
      method: 'PATCH',
      body: JSON.stringify({ kind: 'invoice', id, action: 'mark_paid' }),
    });
    if (!res.ok) {
      onToast('Update Failed', res.error, 'rose');
      return;
    }
    onToast('Invoice Marked Paid ✓', '', 'emerald');
    await onRefresh();
  };

  const verifyProof = async (id: string, action: 'verify' | 'revoke') => {
    const res = await apiJson('/api/delivery', {
      method: 'PATCH',
      body: JSON.stringify({ kind: 'proof', id, action }),
    });
    if (!res.ok) {
      onToast('Action Denied', res.error, 'rose');
      return;
    }
    onToast(action === 'verify' ? 'Proof Verified ✓' : 'Verification Revoked', '', action === 'verify' ? 'emerald' : 'amber');
    await onRefresh();
  };

  const handleCreateInvoice = async () => {
    const res = await apiJson('/api/delivery', {
      method: 'POST',
      body: JSON.stringify({
        kind: 'invoice',
        clientName: invClient || 'Demo Client',
        amount: Number(invAmount) || 0,
        venture: activeVenture === 'all' ? 'tmpsolves' : activeVenture,
      }),
    });
    if (!res.ok) {
      onToast('Create Invoice Failed', res.error, 'rose');
      return;
    }
    setInvOpen(false);
    setInvClient('');
    onToast('Invoice Created ✓', '', 'emerald');
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">Delivery, Payments & Proof</h1>
        <p className="text-xs font-medium text-slate-600">
          Client delivery milestones, server-restricted invoices & payments, and verified vs pending-permission proof assets.
        </p>
      </div>

      {/* Projects */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {projects.map((p) => (
          <div key={p.id} className="glass-card p-5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <VentureBadge venture={p.venture} />
              <span className="font-bold text-slate-600">Due {formatDateIST(p.targetCompletionDate)}</span>
            </div>
            <div className="mt-2 text-base font-black text-slate-900">{p.name}</div>
            <div className="text-slate-600">
              {p.offerSold} • Owner: {userName(p.ownerId)} • Status: <strong className="uppercase">{p.reviewStatus.replace('_', ' ')}</strong>
            </div>

            {p.blockers ? (
              <div className="mt-2 rounded-lg border border-amber-500/35 bg-amber-400/20 px-2.5 py-1.5 text-[11px] font-semibold text-amber-950">
                Blocker: {p.blockers}
              </div>
            ) : null}

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/65">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-blue-600 transition-all"
                style={{ width: `${p.progress}%` }}
              />
            </div>

            <div className="mt-3 space-y-1.5">
              {p.milestones.map((ms) => (
                <label key={ms.id} className="flex cursor-pointer items-center gap-2 rounded-lg bg-white/50 px-2.5 py-1.5">
                  <input
                    type="checkbox"
                    checked={ms.completed}
                    onChange={() => toggleMilestone(p.id, ms.id)}
                    className="h-3.5 w-3.5 accent-rose-600"
                  />
                  <span className={ms.completed ? 'line-through text-slate-500' : 'font-semibold text-slate-800'}>
                    {ms.title}
                  </span>
                </label>
              ))}
            </div>

            {p.reviewStatus !== 'launched' ? (
              <button
                onClick={() => launchProject(p.id)}
                className="btn-primary mt-4 w-full rounded-xl py-2 text-xs font-bold"
              >
                Mark Project Launched → Spawn Testimonial Tasks
              </button>
            ) : (
              <div className="mt-3 flex items-center justify-center gap-1 font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Launched ✓
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Invoices & Proof */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="glass-panel p-5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-black uppercase tracking-wider text-slate-800">Invoices & Payments</div>
            {canMoney ? (
              <button onClick={() => setInvOpen(true)} className="btn-glass flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold">
                <Plus className="h-3 w-3" /> Add
              </button>
            ) : null}
          </div>
          {canMoney ? (
            <div className="mt-3 space-y-2.5 text-xs">
              {invoices.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/60 p-3">
                  <div>
                    <div className="font-bold text-slate-900">
                      {inv.invoiceNumber} — {inv.clientName}
                    </div>
                    <div className="text-[11px] text-slate-500">Due {formatDateIST(inv.dueDate)}</div>
                  </div>
                  <div className="flex items-center gap-3 text-right">
                    <div>
                      <div className="font-black text-slate-900 tabular-nums">
                        {formatCurrency(inv.amount, inv.currency)}
                      </div>
                      <span
                        className={`text-[10px] font-extrabold uppercase ${
                          inv.status === 'overdue'
                            ? 'text-rose-600'
                            : inv.status === 'paid'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </div>
                    {inv.status !== 'paid' ? (
                      <button
                        onClick={() => markInvoicePaid(inv.id)}
                        className="btn-glass rounded-lg px-2.5 py-1 text-[10px] font-bold"
                      >
                        Mark Paid
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-white/50 p-4 text-xs font-semibold text-slate-600">
              <Lock className="h-4 w-4 text-slate-500" /> Financial & invoice records are restricted to Admin (Mradul) server-side.
            </div>
          )}
        </div>

        <div className="glass-panel p-5">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-800">
            <ShieldCheck className="h-4 w-4 text-emerald-700" /> Proof Assets & Case Studies
          </div>
          <div className="mt-3 space-y-2.5 text-xs">
            {proofs.map((pf) => (
              <div key={pf.id} className="rounded-xl bg-white/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{pf.clientName}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      pf.verified && pf.permissionStatus === 'approved'
                        ? 'bg-emerald-500/20 text-emerald-900'
                        : 'bg-amber-500/25 text-amber-950'
                    }`}
                  >
                    {pf.verified && pf.permissionStatus === 'approved' ? 'VERIFIED ✓' : 'PENDING PERMISSION'}
                  </span>
                </div>
                <div className="mt-1 text-slate-700">{pf.result}</div>
                <div className="mt-2 flex items-center justify-between text-[10px] text-slate-600">
                  <span>Channels: {pf.allowedChannels.join(', ')}</span>
                  {isAdmin ? (
                    <button
                      onClick={() => verifyProof(pf.id, pf.verified ? 'revoke' : 'verify')}
                      className="font-extrabold text-rose-700 hover:underline"
                    >
                      {pf.verified ? 'Revoke' : 'Approve & Verify'}
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <GlassModal open={invOpen} title="Create Invoice" onClose={() => setInvOpen(false)}>
        <div className="space-y-3 text-xs">
          <input value={invClient} onChange={(e) => setInvClient(e.target.value)} placeholder="Client name *" className="glass-input w-full px-3 py-2 text-xs" />
          <input type="number" value={invAmount} onChange={(e) => setInvAmount(e.target.value)} placeholder="Amount (USD)" className="glass-input w-full px-3 py-2 text-xs" />
          <div className="flex justify-end gap-2">
            <button onClick={() => setInvOpen(false)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">Cancel</button>
            <button onClick={handleCreateInvoice} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">Create Invoice</button>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
