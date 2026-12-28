'use client';

import React, { useState } from 'react';
import { CalendarDays, List, Plus } from 'lucide-react';
import { formatDateIST, formatDateTimeIST } from '@/lib/constants';
import { apiJson, filterByVenture, type ToastTone, type WorkspacePayload } from '@/lib/client-types';
import type { Meeting, VentureKey } from '@/lib/types';
import { GlassModal, VentureBadge } from '@/components/ui/GlassUI';

export function MeetingsView({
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
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [bookOpen, setBookOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [venture, setVenture] = useState<VentureKey>(activeVenture === 'all' ? 'tmpsolves' : activeVenture);
  const [meetingType, setMeetingType] = useState<Meeting['meetingType']>('sales_call');
  const [contactId, setContactId] = useState(data.contacts[0]?.id || '');
  const [startTime, setStartTime] = useState(() => new Date(Date.now() + 2 * 3600000).toISOString().slice(0, 16));
  const [prepNotes, setPrepNotes] = useState('');

  const [doneTarget, setDoneTarget] = useState<Meeting | null>(null);
  const [outcome, setOutcome] = useState('');
  const [nextAction, setNextAction] = useState('');

  const list = filterByVenture(data.meetings, activeVenture);
  const userName = (id: string) => data.users.find((u) => u.id === id)?.name || id;

  const handleBook = async () => {
    if (!title.trim()) {
      onToast('Meeting Title Required', '', 'amber');
      return;
    }
    const contact = data.contacts.find((c) => c.id === contactId);
    const res = await apiJson('/api/meetings', {
      method: 'POST',
      body: JSON.stringify({
        title,
        venture,
        meetingType,
        contactId: contact?.id,
        contactName: contact?.fullName || 'TBD Contact',
        companyName: contact?.companyName || '',
        startTime: new Date(startTime).toISOString(),
        prepNotes,
      }),
    });
    if (!res.ok) {
      onToast('Booking Failed', res.error, 'rose');
      return;
    }
    setBookOpen(false);
    setTitle('');
    setPrepNotes('');
    onToast(
      'Meeting Booked ✓',
      meetingType === 'sales_call' || meetingType === 'closing' || meetingType === 'discovery'
        ? 'Prep Task auto-created for Mradul.'
        : 'Added to calendar.',
      'emerald'
    );
    await onRefresh();
  };

  const handleComplete = async () => {
    if (!doneTarget) return;
    const res = await apiJson('/api/meetings', {
      method: 'PATCH',
      body: JSON.stringify({
        id: doneTarget.id,
        status: 'done',
        outcome,
        nextAction,
      }),
    });
    if (!res.ok) {
      onToast('Cannot Mark Done', res.error, 'rose');
      return;
    }
    setDoneTarget(null);
    setOutcome('');
    setNextAction('');
    onToast('Call Logged ✓', doneTarget.title, 'emerald');
    await onRefresh();
  };

  // Group meetings by IST date for calendar view
  const grouped = list.reduce<Record<string, Meeting[]>>((acc, m) => {
    const day = formatDateIST(m.startTime);
    acc[day] = acc[day] || [];
    acc[day].push(m);
    return acc;
  }, {});

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Meetings & Closing Calls</h1>
          <p className="text-xs font-medium text-slate-600">
            Booking a sales call auto-creates a Prep Task for Mradul. Marking Done requires Outcome + Next Action.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setView('list')} className={`flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold ${view === 'list' ? 'btn-primary' : 'btn-glass'}`}>
            <List className="h-3.5 w-3.5" /> List
          </button>
          <button onClick={() => setView('calendar')} className={`flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold ${view === 'calendar' ? 'btn-primary' : 'btn-glass'}`}>
            <CalendarDays className="h-3.5 w-3.5" /> Calendar
          </button>
          <button onClick={() => setBookOpen(true)} className="btn-primary flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold">
            <Plus className="h-3.5 w-3.5" /> Book Call
          </button>
        </div>
      </div>

      {view === 'list' ? (
        <div className="space-y-3">
          {list.map((m) => (
            <div key={m.id} className="glass-card flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <VentureBadge venture={m.venture} />
                  <span className="text-xs font-bold text-slate-700">{formatDateTimeIST(m.startTime)}</span>
                  <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                    {m.meetingType.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-base font-extrabold text-slate-900">{m.title}</div>
                <div className="text-xs text-slate-600">
                  {m.contactName} {m.companyName ? `(${m.companyName})` : ''} • Owner: {userName(m.ownerId)} • {m.location}
                </div>
                {m.prepNotes ? <div className="text-[11px] text-slate-700">Prep: {m.prepNotes}</div> : null}
                {m.outcome ? (
                  <div className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-500/15 p-2 text-xs text-emerald-950">
                    <strong>Outcome:</strong> {m.outcome} • <strong>Next:</strong> {m.nextAction}
                  </div>
                ) : null}
              </div>
              <div className="shrink-0">
                {m.status !== 'done' ? (
                  <button
                    onClick={() => setDoneTarget(m)}
                    className="btn-primary rounded-xl px-4 py-2 text-xs font-bold"
                  >
                    Mark Done
                  </button>
                ) : (
                  <span className="text-xs font-bold text-emerald-700">Logged ✓</span>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Object.entries(grouped).map(([day, items]) => (
            <div key={day} className="glass-panel p-4">
              <div className="border-b border-white/60 pb-2 text-xs font-black uppercase text-rose-700">{day}</div>
              <div className="mt-3 space-y-2.5 text-xs">
                {items.map((m) => (
                  <div key={m.id} className="rounded-xl bg-white/60 p-3">
                    <div className="font-bold">{m.title}</div>
                    <div className="text-[11px] text-slate-600">{formatDateTimeIST(m.startTime)} • {m.contactName}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Book Meeting Modal */}
      <GlassModal open={bookOpen} title="Book Meeting / Sales Call" onClose={() => setBookOpen(false)}>
        <div className="space-y-3 text-xs">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Meeting title *" className="glass-input w-full px-3 py-2 text-xs" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select value={venture} onChange={(e) => setVenture(e.target.value as VentureKey)} className="glass-input px-3 py-2 text-xs">
              <option value="tmpsolves">TMPSolves</option>
              <option value="mpshow">The Mradul Parmar Show</option>
              <option value="tanktotable">Tank To Table</option>
              <option value="captable">25th Hour</option>
            </select>
            <select value={meetingType} onChange={(e) => setMeetingType(e.target.value as Meeting['meetingType'])} className="glass-input px-3 py-2 text-xs">
              <option value="sales_call">Sales Call (auto-prep)</option>
              <option value="closing">Closing Call (auto-prep)</option>
              <option value="discovery">Discovery Call (auto-prep)</option>
              <option value="guest_prep">Guest Prep</option>
              <option value="client_review">Client Review</option>
              <option value="internal">Internal Sync</option>
            </select>
          </div>
          <select value={contactId} onChange={(e) => setContactId(e.target.value)} className="glass-input w-full px-3 py-2 text-xs">
            {data.contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName} — {c.companyName}
              </option>
            ))}
          </select>
          <input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="glass-input w-full px-3 py-2 text-xs" />
          <textarea rows={2} value={prepNotes} onChange={(e) => setPrepNotes(e.target.value)} placeholder="Preparation notes..." className="glass-input w-full p-3 text-xs" />
          <div className="flex justify-end gap-2">
            <button onClick={() => setBookOpen(false)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">Cancel</button>
            <button onClick={handleBook} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">Book Call</button>
          </div>
        </div>
      </GlassModal>

      {/* Mark Done Modal */}
      <GlassModal open={Boolean(doneTarget)} title="Complete Call — Outcome Required" subtitle={doneTarget?.title} onClose={() => setDoneTarget(null)}>
        <div className="space-y-3 text-xs">
          <input value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Call Outcome *" className="glass-input w-full px-3 py-2 text-xs" />
          <input value={nextAction} onChange={(e) => setNextAction(e.target.value)} placeholder="Mandatory Next Action *" className="glass-input w-full px-3 py-2 text-xs" />
          <div className="flex justify-end gap-2">
            <button onClick={() => setDoneTarget(null)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">Cancel</button>
            <button onClick={handleComplete} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">Save Outcome</button>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
