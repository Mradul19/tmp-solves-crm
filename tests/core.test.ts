import { describe, expect, it } from 'vitest';
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken } from '@/lib/auth/crypto';
import { filterInvoicesForUser, hasPermission, redactOpportunity } from '@/lib/auth/rbac';
import {
  runCallBookedAutomation,
  runContactOptOutAutomation,
  runContentPublishedAutomation,
  runDealWonAutomation,
  runOutreachSentAutomation,
  runRecordingCompleteAutomation,
  runReplyReceivedAutomation,
} from '@/lib/domain/automations';
import { escapeCsvCell, parseCsv, toCsv } from '@/lib/domain/csv';
import { detectContactDuplicatePairs, findDuplicateContacts, mergeContactRecords } from '@/lib/domain/duplicates';
import { dispatchWhatsAppReminder, isWithinQuietHours } from '@/lib/providers/whatsapp';
import { createSeedState } from '@/lib/store/seed';

describe('Auth crypto & session management', () => {
  it('hashes and verifies passwords with scrypt securely', () => {
    const hash = hashPassword('TmpSolves!2026');
    expect(hash.startsWith('scrypt:')).toBe(true);
    expect(verifyPassword('TmpSolves!2026', hash)).toBe(true);
    expect(verifyPassword('WrongPassword', hash)).toBe(false);
  });

  it('signs, verifies, and rejects tampered session tokens', () => {
    const token = signSessionToken({ uid: 'usr-mradul', role: 'admin', email: 'mradul@tmpsolves.internal' }, 2);
    const verified = verifySessionToken(token);
    expect(verified?.uid).toBe('usr-mradul');
    expect(verified?.role).toBe('admin');

    const tampered = token.slice(0, -3) + 'abc';
    expect(verifySessionToken(tampered)).toBeNull();
  });
});

describe('Server-side RBAC & financial redaction', () => {
  it('enforces permissions and redacts deal values and invoices for non-admins', () => {
    const db = createSeedState();
    const admin = db.users.find((u) => u.role === 'admin')!;
    const bd = db.users.find((u) => u.role === 'bd')!;
    const opp = db.opportunities[0];

    expect(hasPermission(admin, 'view_money')).toBe(true);
    expect(hasPermission(bd, 'view_money')).toBe(false);
    expect(hasPermission(bd, 'approve_outreach')).toBe(false);

    expect(redactOpportunity(opp, admin).estimatedValue).toBe(opp.estimatedValue);
    const redacted = redactOpportunity(opp, bd);
    expect(redacted.estimatedValue).toBe(0);
    expect(redacted.valueRedacted).toBe(true);

    expect(filterInvoicesForUser(db.invoices, admin).length).toBeGreaterThan(0);
    expect(filterInvoicesForUser(db.invoices, bd).length).toBe(0);
  });
});

describe('Duplicate detection & contact merging', () => {
  it('detects seeded LinkedIn duplicate and merges cleanly without losing tags or ventures', () => {
    const db = createSeedState();
    const pairs = detectContactDuplicatePairs(db.contacts);
    expect(pairs.length).toBeGreaterThanOrEqual(1);

    const matches = findDuplicateContacts(
      { fullName: 'Tariq Al-Mansoor', email: 'tariq@aureliapalm.demo', companyName: 'Aurelia Palm' },
      db.contacts
    );
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(matches[0].reasons.some((r) => r.includes('email'))).toBe(true);

    const primary = db.contacts.find((c) => c.id === 'ct-1')!;
    const dup = db.contacts.find((c) => c.id === 'ct-7')!;
    const merged = mergeContactRecords(primary, dup, 'usr-mradul');
    expect(merged.tags).toContain('potential-duplicate');
    expect(merged.tags).toContain('uae');
    expect(merged.notes).toContain('Merged from');
  });
});

