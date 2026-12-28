'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { subscribeGlobalLoad } from '@/lib/loading';

/**
 * Centered frosted-glass loading overlay + top shimmering progress bar.
 * Automatically triggered by every `apiJson` call (login, logout, saves,
 * approvals, stage moves, deletes, imports, and workspace refreshes).
 */
export function GlobalLoader() {
  const [state, setState] = useState({ count: 0, label: 'Syncing...', isMutation: false });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    return subscribeGlobalLoad((next) => {
      setState(next);
    });
  }, []);

  useEffect(() => {
    if (state.count > 0) {
      // Show immediately for user actions (mutations); tiny grace period for background reads
      if (state.isMutation) {
        setVisible(true);
        return;
      }
      const t = setTimeout(() => setVisible(true), 120);
      return () => clearTimeout(t);
    }
    setVisible(false);
  }, [state.count, state.isMutation]);

  if (!visible || state.count === 0) return null;

  return (
    <>
      {/* Top shimmering progress bar */}
      <div
        className="pointer-events-none fixed left-0 right-0 top-0 z-[110] h-1 overflow-hidden bg-white/40 backdrop-blur-sm"
        role="progressbar"
        aria-label={state.label}
      >
        <div className="loading-bar-sweep h-full w-2/5 rounded-full bg-gradient-to-r from-rose-500 via-violet-500 to-blue-600 shadow-[0_0_16px_rgba(225,29,72,0.75)]" />
      </div>

      {/* Prominent centered frosted-glass overlay */}
      <div
        className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-900/20 p-4 backdrop-blur-[3px] transition-opacity"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <div className="glass-modal flex min-w-[230px] flex-col items-center gap-3 rounded-3xl border border-white/95 px-8 py-6 text-center shadow-[0_28px_70px_-14px_rgba(15,23,42,0.35)]">
          <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500/15 via-violet-500/15 to-blue-500/15 ring-1 ring-white/80">
            <Loader2 className="h-7 w-7 animate-spin text-rose-600" strokeWidth={2.5} />
          </div>
          <div>
            <div className="text-sm font-black tracking-tight text-slate-900">{state.label}</div>
            <div className="mt-0.5 text-[11px] font-semibold text-slate-600">
              Please wait a moment…
            </div>
          </div>
          <div className="h-1.5 w-36 overflow-hidden rounded-full bg-slate-900/10">
            <div className="loading-bar-sweep h-full w-1/2 rounded-full bg-gradient-to-r from-rose-500 via-violet-500 to-blue-600" />
          </div>
        </div>
      </div>
    </>
  );
}
