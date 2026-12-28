'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { subscribeGlobalLoad } from '@/lib/loading';

/**
 * Global frosted-glass loading indicator triggered automatically by every `apiJson` call
 * (login, logout, saves, approvals, stage moves, deletes, imports, and workspace refreshes).
 */
export function GlobalLoader() {
  const [state, setState] = useState({ count: 0, label: 'Syncing...', isMutation: false });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    return subscribeGlobalLoad((next) => {
      setState(next);
    });
  }, []);

  // Small enter delay prevents flicker on instant responses while still showing fast on Supabase calls
  useEffect(() => {
    if (state.count > 0) {
      const t = setTimeout(() => setVisible(true), state.isMutation ? 40 : 120);
      return () => clearTimeout(t);
    }
    setVisible(false);
  }, [state.count, state.isMutation]);

  if (!visible || state.count === 0) return null;

  return (
    <>
      {/* Top shimmering indeterminate progress bar */}
      <div
        className="pointer-events-none fixed left-0 right-0 top-0 z-[100] h-[3px] overflow-hidden bg-white/30 backdrop-blur-sm"
        role="progressbar"
        aria-label={state.label}
      >
        <div className="loading-bar-sweep h-full w-2/5 rounded-full bg-gradient-to-r from-rose-500 via-violet-500 to-blue-600 shadow-[0_0_12px_rgba(225,29,72,0.65)]" />
      </div>

      {/* Subtle frosted-glass floating pill */}
      <div
        className="glass-modal pointer-events-none fixed bottom-5 left-5 z-[95] flex items-center gap-2.5 rounded-full border border-white/90 px-4 py-2 text-xs font-extrabold text-slate-900 shadow-lg"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-4 w-4 animate-spin text-rose-600" />
        <span>{state.label}</span>
        {state.count > 1 ? (
          <span className="rounded-full bg-rose-600/15 px-1.5 py-0.5 text-[10px] font-black text-rose-700 tabular-nums">
            {state.count}
          </span>
        ) : null}
      </div>
    </>
  );
}
