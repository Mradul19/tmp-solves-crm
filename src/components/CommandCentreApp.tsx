'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  Briefcase,
  Calendar,
  CheckSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Send,
  Settings,
  Users,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { isTaskOverdue, ROLE_DEFINITIONS, VENTURE_LIST } from '@/lib/constants';
import {
  apiJson,
  type ActiveTab,
  type ToastItem,
  type ToastTone,
  type WorkspacePayload,
} from '@/lib/client-types';
import type { PublicUser, VentureKey } from '@/lib/types';
import { ToastStack, VentureBadge } from '@/components/ui/GlassUI';
import { CommandCentreView } from '@/components/views/CommandCentreView';
import { OutreachView } from '@/components/views/OutreachView';
import { PipelinesView } from '@/components/views/PipelinesView';
import { TasksView } from '@/components/views/TasksView';
import { ContactsView } from '@/components/views/ContactsView';
import { ContactDrawer } from '@/components/views/ContactDrawer';
import { MeetingsView } from '@/components/views/MeetingsView';
import { ContentView } from '@/components/views/ContentView';
import { DeliveryView } from '@/components/views/DeliveryView';
import { WhatsAppView } from '@/components/views/WhatsAppView';
import { ReportsView } from '@/components/views/ReportsView';
import { SettingsView } from '@/components/views/SettingsView';

