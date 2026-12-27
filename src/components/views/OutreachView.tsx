'use client';

import React, { useMemo, useState } from 'react';
import { CheckCheck, ExternalLink, MessageSquareReply, ShieldAlert, Upload } from 'lucide-react';
import {
  apiJson,
  clientHasPerm,
  filterByVenture,
  type ToastTone,
  type WorkspacePayload,
} from '@/lib/client-types';
import type { VentureKey } from '@/lib/types';
import { EmptyState, GlassModal, VentureBadge } from '@/components/ui/GlassUI';

export function OutreachView({
  data,
  activeVenture,
  selectedDraftId,
  onSelectDraft,
  onRefresh,
  onToast,
}: {
  data: WorkspacePayload;
  activeVenture: 'all' | VentureKey;
  selectedDraftId: string;
  onSelectDraft: (id: string) => void;
  onRefresh: () => Promise<void>;
  onToast: (title: string, subtitle?: string, tone?: ToastTone) => void;
}) {
  const canApprove = clientHasPerm(data.currentUser, 'approve_outreach');
  const drafts = useMemo(() => filterByVenture(data.outreachDrafts, activeVenture), [data.outreachDrafts, activeVenture]);
  const selected = drafts.find((d) => d.id === selectedDraftId) || drafts[0];

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [editSubject, setEditSubject] = useState<string>('');
  const [editBody, setEditBody] = useState<string>('');
  const [editingId, setEditingId] = useState<string>('');

  const [importOpen, setImportOpen] = useState(false);
  const [importMode, setImportMode] = useState<'json' | 'csv'>('json');
  const [importText, setImportText] = useState(
    JSON.stringify(
      {
        items: [
          {
            fullName: 'Aarav Mehta (Demo)',
            roleTitle: 'Founder',
            companyName: 'Solstice Penthouse Group',
            location: 'Dubai, UAE',
            email: 'aarav@solstice-demo.invalid',
            venture: 'tmpsolves',
            channel: 'linkedin',
            campaignName: 'UAE Luxury Developers — Batch 5',
            leadScore: 91,
            qualificationReason: 'Launched AED 280M tower, zero founder video content.',
            sourceLabel: 'Research Agent Output (Demo)',
            sourceUrl: 'https://example.com/solstice-demo',
            trigger: 'Announced Phase 2 penthouse collection in Business Bay.',
            weakPoint: 'No WhatsApp auto-qualification on website inquiries.',
            subject: 'Business Bay launch — quick founder trust idea',
            body: 'Aarav — congrats on the Phase 2 launch. Recorded a 2-minute teardown of how founder video + instant WhatsApp qualification could lift buyer bookings.',
            proofClaim: 'Founder Launch Sprint Framework',
            proofVerified: false,
            permissionRecorded: false,
          },
        ],
      },
      null,
      2
    )
  );
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyStatus, setReplyStatus] = useState<'replied' | 'positive' | 'objection' | 'opted_out'>('positive');
  const [replySummary, setReplySummary] = useState('');

  if (selected && selected.id !== editingId) {
    setEditingId(selected.id);
    setEditSubject(selected.subject);
    setEditBody(selected.body);
  }

  const filtered = drafts.filter((d) => (statusFilter === 'all' ? true : d.status === statusFilter));
  const selectedContact = selected ? data.contacts.find((c) => c.id === selected.contactId) : undefined;
  const isSuppressed = Boolean(
    selectedContact?.doNotContact ||
      (selected &&
        data.suppressions.some(
          (s) =>
            s.contactId === selected.contactId ||
            (selectedContact?.email && s.identifier.toLowerCase() === selectedContact.email.toLowerCase())
        ))
  );

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const runAction = async (
    action: 'approve' | 'edit_approve' | 'reject' | 'park' | 'mark_sent',
    id: string
  ) => {
    const res = await apiJson('/api/outreach', {
      method: 'PATCH',
      body: JSON.stringify({
        action,
        id,
        subject: editSubject,
        bodyText: editBody,
      }),
    });
    if (!res.ok) {
      onToast('Action Blocked', res.error, 'rose');
      return;
    }
    onToast(
      action === 'mark_sent' ? 'Marked Sent + Follow-up Created' : `Draft updated (${action})`,
      selected?.contactName,
      action === 'reject' ? 'amber' : 'emerald'
    );
    await onRefresh();
  };

  const handleBulkApprove = async () => {
    if (checkedIds.length === 0) {
      onToast('Select drafts first', 'Check one or more drafts in the queue.', 'amber');
      return;
    }
    const res = await apiJson<{ approved: number; blocked: number }>('/api/outreach', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'bulk_approve', ids: checkedIds }),
    });
    if (!res.ok) {
      onToast('Bulk Approve Blocked', res.error, 'rose');
      return;
    }
    setCheckedIds([]);
    onToast(
      `Bulk Approved ${res.data.approved} Draft(s)`,
      res.data.blocked ? `${res.data.blocked} blocked due to DNC suppression.` : 'Ready to Mark Sent.',
      'emerald'
    );
    await onRefresh();
  };

  const handleImport = async () => {
    const res =
      importMode === 'csv'
        ? await apiJson<{ job: { importedCount: number; skippedCount: number; warnings: string[] } }>(
            '/api/outreach/import',
            {
              method: 'POST',
              body: JSON.stringify({ csv: importText, fileName: 'ui_import.csv' }),
            }
          )
        : await apiJson<{ job: { importedCount: number; skippedCount: number; warnings: string[] } }>(
            '/api/outreach/import',
            {
              method: 'POST',
              body: importText,
            }
          );

    if (!res.ok) {
      onToast('Import Failed', res.error, 'rose');
      return;
    }
    setImportOpen(false);
    onToast(
      `Imported ${res.data.job.importedCount} Draft(s)`,
      res.data.job.warnings[0] || `${res.data.job.skippedCount} skipped`,
      res.data.job.importedCount > 0 ? 'emerald' : 'amber'
    );
    await onRefresh();
  };

  const handleRecordReply = async () => {
    if (!selected || !replySummary.trim()) {
      onToast('Enter reply summary', '', 'amber');
      return;
    }
    const res = await apiJson('/api/outreach', {
      method: 'PATCH',
      body: JSON.stringify({
        action: 'record_reply',
        id: selected.id,
        replyStatus,
        replySummary,
      }),
    });
    if (!res.ok) {
      onToast('Failed to log reply', res.error, 'rose');
      return;
    }
    setReplyOpen(false);
    setReplySummary('');
    onToast(
      replyStatus === 'opted_out' ? 'Contact Suppressed (Opt-Out)' : 'Reply Logged + Urgent Task Created',
      selected.contactName,
      replyStatus === 'opted_out' ? 'rose' : 'emerald'
    );
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Outreach & Approval Inbox</h1>
          <p className="text-xs font-medium text-slate-600">
            Hard Rules enforced on server: No send without explicit approval • DNC blocked • Duplicate campaign outreach skipped • Unverified proof flagged.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setImportOpen(true)} className="btn-glass flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold">
            <Upload className="h-3.5 w-3.5" /> Import CSV / JSON
          </button>
          <button
            onClick={handleBulkApprove}
            disabled={!canApprove}
            className="btn-primary flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
          >
            <CheckCheck className="h-3.5 w-3.5" /> Bulk Approve ({checkedIds.length})
          </button>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {['all', 'pending', 'approved', 'edited_approved', 'parked', 'rejected', 'sent'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-3 py-1 text-[11px] font-bold capitalize transition ${
              statusFilter === st ? 'btn-primary' : 'btn-glass'
            }`}
          >
            {st.replace('_', ' ')} ({st === 'all' ? drafts.length : drafts.filter((d) => d.status === st).length})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No outreach drafts in this view"
          description="Import a researched founder batch via CSV, JSON, or the research agent API endpoint (/api/outreach/import)."
          actionLabel="Import Research Batch"
          onAction={() => setImportOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Queue */}
          <div className="glass-panel space-y-2.5 p-4 lg:col-span-5 max-h-[75vh] overflow-y-auto">
            {filtered.map((d) => (
              <div
                key={d.id}
                onClick={() => onSelectDraft(d.id)}
                className={`glass-card cursor-pointer p-3.5 ${
                  selected?.id === d.id ? 'ring-2 ring-rose-500/70' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={checkedIds.includes(d.id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => toggleCheck(d.id)}
                    className="mt-1 h-4 w-4 accent-rose-600"
                    aria-label={`Select draft for ${d.contactName}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-slate-900">{d.contactName}</span>
                      <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[11px] font-black text-emerald-900 tabular-nums">
                        {d.leadScore}
                      </span>
                    </div>
                    <div className="truncate text-xs text-slate-600">
                      {d.companyName} • {d.location || d.channel.toUpperCase()}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <VentureBadge venture={d.venture} />
                      <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-800">
                        {d.status.replace('_', ' ')}
                      </span>
                      <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-800">
                        {d.channel}
                      </span>
                      {d.replyStatus !== 'none' ? (
                        <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-violet-900">
                          {d.replyStatus}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Right Review Pane */}
          <div className="glass-panel p-5 lg:col-span-7">
            {selected ? (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/60 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-black text-slate-900">{selected.contactName}</h2>
                      <VentureBadge venture={selected.venture} />
                    </div>
                    <div className="text-xs text-slate-600">
                      {selected.roleTitle} • {selected.companyName} • Step {selected.sequenceStep} ({selected.campaignName})
                    </div>
                  </div>
                  {selected.sourceUrl ? (
                    <a
                      href={selected.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 underline"
                    >
                      {selected.sourceLabel} <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>

                {isSuppressed ? (
                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-600/40 bg-rose-600/20 p-3 text-xs font-extrabold text-rose-950">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    BLOCKED: This contact is suppressed / Do-Not-Contact. Outreach cannot be approved or sent.
                  </div>
                ) : null}

                <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div className="rounded-xl border border-white/80 bg-white/55 p-3">
                    <div className="text-[10px] font-extrabold uppercase text-rose-600">Personalisation Trigger</div>
                    <p className="mt-1 text-slate-800">{selected.trigger}</p>
                  </div>
                  <div className="rounded-xl border border-white/80 bg-white/55 p-3">
                    <div className="text-[10px] font-extrabold uppercase text-amber-700">Observed Weak Point</div>
                    <p className="mt-1 text-slate-800">{selected.weakPoint}</p>
                  </div>
                </div>

                {selected.proofClaim ? (
                  <div className="mt-3">
                    {selected.proofVerified && selected.permissionRecorded ? (
                      <span className="inline-flex rounded-full border border-emerald-500/35 bg-emerald-500/20 px-3 py-1 text-[11px] font-bold text-emerald-900">
                        ✓ Verified Proof & Permission Recorded: {selected.proofClaim}
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full border border-rose-500/35 bg-rose-500/20 px-3 py-1 text-[11px] font-extrabold text-rose-900">
                        ⚠ Unverified Proof Claim (Permission Missing): {selected.proofClaim}
                      </span>
                    )}
                  </div>
                ) : null}

                <div className="mt-4 space-y-3">
                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                      Subject / Hook
                    </label>
                    <input
                      type="text"
                      value={editSubject}
                      onChange={(e) => setEditSubject(e.target.value)}
                      className="glass-input mt-1 w-full px-3.5 py-2 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                      Message Body
                    </label>
                    <textarea
                      rows={6}
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                      className="glass-input mt-1 w-full p-3.5 text-xs leading-relaxed"
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/60 pt-4">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => runAction('edit_approve', selected.id)}
                      disabled={!canApprove || isSuppressed || selected.status === 'sent'}
                      className="btn-primary rounded-xl px-4 py-2 text-xs font-bold"
                    >
                      Edit & Approve
                    </button>
                    <button
                      onClick={() => runAction('park', selected.id)}
                      disabled={!canApprove || selected.status === 'sent'}
                      className="btn-glass rounded-xl px-3 py-2 text-xs font-bold"
                    >
                      Park
                    </button>
                    <button
                      onClick={() => runAction('reject', selected.id)}
                      disabled={!canApprove || selected.status === 'sent'}
                      className="btn-glass rounded-xl px-3 py-2 text-xs font-bold text-rose-700"
                    >
                      Reject
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {selected.status === 'sent' ? (
                      <button
                        onClick={() => setReplyOpen(true)}
                        className="btn-glass flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-violet-800"
                      >
                        <MessageSquareReply className="h-3.5 w-3.5" /> Record Reply
                      </button>
                    ) : null}
                    <button
                      onClick={() => runAction('mark_sent', selected.id)}
                      disabled={
                        (selected.status !== 'approved' && selected.status !== 'edited_approved') || isSuppressed
                      }
                      className="btn-primary rounded-xl px-4 py-2 text-xs font-bold"
                    >
                      Mark Sent →
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Import Modal */}
      <GlassModal
        open={importOpen}
        title="Import Researched Leads & Drafts"
        subtitle="Also exposed as server API: POST /api/outreach/import (header x-api-key for Claude / research agents)"
        onClose={() => setImportOpen(false)}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-3">
          <div className="flex gap-2">
            <button
              onClick={() => setImportMode('json')}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${importMode === 'json' ? 'btn-primary' : 'btn-glass'}`}
            >
              JSON Payload
            </button>
            <button
              onClick={() => {
                setImportMode('csv');
                setImportText(
                  'fullName,roleTitle,companyName,location,email,venture,channel,campaignName,leadScore,sourceLabel,sourceUrl,trigger,weakPoint,subject,body\n"Maya Kapoor (Demo)","Founder","Luxe Villas DXB","Dubai, UAE","maya@luxevillas.demo","tmpsolves","linkedin","Batch 5",90,"Press","https://example.com","New waterfront launch","No founder reels","Quick idea","Hi Maya, loved the new launch — open to a 2-min teardown?"'
                );
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${importMode === 'csv' ? 'btn-primary' : 'btn-glass'}`}
            >
              CSV Paste
            </button>
          </div>
          <textarea
            rows={12}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            className="glass-input w-full p-3 font-mono text-[11px]"
          />
          <div className="flex justify-end gap-2">
            <button onClick={() => setImportOpen(false)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">
              Cancel
            </button>
            <button onClick={handleImport} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">
              Run Import
            </button>
          </div>
        </div>
      </GlassModal>

      {/* Record Reply Modal */}
      <GlassModal
        open={replyOpen}
        title="Record Outreach Reply"
        subtitle="Automatically creates an urgent action task for Mradul (or suppresses contact if Opted Out)."
        onClose={() => setReplyOpen(false)}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="font-bold uppercase text-slate-600">Reply Classification</label>
            <select
              value={replyStatus}
              onChange={(e) => setReplyStatus(e.target.value as typeof replyStatus)}
              className="glass-input mt-1 w-full px-3 py-2 text-xs font-bold"
            >
              <option value="positive">Positive / Interested</option>
              <option value="replied">Neutral Reply</option>
              <option value="objection">Objection / Question</option>
              <option value="opted_out">Opted Out (Auto-Suppress DNC)</option>
            </select>
          </div>
          <div>
            <label className="font-bold uppercase text-slate-600">Reply Summary</label>
            <textarea
              rows={4}
              value={replySummary}
              onChange={(e) => setReplySummary(e.target.value)}
              placeholder="Paste exact reply or summary..."
              className="glass-input mt-1 w-full p-3 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setReplyOpen(false)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">
              Cancel
            </button>
            <button onClick={handleRecordReply} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">
              Save Reply
            </button>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
