'use client';

import React, { useState } from 'react';
import { AlertTriangle, Building2, Download, Plus, Users } from 'lucide-react';
import { apiJson, type DuplicatePair, type ToastTone, type WorkspacePayload } from '@/lib/client-types';
import type { VentureKey } from '@/lib/types';
import { GlassModal, VentureBadge } from '@/components/ui/GlassUI';

export function ContactsView({
  data,
  activeVenture,
  onOpenContact,
  onRefresh,
  onToast,
}: {
  data: WorkspacePayload;
  activeVenture: 'all' | VentureKey;
  onOpenContact: (id: string) => void;
  onRefresh: () => Promise<void>;
  onToast: (title: string, subtitle?: string, tone?: ToastTone) => void;
}) {
  const [subTab, setSubTab] = useState<'contacts' | 'companies'>('contacts');
  const [search, setSearch] = useState('');
  const [mergePair, setMergePair] = useState<DuplicatePair | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [fullName, setFullName] = useState('');
  const [roleTitle, setRoleTitle] = useState('Founder');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [venture, setVenture] = useState<VentureKey>(activeVenture === 'all' ? 'tmpsolves' : activeVenture);
  const [dupWarning, setDupWarning] = useState<Array<{ id: string; fullName: string; reasons: string[] }> | null>(null);

  const contacts = data.contacts.filter((c) => {
    const matchesVenture = activeVenture === 'all' || c.ventures.includes(activeVenture);
    const q = search.trim().toLowerCase();
    const matchesQ = !q || `${c.fullName} ${c.companyName} ${c.email} ${c.tags.join(' ')}`.toLowerCase().includes(q);
    return matchesVenture && matchesQ;
  });

  const companies = data.companies.filter((c) => {
    const matchesVenture = activeVenture === 'all' || c.ventures.includes(activeVenture);
    const q = search.trim().toLowerCase();
    return matchesVenture && (!q || `${c.name} ${c.industry} ${c.city}`.toLowerCase().includes(q));
  });

  const handleCreateContact = async (allowDuplicate = false) => {
    const res = await apiJson('/api/contacts', {
      method: 'POST',
      body: JSON.stringify({
        fullName,
        roleTitle,
        companyName,
        email,
        linkedinUrl,
        phone,
        ventures: [venture],
        allowDuplicate,
      }),
    });
    if (!res.ok) {
      const raw = res.raw as { duplicateWarning?: boolean; matches?: Array<{ id: string; fullName: string; reasons: string[] }> } | undefined;
      if (raw?.duplicateWarning && raw.matches) {
        setDupWarning(raw.matches);
        return;
      }
      onToast('Create Failed', res.error, 'rose');
      return;
    }
    setCreateOpen(false);
    setDupWarning(null);
    setFullName('');
    setCompanyName('');
    setEmail('');
    setLinkedinUrl('');
    setPhone('');
    onToast('Contact Created ✓', fullName, 'emerald');
    await onRefresh();
  };

  const confirmMerge = async () => {
    if (!mergePair) return;
    const res = await apiJson('/api/contacts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'merge_contacts',
        primaryId: mergePair.a.id,
        duplicateId: mergePair.b.id,
      }),
    });
    if (!res.ok) {
      onToast('Merge Failed', res.error, 'rose');
      return;
    }
    setMergePair(null);
    onToast('Duplicates Merged Safely ✓', `Consolidated into ${mergePair.a.fullName}`, 'emerald');
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Contacts & Companies</h1>
          <p className="text-xs font-medium text-slate-600">
            One shared contact graph across all ventures with duplicate detection and safe merging. Click any row for the 360° timeline drawer.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCreateOpen(true)}
            className="btn-primary flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <Plus className="h-3.5 w-3.5" /> Add Contact
          </button>
          <a
            href="/api/export?type=contacts"
            className="btn-glass flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </a>
        </div>
      </div>

      {/* Duplicate Detection Banner */}
      {data.duplicatePairs.length > 0 ? (
        <div className="glass-panel flex flex-wrap items-center justify-between gap-3 border-amber-500/50 bg-amber-400/18 p-4 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-800" />
            <div>
              <strong className="text-amber-950">{data.duplicatePairs.length} Potential Duplicate(s) Detected:</strong>{' '}
              <strong>{data.duplicatePairs[0].a.fullName}</strong> ↔{' '}
              <strong>{data.duplicatePairs[0].b.fullName}</strong> ({data.duplicatePairs[0].reasons.join(', ')})
            </div>
          </div>
          <button
            onClick={() => setMergePair(data.duplicatePairs[0])}
            className="btn-primary rounded-xl px-3.5 py-1.5 text-xs font-bold"
          >
            Review & Merge
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            onClick={() => setSubTab('contacts')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold ${
              subTab === 'contacts' ? 'btn-primary' : 'btn-glass'
            }`}
          >
            <Users className="h-3.5 w-3.5" /> Contacts ({contacts.length})
          </button>
          <button
            onClick={() => setSubTab('companies')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold ${
              subTab === 'companies' ? 'btn-primary' : 'btn-glass'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" /> Companies ({companies.length})
          </button>
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter contacts or companies..."
          className="glass-input w-full max-w-xs px-3.5 py-1.5 text-xs"
        />
      </div>

      {subTab === 'contacts' ? (
        <div className="glass-panel overflow-x-auto p-4">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/60 text-[10px] uppercase text-slate-600">
              <tr>
                <th className="p-3">Contact</th>
                <th className="p-3">Type</th>
                <th className="p-3">Ventures</th>
                <th className="p-3">Score</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/40">
              {contacts.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => onOpenContact(c.id)}
                  className="cursor-pointer transition hover:bg-white/45"
                >
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{c.fullName}</div>
                    <div className="text-[11px] text-slate-600">
                      {c.roleTitle} • {c.companyName} {c.city ? `(${c.city})` : ''}
                    </div>
                  </td>
                  <td className="p-3 capitalize text-slate-700">{c.contactType.replace('_', ' ')}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1">
                      {c.ventures.map((v) => (
                        <VentureBadge key={v} venture={v} />
                      ))}
                    </div>
                  </td>
                  <td className="p-3 font-black text-emerald-700 tabular-nums">{c.leadScore}</td>
                  <td className="p-3">
                    {c.doNotContact ? (
                      <span className="rounded-full bg-rose-600/20 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">
                        DO NOT CONTACT
                      </span>
                    ) : (
                      <span className="font-bold text-emerald-700">Active</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {companies.map((co) => (
            <div key={co.id} className="glass-card p-5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-black text-slate-900">{co.name}</h3>
                  <div className="text-slate-600">
                    {co.industry} • {co.city}, {co.country}
                  </div>
                </div>
                <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-black text-emerald-900 tabular-nums">
                  {co.qualificationScore}
                </span>
              </div>
              <div className="mt-3 space-y-1 text-slate-700">
                <div><strong>Founder:</strong> {co.founderName}</div>
                <div><strong>Revenue Signal:</strong> {co.revenueSignal || '—'}</div>
                <div><strong>Weakness:</strong> {co.marketingWeakness || '—'}</div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {co.ventures.map((v) => (
                  <VentureBadge key={v} venture={v} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Merge Modal */}
      <GlassModal
        open={Boolean(mergePair)}
        title="Duplicate Contact Resolution"
        subtitle="Preserves tags, ventures, notes, activities, deals, drafts & tasks on the primary record."
        onClose={() => setMergePair(null)}
      >
        {mergePair ? (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-amber-500/35 bg-amber-400/15 p-3 font-semibold text-amber-950">
              Match reasons: {mergePair.reasons.join(', ')}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3">
                <div className="text-[10px] font-extrabold uppercase text-emerald-800">Keep (Primary)</div>
                <div className="mt-1 font-bold">{mergePair.a.fullName}</div>
                <div className="text-slate-600">{mergePair.a.email || '—'}</div>
                <div className="text-slate-600">{mergePair.a.companyName}</div>
              </div>
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
                <div className="text-[10px] font-extrabold uppercase text-rose-800">Merge & Archive</div>
                <div className="mt-1 font-bold">{mergePair.b.fullName}</div>
                <div className="text-slate-600">{mergePair.b.email || '—'}</div>
                <div className="text-slate-600">{mergePair.b.companyName}</div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setMergePair(null)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">
                Cancel
              </button>
              <button onClick={confirmMerge} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">
                Merge Safely
              </button>
            </div>
          </div>
        ) : null}
      </GlassModal>

      {/* Create Contact Modal */}
      <GlassModal
        open={createOpen}
        title="Add New Contact"
        subtitle="Duplicate check runs automatically on email, LinkedIn URL, phone, and name+company."
        onClose={() => {
          setCreateOpen(false);
          setDupWarning(null);
        }}
      >
        <div className="space-y-3 text-xs">
          {dupWarning ? (
            <div className="rounded-xl border border-amber-500/50 bg-amber-400/20 p-3 text-amber-950">
              <div className="font-extrabold">⚠ Potential Duplicate Found</div>
              {dupWarning.map((m) => (
                <div key={m.id} className="mt-1">
                  • <strong>{m.fullName}</strong> ({m.reasons.join(', ')})
                </div>
              ))}
              <button
                onClick={() => handleCreateContact(true)}
                className="btn-primary mt-2 rounded-lg px-3 py-1.5 text-[11px] font-bold"
              >
                Create Anyway
              </button>
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name *" className="glass-input px-3 py-2 text-xs" />
            <input value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder="Role / title" className="glass-input px-3 py-2 text-xs" />
            <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company name" className="glass-input px-3 py-2 text-xs" />
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="glass-input px-3 py-2 text-xs" />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone / WhatsApp" className="glass-input px-3 py-2 text-xs" />
            <input value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="LinkedIn URL" className="glass-input px-3 py-2 text-xs" />
          </div>
          <select value={venture} onChange={(e) => setVenture(e.target.value as VentureKey)} className="glass-input w-full px-3 py-2 text-xs">
            <option value="tmpsolves">TMPSolves</option>
            <option value="mpshow">The Mradul Parmar Show</option>
            <option value="tanktotable">Tank To Table</option>
            <option value="captable">Cap Table</option>
          </select>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setCreateOpen(false)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">
              Cancel
            </button>
            <button onClick={() => handleCreateContact(false)} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">
              Save Contact
            </button>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
