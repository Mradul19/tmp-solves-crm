import fs from 'node:fs/promises';
import path from 'node:path';
import { generateId } from '../auth/crypto';
import { isSupabaseDbConfigured } from '../supabase/server';
import type { AuditLogEntry, AutomationLog, DatabaseState } from '../types';
import { createSeedState } from './seed';
import { loadDatabaseFromSupabase, syncDiffToSupabase } from './supabase-store';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NETLIFY
);

const STORE_FILE = process.env.DATA_STORE_PATH
  ? path.resolve(process.cwd(), process.env.DATA_STORE_PATH)
  : IS_SERVERLESS
  ? '/tmp/tmpsolves-db.json'
  : path.resolve(process.cwd(), '.data/tmpsolves-db.json');

// Serialized write mutex to prevent race conditions across concurrent API requests
let writeChain: Promise<unknown> = Promise.resolve();
let memoryCache: DatabaseState | null = null;
let warnedReadOnlyFs = false;

async function ensureDir(): Promise<void> {
  await fs.mkdir(path.dirname(STORE_FILE), { recursive: true });
}

async function persistLocal(state: DatabaseState): Promise<void> {
  memoryCache = state;
  try {
    await ensureDir();
    const tmpFile = `${STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(state, null, 2), 'utf8');
    await fs.rename(tmpFile, STORE_FILE);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EROFS' || code === 'EACCES' || code === 'EPERM') {
      if (!warnedReadOnlyFs) {
        warnedReadOnlyFs = true;
        console.warn(
          `[store] Filesystem at "${STORE_FILE}" is not writable (${code}). Falling back to in-memory state until Supabase is connected.`
        );
      }
      return;
    }
    throw err;
  }
}

async function readLocalDb(): Promise<DatabaseState> {
  if (memoryCache) return memoryCache;
  try {
    const raw = await fs.readFile(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseState;
    memoryCache = parsed;
    return parsed;
  } catch {
    const seeded = createSeedState();
    await persistLocal(seeded);
    return seeded;
  }
}

export async function readDb(): Promise<DatabaseState> {
  if (isSupabaseDbConfigured()) {
    return loadDatabaseFromSupabase();
  }
  return readLocalDb();
}

export async function mutateDb<T>(mutator: (db: DatabaseState) => T | Promise<T>): Promise<T> {
  if (isSupabaseDbConfigured()) {
    const db = await loadDatabaseFromSupabase();
    const prevSnapshot = structuredClone(db);
    const result = await mutator(db);
    await syncDiffToSupabase(prevSnapshot, db);
    return result;
  }

  const run = async (): Promise<T> => {
    const db = await readLocalDb();
    const result = await mutator(db);
    await persistLocal(db);
    return result;
  };
  const next = writeChain.then(run, run);
  writeChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export function appendAudit(
  db: DatabaseState,
  entry: Omit<AuditLogEntry, 'id' | 'createdAt'>
): void {
  db.auditLogs.unshift({
    id: generateId('aud'),
    ...entry,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 500) {
    db.auditLogs = db.auditLogs.slice(0, 500);
  }
}

export function appendAutomationLog(
  db: DatabaseState,
  entry: Omit<AutomationLog, 'id' | 'createdAt'>
): void {
  db.automationLogs.unshift({
    id: generateId('au'),
    ...entry,
    createdAt: new Date().toISOString(),
  });
  if (db.automationLogs.length > 300) {
    db.automationLogs = db.automationLogs.slice(0, 300);
  }
}

export function invalidateDbCache(): void {
  memoryCache = null;
}

export function getStoreFilePath(): string {
  return isSupabaseDbConfigured() ? 'supabase:postgres' : STORE_FILE;
}