describe('CSV import/export safety', () => {
  it('escapes formula injection and round-trips quoted fields', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    const csv = toCsv(['Name', 'Note'], [['Tariq', 'Hello, "Dubai"']]);
    const parsed = parseCsv(csv);
    expect(parsed.headers).toEqual(['Name', 'Note']);
    expect(parsed.rows[0].Note).toBe('Hello, "Dubai"');
  });
});

describe('Automations & deduplication', () => {
  it('creates follow-up, reply, prep, edit, metrics, and onboarding tasks without duplicates', () => {
    const db = createSeedState();
    const startTasks = db.tasks.length;
    const draft = db.outreachDrafts[0];

    runOutreachSentAutomation(db, draft, 'Mradul');
    runOutreachSentAutomation(db, draft, 'Mradul'); // duplicate call must not create 2nd task
    expect(db.tasks.length).toBe(startTasks + 1);

    runReplyReceivedAutomation(db, draft, 'Mradul');
    expect(db.tasks.length).toBe(startTasks + 2);

    runCallBookedAutomation(db, db.meetings[0], 'Bhumi');
    expect(db.tasks.length).toBe(startTasks + 3);

    const beforeProjects = db.projects.length;
    runDealWonAutomation(db, db.opportunities[0], 'Mradul');
    runDealWonAutomation(db, db.opportunities[0], 'Mradul');
    expect(db.projects.length).toBe(beforeProjects + 1);

    runRecordingCompleteAutomation(
      db,
      { id: 'cn-1', title: 'Apex Feature', venture: 'mpshow', editDeadline: new Date().toISOString(), kind: 'content' },
      'Kabir'
    );
    runContentPublishedAutomation(db, db.contentItems[0], 'Aanya');
    expect(db.automationLogs.length).toBeGreaterThan(4);
  });

  it('suppresses contact and cancels future outreach tasks on opt-out', () => {
    const db = createSeedState();
    const contact = db.contacts.find((c) => c.id === 'ct-1')!;
    runContactOptOutAutomation(db, contact, 'Bhumi');
    expect(db.suppressions.some((s) => s.contactId === 'ct-1')).toBe(true);
    const openFollowUps = db.tasks.filter(
      (t) => t.linkedType === 'contact' && t.linkedId === 'ct-1' && t.category === 'bd_followup' && t.status !== 'done'
    );
    expect(openFollowUps.length).toBe(0);
  });
});

describe('WhatsApp mock provider, deduplication & quiet hours', () => {
  it('evaluates overnight quiet hours correctly in Asia/Kolkata', () => {
    // 23:00 IST == 17:30 UTC
    const nightUtc = new Date('2026-12-27T17:30:00Z');
    expect(isWithinQuietHours(nightUtc, 'Asia/Kolkata', '22:30', '08:00')).toBe(true);
    // 11:00 IST == 05:30 UTC
    const dayUtc = new Date('2026-12-27T05:30:00Z');
    expect(isWithinQuietHours(dayUtc, 'Asia/Kolkata', '22:30', '08:00')).toBe(false);
  });

  it('delivers in mock mode and deduplicates identical keys', async () => {
    const db = createSeedState();
    const user = db.users.find((u) => u.id === 'usr-mradul')!;

    const first = await dispatchWhatsAppReminder(db, {
      recipient: user,
      ruleKey: 'task_overdue',
      ruleLabel: 'Test Rule',
      templateName: 'tmps_test_v1',
      message: 'Test message',
      crmPath: '/tasks',
      dedupeKey: 'unique-test-key-1',
      forceIgnoreQuietHours: true,
    });
    expect(first.deduplicated).toBe(false);
    expect(first.delivery.status).toBe('delivered');
    expect(first.delivery.provider).toBe('mock');

    const second = await dispatchWhatsAppReminder(db, {
      recipient: user,
      ruleKey: 'task_overdue',
      ruleLabel: 'Test Rule',
      templateName: 'tmps_test_v1',
      message: 'Test message',
      crmPath: '/tasks',
      dedupeKey: 'unique-test-key-1',
      forceIgnoreQuietHours: true,
    });
    expect(second.deduplicated).toBe(true);
  });
});
