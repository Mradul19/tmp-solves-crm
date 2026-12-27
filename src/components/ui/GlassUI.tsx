'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { VENTURES } from '@/lib/constants';
import type { VentureKey } from '@/lib/types';
import type { ToastItem } from '@/lib/client-types';

export function VentureBadge({ venture }: { venture: VentureKey }) {
  const v = VENTURES[venture] || VENTURES.tmpsolves;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide whitespace-nowrap ${v.badgeClass}`}
    >
      {v.shortLabel}
    </span>
  );
}

export function GlassModal({
  open,
  title,
  subtitle,
  onClose,
  maxWidth = 'max-w-lg',
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`glass-modal w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl p-6`}>
        <div className="flex items-start justify-between gap-3 border-b border-white/60 pb-3">
          <div>
            <h3 className="text-base font-black text-slate-900">{title}</h3>
            {subtitle ? <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-glass rounded-lg p-1.5 text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

export function ToastStack({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: string) => void }) {
  const toneClasses: Record<ToastItem['tone'], string> = {
    rose: 'border-rose-500/50 text-rose-950',
    emerald: 'border-emerald-500/50 text-emerald-950',
    amber: 'border-amber-500/50 text-amber-950',
    blue: 'border-blue-500/50 text-blue-950',
  };
  return (
    <div className="fixed bottom-5 right-5 z-[60] flex max-w-sm flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => onDismiss(t.id)}
          className={`glass-modal cursor-pointer rounded-2xl border px-4 py-3 transition-all ${toneClasses[t.tone]}`}
        >
          <div className="text-xs font-extrabold">{t.title}</div>
          {t.subtitle ? <div className="mt-0.5 text-[11px] opacity-85">{t.subtitle}</div> : null}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="glass-panel flex flex-col items-center justify-center p-8 text-center">
      <div className="text-sm font-black text-slate-900">{title}</div>
      <p className="mt-1 max-w-md text-xs text-slate-600">{description}</p>
      {actionLabel && onAction ? (
        <button type="button" onClick={onAction} className="btn-primary mt-4 rounded-xl px-4 py-2 text-xs font-bold">
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  valueClass = 'text-slate-900',
  sublabelClass = 'text-slate-600',
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  valueClass?: string;
  sublabelClass?: string;
}) {
  return (
    <div className="glass-card p-5">
      <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">{label}</div>
      <div className={`mt-2 text-2xl font-black tabular-nums ${valueClass}`}>{value}</div>
      {sublabel ? <div className={`mt-1 text-[11px] font-semibold ${sublabelClass}`}>{sublabel}</div> : null}
    </div>
  );
}
