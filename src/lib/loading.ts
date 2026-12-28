'use client';

type Listener = (state: { count: number; label: string; isMutation: boolean }) => void;

let activeRequests: Array<{ id: number; label: string; isMutation: boolean }> = [];
let nextId = 1;
const listeners = new Set<Listener>();

function emit() {
  const count = activeRequests.length;
  const last = activeRequests[activeRequests.length - 1];
  const isMutation = activeRequests.some((r) => r.isMutation);
  const label = last?.label || 'Syncing...';

  if (typeof document !== 'undefined') {
    document.body.classList.toggle('app-is-mutating', isMutation);
  }

  for (const l of listeners) {
    l({ count, label, isMutation });
  }
}

export function inferLoadingLabel(url: string, method = 'GET'): string {
  const m = method.toUpperCase();
  if (url.includes('/api/auth/login')) return 'Signing in...';
  if (url.includes('/api/auth/logout')) return 'Signing out...';
  if (url.includes('/api/bootstrap')) return 'Syncing workspace...';
  if (url.includes('/api/outreach/import')) return 'Importing outreach batch...';
  if (url.includes('/api/outreach')) return m === 'GET' ? 'Loading outreach...' : 'Updating outreach draft...';
  if (url.includes('/api/deals')) return 'Saving pipeline update...';
  if (url.includes('/api/tasks')) return 'Saving task update...';
  if (url.includes('/api/contacts')) return 'Saving contact...';
  if (url.includes('/api/meetings')) return 'Updating meeting...';
  if (url.includes('/api/content')) return 'Updating content...';
  if (url.includes('/api/delivery')) return 'Saving delivery update...';
  if (url.includes('/api/whatsapp')) return 'Processing WhatsApp action...';
  if (url.includes('/api/users')) return 'Updating user account...';
  if (url.includes('/api/settings')) return 'Saving settings...';
  return m === 'GET' ? 'Loading...' : 'Saving changes...';
}

export function beginGlobalLoad(label: string, isMutation: boolean): number {
  const id = nextId++;
  activeRequests = [...activeRequests, { id, label, isMutation }];
  emit();
  return id;
}

export function endGlobalLoad(id: number): void {
  activeRequests = activeRequests.filter((r) => r.id !== id);
  emit();
}

export function subscribeGlobalLoad(listener: Listener): () => void {
  listeners.add(listener);
  const count = activeRequests.length;
  const last = activeRequests[activeRequests.length - 1];
  listener({
    count,
    label: last?.label || 'Syncing...',
    isMutation: activeRequests.some((r) => r.isMutation),
  });
  return () => {
    listeners.delete(listener);
  };
}
