import type { Contact } from '../types';

export interface DuplicateMatch {
  existing: Contact;
  reasons: string[];
  score: number;
}

export function normalizePhone(raw: string | undefined): string {
  if (!raw) return '';
  return raw.replace(/\D/g, '');
}

export function normalizeUrl(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '');
}

export function normalizeName(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .toLowerCase()
    .replace(/\(demo\)/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenSimilarity(a: string, b: string): number {
  const ta = new Set(a.split(' ').filter(Boolean));
  const tb = new Set(b.split(' ').filter(Boolean));
  if (ta.size === 0 || tb.size === 0) return 0;
  let overlap = 0;
  for (const t of ta) {
    if (tb.has(t)) overlap++;
  }
  return overlap / Math.max(ta.size, tb.size);
}

export function findDuplicateContacts(
  candidate: Partial<Pick<Contact, 'id' | 'fullName' | 'companyName' | 'email' | 'linkedinUrl' | 'phone' | 'whatsapp'>>,
  existingContacts: Contact[]
): DuplicateMatch[] {
  const email = (candidate.email || '').trim().toLowerCase();
  const li = normalizeUrl(candidate.linkedinUrl);
  const phone = normalizePhone(candidate.phone || candidate.whatsapp);
  const name = normalizeName(candidate.fullName);
  const company = normalizeName(candidate.companyName);

  const matches: DuplicateMatch[] = [];

  for (const c of existingContacts) {
    if (c.deletedAt) continue;
    if (candidate.id && c.id === candidate.id) continue;

    const reasons: string[] = [];
    let score = 0;

    if (email && c.email && c.email.trim().toLowerCase() === email) {
      reasons.push('Exact email match');
      score += 100;
    }

    const existingLi = normalizeUrl(c.linkedinUrl);
    if (li && existingLi && li === existingLi) {
      reasons.push('LinkedIn URL match');
      score += 95;
    }

    const existingPhone = normalizePhone(c.phone || c.whatsapp);
    if (phone && phone.length >= 8 && existingPhone && existingPhone.endsWith(phone.slice(-8))) {
      reasons.push('Phone / WhatsApp match');
      score += 85;
    }

    const existingName = normalizeName(c.fullName);
    const existingCompany = normalizeName(c.companyName);
    const nameSim = tokenSimilarity(name, existingName);
    const companySim = tokenSimilarity(company, existingCompany);

    if (name && existingName && (name === existingName || nameSim >= 0.75)) {
      if (!company || !existingCompany || companySim >= 0.5) {
        reasons.push('Similar name & company');
        score += name === existingName ? 75 : 60;
      }
    }

    if (reasons.length > 0) {
      matches.push({ existing: c, reasons, score });
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

export function detectContactDuplicatePairs(contacts: Contact[]): Array<{ a: Contact; b: Contact; reasons: string[]; score: number }> {
  const active = contacts.filter((c) => !c.deletedAt);
  const seen = new Set<string>();
  const pairs: Array<{ a: Contact; b: Contact; reasons: string[]; score: number }> = [];

  for (const c of active) {
    const matches = findDuplicateContacts(c, active);
    for (const m of matches) {
      const key = [c.id, m.existing.id].sort().join('::');
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push({ a: c, b: m.existing, reasons: m.reasons, score: m.score });
    }
  }
  return pairs.sort((x, y) => y.score - x.score);
}

/**
 * Safely merges a duplicate contact into a primary contact while preserving tags, ventures, and notes.
 */
export function mergeContactRecords(primary: Contact, duplicate: Contact, actorId: string): Contact {
  const mergedTags = Array.from(new Set([...primary.tags, ...duplicate.tags]));
  const mergedVentures = Array.from(new Set([...primary.ventures, ...duplicate.ventures]));
  const now = new Date().toISOString();

  return {
    ...primary,
    email: primary.email || duplicate.email,
    phone: primary.phone || duplicate.phone,
    whatsapp: primary.whatsapp || duplicate.whatsapp,
    linkedinUrl: primary.linkedinUrl || duplicate.linkedinUrl,
    xUrl: primary.xUrl || duplicate.xUrl,
    instagramUrl: primary.instagramUrl || duplicate.instagramUrl,
    website: primary.website || duplicate.website,
    trigger: primary.trigger || duplicate.trigger,
    weakPoint: primary.weakPoint || duplicate.weakPoint,
    leadScore: Math.max(primary.leadScore, duplicate.leadScore),
    doNotContact: primary.doNotContact || duplicate.doNotContact,
    tags: mergedTags,
    ventures: mergedVentures,
    notes: [primary.notes, duplicate.notes ? `[Merged from ${duplicate.fullName}]: ${duplicate.notes}` : '']
      .filter(Boolean)
      .join('\n\n'),
    updatedBy: actorId,
    updatedAt: now,
  };
}