export function CommandCentreApp({ initialUser }: { initialUser: PublicUser }) {
  const router = useRouter();
  const [data, setData] = useState<WorkspacePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('command');
  const [activeVenture, setActiveVenture] = useState<'all' | VentureKey>('all');
  const [activePipeline, setActivePipeline] = useState<VentureKey>('tmpsolves');
  const [selectedDraftId, setSelectedDraftId] = useState('');
  const [drawerContactId, setDrawerContactId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((title: string, subtitle?: string, tone: ToastTone = 'rose') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, title, subtitle, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refresh = useCallback(async () => {
    const res = await apiJson<WorkspacePayload>('/api/bootstrap');
    if (!res.ok) {
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      pushToast('Failed to load workspace', res.error, 'rose');
      setLoading(false);
      return;
    }
    setData(res.data);
    if (!selectedDraftId && res.data.outreachDrafts[0]) {
      setSelectedDraftId(res.data.outreachDrafts[0].id);
    }
    setLoading(false);
  }, [router, pushToast, selectedDraftId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleLogout = async () => {
    await apiJson('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  const user = data?.currentUser || initialUser;
  const pendingDraftsCount = data?.outreachDrafts.filter((d) => d.status === 'pending').length || 0;
  const overdueTasksCount = data?.tasks.filter((t) => isTaskOverdue(t)).length || 0;

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'command', label: 'Command Centre', icon: LayoutDashboard },
    { id: 'outreach', label: 'Outreach & Approvals', icon: Send, badge: pendingDraftsCount },
    { id: 'pipelines', label: 'Pipelines', icon: Briefcase },
    { id: 'tasks', label: 'Tasks & Accountability', icon: CheckSquare, badge: overdueTasksCount },
    { id: 'contacts', label: 'Contacts & Companies', icon: Users },
    { id: 'meetings', label: 'Meetings & Calls', icon: Calendar },
    { id: 'content', label: 'Content & Podcasts', icon: Video },
    { id: 'delivery', label: 'Delivery, Payments & Proof', icon: Briefcase },
    { id: 'whatsapp', label: 'WhatsApp & Automations', icon: MessageSquare },
    { id: 'reports', label: 'Reports & Calendar', icon: BarChart3 },
    { id: 'settings', label: 'Settings & Users', icon: Settings },
  ];

  // Global search results
  const q = searchQuery.trim().toLowerCase();
  const searchResults =
    data && q
      ? {
          contacts: data.contacts.filter((c) => `${c.fullName} ${c.companyName}`.toLowerCase().includes(q)).slice(0, 4),
          deals: data.opportunities.filter((d) => `${d.title} ${d.contactName}`.toLowerCase().includes(q)).slice(0, 4),
          tasks: data.tasks.filter((t) => t.title.toLowerCase().includes(q)).slice(0, 4),
          content: data.contentItems.filter((c) => c.title.toLowerCase().includes(q)).slice(0, 3),
        }
      : null;

  return (
    <div className="flex min-h-screen w-full">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-30 bg-slate-900/35 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      ) : null}

      {/* Frosted Glass Sidebar */}
      <aside
        className={`glass-sidebar fixed inset-y-0 left-0 z-40 flex w-72 flex-col transition-transform duration-300 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/60 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-rose-600 via-red-600 to-blue-700 text-white shadow-lg shadow-rose-600/30">
              <Zap className="h-5 w-5" strokeWidth={2.3} />
            </div>
            <div>
              <div className="text-sm font-black tracking-tight text-slate-900">TMPSolves</div>
              <div className="text-[10px] font-extrabold uppercase tracking-widest text-rose-600">
                Command Centre
              </div>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-white/50 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3.5 py-4" aria-label="Main Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition ${
                  active
                    ? 'nav-active'
                    : 'border border-transparent text-slate-700 hover:bg-white/45'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="rounded-full bg-rose-600/15 px-2 py-0.5 text-[10px] font-black text-rose-700 tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Signed-in User Card + Logout */}
        <div className="border-t border-white/60 p-4">
          <div className="glass-card flex items-center gap-3 p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-blue-600 text-xs font-black text-white shadow-sm">
              {user.initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-extrabold text-slate-900">{user.name}</div>
              <div className="truncate text-[10px] font-medium text-slate-600">
                {ROLE_DEFINITIONS[user.role]?.label || user.title}
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-rose-500/15 hover:text-rose-700"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-header sticky top-0 z-20 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-[220px] flex-1 items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="btn-glass rounded-xl p-2 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="relative w-full max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder="Search contacts, deals, tasks, content... (⌘K)"
                  className="glass-input w-full py-2 pl-10 pr-4 text-xs font-medium placeholder:text-slate-500 sm:text-sm"
                />
                {searchOpen && searchResults ? (
                  <div className="glass-modal absolute left-0 right-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-2xl p-2 text-xs">
                    {searchResults.contacts.map((c) => (
                      <button
                        key={c.id}
                        onMouseDown={() => {
                          setDrawerContactId(c.id);
                          setSearchQuery('');
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-white/65"
                      >
                        <div>
                          <div className="font-bold">{c.fullName}</div>
                          <div className="text-[10px] text-slate-500">{c.companyName}</div>
                        </div>
                        {c.ventures[0] ? <VentureBadge venture={c.ventures[0]} /> : null}
                      </button>
                    ))}
                    {searchResults.deals.map((d) => (
                      <button
                        key={d.id}
                        onMouseDown={() => {
                          setActivePipeline(d.venture);
                          setActiveTab('pipelines');
                          setSearchQuery('');
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-white/65"
                      >
                        <div>
                          <div className="font-bold">{d.title}</div>
                          <div className="text-[10px] text-slate-500">{d.stage}</div>
                        </div>
                        <VentureBadge venture={d.venture} />
                      </button>
                    ))}
                    {searchResults.tasks.map((t) => (
                      <button
                        key={t.id}
                        onMouseDown={() => {
                          setActiveTab('tasks');
                          setSearchQuery('');
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-white/65"
                      >
                        <span className="truncate font-bold">{t.title}</span>
                        <span className="text-[10px] font-bold text-rose-600">{t.status}</span>
                      </button>
                    ))}
                    {searchResults.contacts.length === 0 &&
                    searchResults.deals.length === 0 &&
                    searchResults.tasks.length === 0 &&
                    searchResults.content.length === 0 ? (
                      <div className="p-3 text-center text-slate-500">No matches for &ldquo;{searchQuery}&rdquo;</div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/45 bg-amber-400/25 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-amber-900 backdrop-blur-md">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-600" />
                DEMO DATA
              </span>
              <span className="rounded-full border border-white/80 bg-white/55 px-3 py-1 text-[11px] font-bold text-slate-800">
                {user.name} • {ROLE_DEFINITIONS[user.role]?.label || user.role}
              </span>
            </div>
          </div>

          {/* Venture Filter Pills */}
          <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-0.5">
            <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
              Venture:
            </span>
            <button
              onClick={() => setActiveVenture('all')}
              className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                activeVenture === 'all'
                  ? 'border-rose-600 bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-sm'
                  : 'border-white/80 bg-white/50 text-slate-800 hover:bg-white/80'
              }`}
            >
              All Ventures
            </button>
            {VENTURE_LIST.map((v) => (
              <button
                key={v.id}
                onClick={() => {
                  setActiveVenture(v.id);
                  setActivePipeline(v.id);
                }}
                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                  activeVenture === v.id
                    ? 'border-rose-600 bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-sm'
                    : 'border-white/80 bg-white/50 text-slate-800 hover:bg-white/80'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {loading || !data ? (
            <div className="glass-panel flex h-64 items-center justify-center text-sm font-bold text-slate-700">
              Loading TMPSolves Command Centre...
            </div>
          ) : (
            <>
              {activeTab === 'command' ? (
                <CommandCentreView
                  data={data}
                  activeVenture={activeVenture}
                  onNavigate={setActiveTab}
                  onSelectDraft={setSelectedDraftId}
                />
              ) : null}
              {activeTab === 'outreach' ? (
                <OutreachView
                  data={data}
                  activeVenture={activeVenture}
                  selectedDraftId={selectedDraftId}
                  onSelectDraft={setSelectedDraftId}
                  onRefresh={refresh}
                  onToast={pushToast}
                />
              ) : null}
              {activeTab === 'pipelines' ? (
                <PipelinesView
                  data={data}
                  activePipeline={activePipeline}
                  onChangePipeline={setActivePipeline}
                  onRefresh={refresh}
                  onToast={pushToast}
                />
              ) : null}
              {activeTab === 'tasks' ? (
                <TasksView
                  data={data}
                  activeVenture={activeVenture}
                  onRefresh={refresh}
                  onToast={pushToast}
                />
              ) : null}
              {activeTab === 'contacts' ? (
                <ContactsView
                  data={data}
                  activeVenture={activeVenture}
                  onOpenContact={setDrawerContactId}
                  onRefresh={refresh}
                  onToast={pushToast}
                />
              ) : null}
              {activeTab === 'meetings' ? (
                <MeetingsView
                  data={data}
                  activeVenture={activeVenture}
                  onRefresh={refresh}
                  onToast={pushToast}
                />
              ) : null}
              {activeTab === 'content' ? (
                <ContentView
                  data={data}
                  activeVenture={activeVenture}
                  onRefresh={refresh}
                  onToast={pushToast}
                />
              ) : null}
              {activeTab === 'delivery' ? (
                <DeliveryView
                  data={data}
                  activeVenture={activeVenture}
                  onRefresh={refresh}
                  onToast={pushToast}
                />
              ) : null}
              {activeTab === 'whatsapp' ? (
                <WhatsAppView data={data} onRefresh={refresh} onToast={pushToast} />
              ) : null}
              {activeTab === 'reports' ? <ReportsView data={data} /> : null}
              {activeTab === 'settings' ? (
                <SettingsView data={data} onRefresh={refresh} onToast={pushToast} />
              ) : null}
            </>
          )}
        </main>
      </div>

      {/* 360° Contact Drawer */}
      {data && drawerContactId ? (
        <ContactDrawer
          contactId={drawerContactId}
          data={data}
          onClose={() => setDrawerContactId(null)}
          onRefresh={refresh}
          onToast={pushToast}
        />
      ) : null}

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
