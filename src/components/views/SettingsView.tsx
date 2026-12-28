'use client';

import React, { useState } from 'react';
import { Download, Shield, UserPlus } from 'lucide-react';
import { formatDateTimeIST, ROLE_DEFINITIONS } from '@/lib/constants';
import { apiJson, clientHasPerm, type ToastTone, type WorkspacePayload } from '@/lib/client-types';
import type { RoleKey } from '@/lib/types';
import { GlassModal } from '@/components/ui/GlassUI';

export function SettingsView({
  data,
  onRefresh,
  onToast,
}: {
  data: WorkspacePayload;
  onRefresh: () => Promise<void>;
  onToast: (title: string, subtitle?: string, tone?: ToastTone) => void;
}) {
  const canManageUsers = clientHasPerm(data.currentUser, 'manage_users');
  const canManageSettings = clientHasPerm(data.currentUser, 'manage_settings');

  const [inviteOpen, setInviteOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [title, setTitle] = useState('');
  const [role, setRole] = useState<RoleKey>('bd');
  const [waNumber, setWaNumber] = useState('');
  const [waOptIn, setWaOptIn] = useState(true);

  const [editUserId, setEditUserId] = useState<string | null>(null);
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editRole, setEditRole] = useState<RoleKey>('bd');

  const [tz, setTz] = useState(data.settings.defaultTimezone);
  const [qStart, setQStart] = useState(data.settings.quietHoursStart);
  const [qEnd, setQEnd] = useState(data.settings.quietHoursEnd);

  const handleInvite = async () => {
    const res = await apiJson<{ tempPassword: string }>('/api/users', {
      method: 'POST',
      body: JSON.stringify({
        name,
        email,
        password: password.trim() || undefined,
        title: title || ROLE_DEFINITIONS[role].label,
        role,
        whatsappNumber: waNumber,
        whatsappOptIn: waOptIn,
        timezone: tz,
      }),
    });
    if (!res.ok) {
      onToast('Invite Failed', res.error, 'rose');
      return;
    }
    setInviteOpen(false);
    setName('');
    setEmail('');
    setPassword('');
    setTitle('');
    onToast('User Created ✓', `Email: ${email} • Password: ${res.data.tempPassword}`, 'emerald');
    await onRefresh();
  };

  const openEditUser = (u: WorkspacePayload['users'][number]) => {
    setEditUserId(u.id);
    setEditEmail(u.email);
    setEditPassword('');
    setEditRole(u.role);
  };

  const handleSaveUserCreds = async () => {
    if (!editUserId) return;
    const res = await apiJson('/api/users', {
      method: 'PATCH',
      body: JSON.stringify({
        id: editUserId,
        email: editEmail.trim(),
        password: editPassword.trim() || undefined,
        role: editRole,
      }),
    });
    if (!res.ok) {
      onToast('Update Failed', res.error, 'rose');
      return;
    }
    setEditUserId(null);
    setEditPassword('');
    onToast('User Credentials Updated ✓', 'Synced with Supabase Auth.', 'emerald');
    await onRefresh();
  };

  const toggleUserActive = async (id: string, active: boolean) => {
    const res = await apiJson('/api/users', {
      method: 'PATCH',
      body: JSON.stringify({ id, active: !active }),
    });
    if (!res.ok) {
      onToast('Update Failed', res.error, 'rose');
      return;
    }
    await onRefresh();
  };

  const toggleUserPaused = async (id: string, remindersPaused: boolean) => {
    const res = await apiJson('/api/users', {
      method: 'PATCH',
      body: JSON.stringify({ id, remindersPaused: !remindersPaused }),
    });
    if (!res.ok) {
      onToast('Update Failed', res.error, 'rose');
      return;
    }
    await onRefresh();
  };

  const saveSettings = async () => {
    const res = await apiJson('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify({ defaultTimezone: tz, quietHoursStart: qStart, quietHoursEnd: qEnd }),
    });
    if (!res.ok) {
      onToast('Save Failed', res.error, 'rose');
      return;
    }
    onToast('Workspace Settings Saved ✓', `${tz} • Quiet ${qStart}–${qEnd}`, 'emerald');
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Settings, Users & Audit Logs</h1>
          <p className="text-xs font-medium text-slate-600">
            Role-based access control, WhatsApp opt-ins, quiet hours, provider status and security audit history.
          </p>
        </div>
        {canManageSettings ? (
          <a href="/api/export?type=backup_json" className="btn-glass flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold">
            <Download className="h-3.5 w-3.5" /> Backup JSON
          </a>
        ) : null}
      </div>

      {/* Provider Readiness */}
      <div className="glass-panel p-5">
        <div className="text-xs font-black uppercase tracking-wider text-slate-800">
          Connected Providers & Supabase Readiness
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
          {Object.entries(data.providers).map(([k, v]) => (
            <div key={k} className="rounded-xl border border-white/75 bg-white/55 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-500">{k}</div>
              <div className="mt-1 font-extrabold text-slate-900">{v}</div>
            </div>
          ))}
        </div>
      </div>

      {/* User Management */}
      <div className="glass-panel overflow-x-auto p-5">
        <div className="flex items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-800">
            <Shield className="h-4 w-4 text-rose-600" /> Team Members & Permissions ({data.users.length})
          </div>
          {canManageUsers ? (
            <button onClick={() => setInviteOpen(true)} className="btn-primary flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold">
              <UserPlus className="h-3.5 w-3.5" /> Invite User
            </button>
          ) : null}
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/60 text-[10px] uppercase text-slate-600">
            <tr>
              <th className="p-3">User</th>
              <th className="p-3">Role</th>
              <th className="p-3">WhatsApp</th>
              <th className="p-3">Permissions</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/40">
            {data.users.map((u) => (
              <tr key={u.id}>
                <td className="p-3">
                  <div className="font-bold text-slate-900">{u.name}</div>
                  <div className="text-[11px] text-slate-500">{u.email}</div>
                </td>
                <td className="p-3 font-semibold">{ROLE_DEFINITIONS[u.role]?.label || u.role}</td>
                <td className="p-3">
                  <div>{u.whatsappNumber || '—'}</div>
                  <div className="text-[10px] text-slate-500">
                    {u.whatsappOptIn ? 'Opted In' : 'No opt-in'} • {u.timezone}
                  </div>
                </td>
                <td className="p-3 text-[10px] text-slate-600">
                  {u.role === 'admin' ? 'All Permissions' : u.permissions.join(', ') || 'Scoped Only'}
                </td>
                <td className="p-3">
                  <div className="flex flex-wrap gap-1.5">
                    {canManageUsers ? (
                      <>
                        <button
                          onClick={() => openEditUser(u)}
                          className="btn-glass rounded-lg px-2 py-1 text-[10px] font-bold text-blue-800"
                        >
                          Edit Login
                        </button>
                        <button
                          onClick={() => toggleUserPaused(u.id, u.remindersPaused)}
                          className="btn-glass rounded-lg px-2 py-1 text-[10px] font-bold"
                        >
                          {u.remindersPaused ? 'Resume WA' : 'Pause WA'}
                        </button>
                        {u.id !== data.currentUser.id ? (
                          <button
                            onClick={() => toggleUserActive(u.id, u.active)}
                            className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                              u.active ? 'bg-rose-600/15 text-rose-800' : 'bg-emerald-500/20 text-emerald-900'
                            }`}
                          >
                            {u.active ? 'Deactivate' : 'Activate'}
                          </button>
                        ) : null}
                      </>
                    ) : (
                      <span className="font-bold text-emerald-700">{u.active ? 'Active' : 'Inactive'}</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Workspace Settings */}
      {canManageSettings ? (
        <div className="glass-panel p-5">
          <div className="text-xs font-black uppercase tracking-wider text-slate-800">
            Timezone & Quiet Hours
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
            <input value={tz} onChange={(e) => setTz(e.target.value)} className="glass-input px-3 py-2 text-xs" placeholder="Asia/Kolkata" />
            <input value={qStart} onChange={(e) => setQStart(e.target.value)} className="glass-input px-3 py-2 text-xs" placeholder="22:30" />
            <input value={qEnd} onChange={(e) => setQEnd(e.target.value)} className="glass-input px-3 py-2 text-xs" placeholder="08:00" />
            <button onClick={saveSettings} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">
              Save Settings
            </button>
          </div>
        </div>
      ) : null}

      {/* Audit Logs */}
      <div className="glass-panel p-5">
        <div className="text-xs font-black uppercase tracking-wider text-slate-800">
          Security & Mutation Audit Log ({data.auditLogs.length})
        </div>
        <div className="mt-3 space-y-2 max-h-72 overflow-y-auto text-xs">
          {data.auditLogs.map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/55 px-3 py-2">
              <div>
                <span className="font-extrabold text-rose-700">{log.action}</span> •{' '}
                <span className="font-bold">{log.actorName}</span>: {log.summary}
              </div>
              <span className="text-[10px] text-slate-500">{formatDateTimeIST(log.createdAt)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Invite User Modal */}
      <GlassModal open={inviteOpen} title="Invite Team Member" onClose={() => setInviteOpen(false)}>
        <div className="space-y-3 text-xs">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name *" className="glass-input w-full px-3 py-2 text-xs" />
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email *" className="glass-input w-full px-3 py-2 text-xs" />
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Password (leave blank to auto-generate unique)" className="glass-input w-full px-3 py-2 text-xs" />
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (e.g., Sales Coordinator)" className="glass-input w-full px-3 py-2 text-xs" />
          <select value={role} onChange={(e) => setRole(e.target.value as RoleKey)} className="glass-input w-full px-3 py-2 text-xs">
            {Object.values(ROLE_DEFINITIONS).map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
          <input value={waNumber} onChange={(e) => setWaNumber(e.target.value)} placeholder="WhatsApp number (+91 ...)" className="glass-input w-full px-3 py-2 text-xs" />
          <label className="flex items-center gap-2 font-semibold text-slate-700">
            <input type="checkbox" checked={waOptIn} onChange={(e) => setWaOptIn(e.target.checked)} className="accent-rose-600" />
            WhatsApp reminders opted in
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setInviteOpen(false)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">Cancel</button>
            <button onClick={handleInvite} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">Create & Invite</button>
          </div>
        </div>
      </GlassModal>

      {/* Edit User Email / Password / Role Modal */}
      <GlassModal
        open={Boolean(editUserId)}
        title="Update User Login & Role"
        subtitle="Changes sync directly to Supabase Auth."
        onClose={() => setEditUserId(null)}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="font-bold uppercase text-slate-600">Login Email</label>
            <input value={editEmail} onChange={(e) => setEditEmail(e.target.value)} type="email" className="glass-input mt-1 w-full px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="font-bold uppercase text-slate-600">New Password (leave blank to keep current)</label>
            <input value={editPassword} onChange={(e) => setEditPassword(e.target.value)} type="password" placeholder="Min 6 characters" className="glass-input mt-1 w-full px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="font-bold uppercase text-slate-600">Role Dashboard</label>
            <select value={editRole} onChange={(e) => setEditRole(e.target.value as RoleKey)} className="glass-input mt-1 w-full px-3 py-2 text-xs">
              {Object.values(ROLE_DEFINITIONS).map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setEditUserId(null)} className="btn-glass rounded-xl px-4 py-2 text-xs font-bold">Cancel</button>
            <button onClick={handleSaveUserCreds} className="btn-primary rounded-xl px-4 py-2 text-xs font-bold">Save Credentials</button>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
