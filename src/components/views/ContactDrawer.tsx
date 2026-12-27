'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { formatDateTimeIST } from '@/lib/constants';
import { apiJson, type ToastTone, type WorkspacePayload } from '@/lib/client-types';
import { VentureBadge } from '@/components/ui/GlassUI';

export function ContactDrawer({
  contactId,
  data,
  onClose,
  onRefresh,
  onToast,
}: {
  contactId: string | null;
  data: WorkspacePayload;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onToast: (title: string, subtitle?: string, tone?: ToastTone) => void;
}) {
  const [note, setNote] = useState('');
  const [channel, setChannel] = useState<'call' | 'whatsapp' | 'linkedin' | 'email' | 'meeting'>('call');
  const contact = contactId ? data.contacts.find((c) => c.id === contactId) : undefined;
  if (!contact) return null;

  const timeline = data.activities.filter((a) => a.contactId === contact.id);
  const relatedDeals = data.opportunities.filter((o) => o.contactId === contact.id);
  const relatedTasks = data.tasks.filter((t) => t.linkedType === 'contact' && t.linkedId === contact.id);

  const toggleDNC = async () => {
    const res = await apiJson('/api/contacts', {
      method: 'PATCH',
      body: JSON.stringify({
        id: contact.id,
        doNotContact: !contact.doNotContact,
        dncReason: !contact.doNotContact ? 'Marked DNC from 360° drawer' : undefined,
      }),
    });
    if (!res.ok) {
      onToast('Update Failed', res.error, 'rose');
      return;
    }
    onToast(
      !contact.doNotContact ? 'Contact Suppressed (DNC)' : 'Contact Re-enabled',
      !contact.doNotContact ? 'Future outreach tasks auto-cancelled.' : contact.fullName,
      !contact.doNotContact ? 'rose' : 'emerald'
    );
    await onRefresh();
  };

  const logActivity = async () => {
    if (!note.trim()) return;
    const res = await apiJson('/api/contacts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'log_activity',
        contactId: contact.id,
        venture: contact.ventures[0] || 'tmpsolves',
        channel,
        type: channel === 'call' ? 'call' : channel === 'meeting' ? 'meeting' : 'message',
        summary: note,
      }),
    });
    if (!res.ok) {
      onToast('Failed to Log Activity', res.error, 'rose');
      return;
    }
    setNote('');
    onToast('Activity Logged ✓', contact.fullName, 'emerald');
    await onRefresh();
  };

  return (
    <>
      <div className="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-sm" onClick={onClose} />
      <aside className="glass-modal fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col overflow-y-auto p-6">
        <div className="flex items-start justify-between gap-3 border-b border-white/60 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-black text-slate-900">{contact.fullName}</h2>
              {contact.ventures.map((v) => (
                <VentureBadge key={v} venture={v} />
              ))}
            </div>
            <div className="mt-0.5 text-xs text-slate-600">
              {contact.roleTitle} • {contact.companyName} {contact.city ? `(${contact.city}, ${contact.country})` : ''}
            </div>
            <div className="mt-1 text-[11px] font-medium text-slate-600">
              {contact.email || 'No email'} {contact.whatsapp ? `• WA: ${contact.whatsapp}` : ''}
            </div>
          </div>
          <button onClick={onClose} className="btn-glass rounded-lg p-1.5" aria-label="Close drawer">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* DNC Toggle */}
        <div className="mt-4 flex items-center justify-between rounded-xl border border-white/75 bg-white/55 p-3 text-xs">
          <span className="font-bold text-slate-800">Do-Not-Contact / Suppression</span>
          <button
            onClick={toggleDNC}
            className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
              contact.doNotContact ? 'bg-rose-600 text-white' : 'bg-emerald-500/20 text-emerald-900'
            }`}
          >
            {contact.doNotContact ? 'SUPPRESSED (Click to Re-enable)' : 'Active — Click to Suppress'}
          </button>
        </div>

        {/* Research Context */}
        {(contact.trigger || contact.weakPoint) ? (
          <div className="mt-3 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-white/75 bg-white/50 p-3">
              <div className="text-[10px] font-extrabold uppercase text-rose-600">Trigger</div>
              <p className="mt-1">{contact.trigger || '—'}</p>
            </div>
            <div className="rounded-xl border border-white/75 bg-white/50 p-3">
              <div className="text-[10px] font-extrabold uppercase text-amber-700">Weak Point</div>
              <p className="mt-1">{contact.weakPoint || '—'}</p>
            </div>
          </div>
        ) : null}

        {/* Quick Log Activity */}
        <div className="mt-4 rounded-xl border border-white/75 bg-white/50 p-3 text-xs">
          <div className="text-[10px] font-extrabold uppercase text-slate-600">Log Pitch / Conversation / Note</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as typeof channel)}
              className="glass-input px-2.5 py-1.5 text-xs font-bold"
            >
              <option value="call">Call</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="linkedin">LinkedIn</option>
              <option value="email">Email</option>
              <option value="meeting">Meeting</option>
            </select>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Summary, reply, or next action..."
              className="glass-input flex-1 px-3 py-1.5 text-xs"
            />
            <button onClick={logActivity} className="btn-primary rounded-xl px-3.5 py-1.5 text-xs font-bold">
              Log
            </button>
          </div>
        </div>

        {/* Linked Deals & Tasks */}
        {(relatedDeals.length > 0 || relatedTasks.length > 0) ? (
          <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-white/75 bg-white/45 p-3">
              <div className="text-[10px] font-extrabold uppercase text-slate-600">
                Linked Deals ({relatedDeals.length})
              </div>
              {relatedDeals.map((d) => (
                <div key={d.id} className="mt-1.5 font-bold text-slate-900">
                  {d.title} <span className="font-normal text-slate-600">({d.stage})</span>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-white/75 bg-white/45 p-3">
              <div className="text-[10px] font-extrabold uppercase text-slate-600">
                Linked Tasks ({relatedTasks.length})
              </div>
              {relatedTasks.map((t) => (
                <div key={t.id} className="mt-1.5 font-bold text-slate-900">
                  {t.title} <span className="font-normal text-slate-600">({t.status})</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* 360° Timeline */}
        <div className="mt-5">
          <div className="text-xs font-black uppercase tracking-wider text-rose-600">
            360° Activity Timeline ({timeline.length})
          </div>
          <div className="mt-3 space-y-3 border-l-2 border-rose-500/35 pl-4">
            {timeline.map((ev) => (
              <div key={ev.id} className="glass-card p-3 text-xs">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-500">
                  <span className="text-rose-600">
                    {ev.type} • {ev.channel}
                  </span>
                  <span>{formatDateTimeIST(ev.occurredAt)}</span>
                </div>
                <p className="mt-1 text-slate-800">{ev.summary}</p>
                {ev.nextAction ? (
                  <div className="mt-1 text-[10px] font-bold text-emerald-800">Next: {ev.nextAction}</div>
                ) : null}
              </div>
            ))}
            {timeline.length === 0 ? (
              <div className="text-xs text-slate-500">No activities recorded yet.</div>
            ) : null}
          </div>
        </div>
      </aside>
    </>
  );
}
