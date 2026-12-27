'use client';

import React, { useState } from 'react';
import { BellRing, Play } from 'lucide-react';
import { formatDateTimeIST } from '@/lib/constants';
import { apiJson, clientHasPerm, type ToastTone, type WorkspacePayload } from '@/lib/client-types';

export function WhatsAppView({
  data,
  onRefresh,
  onToast,
}: {
  data: WorkspacePayload;
  onRefresh: () => Promise<void>;
  onToast: (title: string, subtitle?: string, tone?: ToastTone) => void;
}) {
  const canManage = clientHasPerm(data.currentUser, 'manage_settings');
  const [recipientId, setRecipientId] = useState(data.currentUser.id);
  const [busy, setBusy] = useState(false);

  const sendTest = async () => {
    setBusy(true);
    const res = await apiJson<{ delivery: { status: string; provider: string } }>('/api/whatsapp', {
      method: 'POST',
      body: JSON.stringify({ action: 'send_test', recipientUserId: recipientId }),
    });
    setBusy(false);
    if (!res.ok) {
      onToast('Test Reminder Failed', res.error, 'rose');
      return;
    }
    onToast(
      `Test WhatsApp: ${res.data.delivery.status.toUpperCase()}`,
      `Provider: ${res.data.delivery.provider}`,
      res.data.delivery.status === 'delivered' ? 'emerald' : 'amber'
    );
    await onRefresh();
  };

  const runScheduler = async () => {
    setBusy(true);
    const res = await apiJson<{ sent: number; deduplicated: number; skipped: number }>('/api/whatsapp', {
      method: 'POST',
      body: JSON.stringify({ action: 'run_scheduler' }),
    });
    setBusy(false);
    if (!res.ok) {
      onToast('Scheduler Failed', res.error, 'rose');
      return;
    }
    onToast(
      'Scheduler Tick Complete',
      `${res.data.sent} delivered, ${res.data.deduplicated} deduplicated, ${res.data.skipped} skipped`,
      'emerald'
    );
    await onRefresh();
  };

  const toggleRule = async (ruleId: string, enabled: boolean) => {
    const res = await apiJson('/api/whatsapp', {
      method: 'POST',
      body: JSON.stringify({ action: 'toggle_rule', ruleId, enabled }),
    });
    if (!res.ok) {
      onToast('Rule Update Denied', res.error, 'rose');
      return;
    }
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">WhatsApp Reminders & Automations</h1>
          <p className="text-xs font-medium text-slate-600">
            Provider: <strong className="uppercase">{data.providers.whatsapp}</strong> • Quiet Hours:{' '}
            {data.settings.quietHoursStart}–{data.settings.quietHoursEnd} ({data.settings.defaultTimezone}) • Deduplicated
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={recipientId}
            onChange={(e) => setRecipientId(e.target.value)}
            className="glass-input px-3 py-2 text-xs font-bold"
          >
            {data.users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.whatsappNumber || 'No number'})
              </option>
            ))}
          </select>
          <button
            disabled={busy}
            onClick={sendTest}
            className="btn-primary flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
          >
            <BellRing className="h-3.5 w-3.5" /> Test Reminder
          </button>
          <button
            disabled={busy}
            onClick={runScheduler}
            className="btn-glass flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
          >
            <Play className="h-3.5 w-3.5" /> Run Scheduler
          </button>
        </div>
      </div>

      {/* 9 Reminder Rules */}
      <div className="glass-panel p-5">
        <div className="text-xs font-black uppercase tracking-wider text-slate-800">
          Reminder Rules (Official WhatsApp Business Cloud API Templates)
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {data.whatsappRules.map((rule) => (
            <div key={rule.id} className="glass-card flex flex-col justify-between p-3.5 text-xs">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="font-extrabold text-slate-900">{rule.label}</div>
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    disabled={!canManage}
                    onChange={(e) => toggleRule(rule.id, e.target.checked)}
                    className="h-4 w-4 accent-rose-600"
                    aria-label={`Toggle ${rule.label}`}
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-600">{rule.description}</p>
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] font-bold text-slate-500">
                <span>{rule.scheduleLabel}</span>
                <code className="rounded bg-white/70 px-1.5 py-0.5 text-[9px]">{rule.templateName}</code>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Delivery Log */}
      <div className="glass-panel overflow-x-auto p-4">
        <div className="mb-2 text-xs font-black uppercase tracking-wider text-slate-800">
          WhatsApp Delivery Log ({data.notificationDeliveries.length})
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/60 text-[10px] uppercase text-slate-600">
            <tr>
              <th className="p-3">Time</th>
              <th className="p-3">Recipient</th>
              <th className="p-3">Rule</th>
              <th className="p-3">Message</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/40">
            {data.notificationDeliveries.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap p-3 text-slate-600">{formatDateTimeIST(l.createdAt)}</td>
                <td className="p-3">
                  <div className="font-bold">{l.recipientName}</div>
                  <div className="text-[10px] text-slate-500">{l.recipientPhone}</div>
                </td>
                <td className="p-3 font-semibold text-rose-700">{l.ruleLabel}</td>
                <td className="p-3">{l.message}</td>
                <td className="p-3">
                  <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-800">
                    {l.status} ({l.provider})
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Automation Audit Log */}
      <div className="glass-panel p-4">
        <div className="mb-2 text-xs font-black uppercase tracking-wider text-slate-800">
          Automation Audit Log ({data.automationLogs.length})
        </div>
        <div className="space-y-2 text-xs">
          {data.automationLogs.slice(0, 15).map((a) => (
            <div key={a.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-white/55 px-3 py-2">
              <span>
                <strong className="text-blue-700">{a.rule}:</strong> {a.detail}
              </span>
              <span className="text-[11px] text-slate-500">{formatDateTimeIST(a.createdAt)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
