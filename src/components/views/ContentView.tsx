'use client';

import React, { useState } from 'react';
import { Mic, Plus, Video } from 'lucide-react';
import { formatDateIST } from '@/lib/constants';
import { apiJson, filterByVenture, type ToastTone, type WorkspacePayload } from '@/lib/client-types';
import type { VentureKey } from '@/lib/types';
import { GlassModal, VentureBadge } from '@/components/ui/GlassUI';

export function ContentView({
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
  const [tab, setTab] = useState<'content' | 'episodes'>('content');
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [hook, setHook] = useState('');
  const [venture, setVenture] = useState<VentureKey>(activeVenture === 'all' ? 'mpshow' : activeVenture);
  const [guestName, setGuestName] = useState('');

  const contentList = filterByVenture(data.contentItems, activeVenture);
  const episodeList =
    activeVenture === 'all'
      ? data.episodes
      : data.episodes.filter((e) => e.venture === activeVenture);
  const userName = (id: string) => data.users.find((u) => u.id === id)?.name || id;

  const triggerAction = async (kind: 'content' | 'episode', id: string, action: 'recording_complete' | 'publish') => {
    const res = await apiJson('/api/content', {
      method: 'PATCH',
      body: JSON.stringify({ kind, id, action }),
    });
    if (!res.ok) {
      onToast('Action Failed', res.error, 'rose');
      return;
    }
    onToast(
      action === 'recording_complete' ? 'Recording Complete ✓' : 'Marked Published ✓',
      action === 'recording_complete'
        ? 'Auto-created Edit & 6 Clips tasks.'
        : 'Auto-created 24h & 7d Metrics Check tasks.',
      'emerald'
    );
    await onRefresh();
  };

  const handleCreate = async () => {
    if (!title.trim()) return;
    const res = await apiJson('/api/content', {
      method: 'POST',
      body: JSON.stringify(
        tab === 'episodes'
          ? {
              kind: 'episode',
              title,
              guestName: guestName || 'Guest TBD',
              venture: venture === 'tanktotable' ? 'tanktotable' : 'mpshow',
            }
          : {
              kind: 'content',
              title,
              hook,
              venture,
            }
      ),
    });
    if (!res.ok) {
      onToast('Create Failed', res.error, 'rose');
      return;
    }
    setCreateOpen(false);
    setTitle('');
    setHook('');
    setGuestName('');
    onToast(tab === 'episodes' ? 'Episode Created' : 'Content Item Created', title, 'emerald');
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Content & Podcast Production</h1>
          <p className="text-xs font-medium text-slate-600">
            Recording Complete → auto Edit & Clips tasks • Published → auto 24h & 7d Metrics Check tasks.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setTab('content')} className={`flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold ${tab === 'content' ? 'btn-primary' : 'btn-glass'}`}>
            <Video className="h-3.5 w-3.5" /> Content ({contentList.length})
          </button>
          <button onClick={() => setTab('episodes')} className={`flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold ${tab === 'episodes' ? 'btn-primary' : 'btn-glass'}`}>
            <Mic className="h-3.5 w-3.5" /> Episodes ({episodeList.length})
          </button>
          <button onClick={() => setCreateOpen(true)} className="btn-primary flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold">
            <Plus className="h-3.5 w-3.5" /> New
          </button>
        </div>
      </div>

      {tab === 'content' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {contentList.map((c) => (
            <div key={c.id} className="glass-card p-5">
              <div className="flex items-center justify-between gap-2">
                <VentureBadge venture={c.venture} />
                <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                  {c.status}
                </span>
              </div>
              <h3 className="mt-3 text-base font-extrabold text-slate-900">{c.title}</h3>
              {c.hook ? <p className="mt-1 text-xs italic text-slate-700">&ldquo;{c.hook}&rdquo;</p> : null}
              <div className="mt-3 text-[11px] text-slate-600">
                {c.platform} • Editor: <strong>{userName(c.editorId)}</strong> • Edit Due:{' '}
                {formatDateIST(c.editDeadline)}
              </div>
              <div className="mt-2 flex flex-wrap gap-3 text-[10px] font-bold text-slate-600 tabular-nums">
                <span>Views: {c.metrics.views.toLocaleString()}</span>
                <span>Saves: {c.metrics.saves}</span>
                <span>DMs: {c.metrics.dms}</span>
                <span>Calls: {c.metrics.callsAttributed}</span>
              </div>
              <div className="mt-4 flex gap-2">
                {c.status !== 'recorded' && c.status !== 'published' ? (
                  <button
                    onClick={() => triggerAction('content', c.id, 'recording_complete')}
                    className="btn-primary flex-1 rounded-xl py-2 text-xs font-bold"
                  >
                    Recording Complete
                  </button>
                ) : null}
                {c.status !== 'published' ? (
                  <button
                    onClick={() => triggerAction('content', c.id, 'publish')}
                    className="btn-glass flex-1 rounded-xl py-2 text-xs font-bold"
                  >
                    Mark Published
                  </button>
                ) : (
                  <div className="w-full text-center text-xs font-bold text-emerald-700">
                    Published & Metrics Tasks Spawned ✓
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {episodeList.map((ep) => (
            <div key={ep.id} className="glass-card p-5">
              <div className="flex items-center justify-between gap-2">
                <VentureBadge venture={ep.venture} />
                <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                  {ep.status} • {ep.editStatus.replace('_', ' ')}
                </span>
              </div>
              <h3 className="mt-3 text-base font-extrabold text-slate-900">{ep.title}</h3>
              <div className="mt-1 text-xs text-slate-700">
                Guest: <strong>{ep.guestName}</strong> ({ep.companyName}) • {ep.venue}
              </div>
              <div className="mt-2 text-[11px] text-slate-600">
                Record: {formatDateIST(ep.recordingDate)} • Publish: {formatDateIST(ep.publishDate)} • Collab: {ep.collabStatus}
              </div>
              <div className="mt-4 flex gap-2">
                {ep.status !== 'recorded' && ep.status !== 'published' ? (
                  <button
                    onClick={() => triggerAction('episode', ep.id, 'recording_complete')}
                    className="btn-primary flex-1 rounded-xl py-2 text-xs font-bold"
                  >
                    Recording Complete
                  </button>
                ) : null}
                {ep.status !== 'published' ? (
                  <button
                    onClick={() => triggerAction('episode', ep.id, 'publish')}
                    className="btn-glass flex-1 rounded-xl py-2 text-xs font-bold"
                  >
                    Mark Published
                  </button>
                ) : (
                  <div className="w-full text-center text-xs font-bold text-emerald-700">Published ✓</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <GlassModal
        open={createOpen}
        title={tab === 'episodes' ? 'New Podcast Episode' : 'New Content Item'}
        onClose={() => setCreateOpen(false)}
      >
        <div className="space-y-3 text-xs">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title *" className="glass-input w-full px-3 py-2 text-xs" />
          <select value={venture} onChange={(e) => setVenture(e.target.value as VentureKey)} className="glass-input w-full px-3 py-2 text-xs">
            {tab === 'episodes' ? (
              <>
                <option value="mpshow">The Mradul Parmar Show</option>
                <option value="tanktotable">Tank To Table</option>
              </>
            ) : (
              <>
                <option value="tmpsolves">TMPSolves</option>
                <option value="mpshow">The Mradul Parmar Show</option>
                <option value="tanktotable">Tank To Table</option>
                <option value="captable">Cap Table</option>
              </>
            )}
          </select>
          {tab === 'episodes' ? (
            <input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Guest name *" className="glass-input w-full px-3 py-2 text-xs" />
          ) : (
            <textarea rows={3} value={hook} onChange={(e) => setHook(e.target.value)} placeholder="Opening hook..." className="glass-input w-full p-3 text-xs" />
          )}
          <div className="flex justify-end gap-2">
            <button onClick={() => setCreateOpen(false)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">Cancel</button>
            <button onClick={handleCreate} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">Create</button>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
