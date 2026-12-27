import { NextResponse } from 'next/server';
import { generateId } from '@/lib/auth/crypto';
import { isApiKeyAuthorized, requireAuth } from '@/lib/auth/provider';
import { parseCsv } from '@/lib/domain/csv';
import { findDuplicateContacts } from '@/lib/domain/duplicates';
import { outreachImportItemSchema } from '@/lib/domain/validators';
import { appendAudit, mutateDb } from '@/lib/store/repository';
import type { Contact, ImportJob, OutreachDraft, VentureKey } from '@/lib/types';

export async function POST(req: Request) {
  let actorId = 'api-agent';
  let actorName = 'Research Agent API';
  let kind: ImportJob['kind'] = 'outreach_api';

  if (!isApiKeyAuthorized(req)) {
    const auth = await requireAuth({ allowReadOnly: false });
    if (!auth.ok) return auth.response;
    actorId = auth.user.id;
    actorName = auth.user.name;
    kind = 'outreach_json';
  }

  try {
    const contentType = req.headers.get('content-type') || '';
    let rawItems: Array<Record<string, unknown>> = [];
    let fileName = 'api_import.json';

    if (contentType.includes('text/csv')) {
      kind = 'outreach_csv';
      fileName = 'uploaded_outreach.csv';
      const csvText = await req.text();
      rawItems = parseCsv(csvText).rows;
    } else {
      const payload = (await req.json()) as {
        csv?: string;
        items?: Array<Record<string, unknown>>;
        fileName?: string;
      };
      if (payload.fileName) fileName = payload.fileName;
      if (typeof payload.csv === 'string') {
        kind = 'outreach_csv';
        rawItems = parseCsv(payload.csv).rows;
      } else if (Array.isArray(payload.items)) {
        rawItems = payload.items;
      } else if (payload && typeof payload === 'object') {
        rawItems = [payload as unknown as Record<string, unknown>];
      }
    }

    if (rawItems.length === 0) {
      return NextResponse.json({ error: 'No items provided for import.' }, { status: 400 });
    }

    const result = await mutateDb((db) => {
      const now = new Date().toISOString();
      let importedCount = 0;
      let skippedCount = 0;
      let duplicateCount = 0;
      const warnings: string[] = [];
      const createdDrafts: OutreachDraft[] = [];

      for (let i = 0; i < rawItems.length; i++) {
        const raw = rawItems[i];
        const normalized = {
          fullName: String(raw.fullName || raw.name || raw['Full Name'] || '').trim(),
          roleTitle: String(raw.roleTitle || raw.role || raw.title || raw['Role'] || 'Founder').trim(),
          companyName: String(raw.companyName || raw.company || raw['Company'] || '').trim(),
          location: String(raw.location || raw.city || raw['Location'] || '').trim(),
          email: String(raw.email || raw['Email'] || '').trim(),
          linkedinUrl: String(raw.linkedinUrl || raw.linkedin || raw['LinkedIn URL'] || '').trim(),
          phone: String(raw.phone || raw.whatsapp || raw['Phone'] || '').trim(),
          venture: (String(raw.venture || raw['Venture'] || 'tmpsolves').trim().toLowerCase() as VentureKey) || 'tmpsolves',
          channel: String(raw.channel || raw['Channel'] || 'linkedin').trim().toLowerCase(),
          campaignName: String(raw.campaignName || raw.campaign || raw['Campaign'] || 'Imported Research Batch').trim(),
          batchLabel: String(raw.batchLabel || raw.batch || 'Imported Batch').trim(),
          leadScore: Number(raw.leadScore || raw.score || raw['Lead Score'] || 75) || 75,
          qualificationReason: String(raw.qualificationReason || raw.reason || 'Imported researched lead').trim(),
          sourceLabel: String(raw.sourceLabel || raw.source || raw['Source'] || 'Research Source').trim(),
          sourceUrl: String(raw.sourceUrl || raw['Source URL'] || '').trim(),
          trigger: String(raw.trigger || raw['Trigger'] || '').trim(),
          weakPoint: String(raw.weakPoint || raw['Weak Point'] || '').trim(),
          subject: String(raw.subject || raw['Subject'] || '').trim(),
          body: String(raw.body || raw.draft || raw['Body'] || '').trim(),
          proofClaim: String(raw.proofClaim || raw['Proof Claim'] || '').trim(),
          proofVerified: Boolean(raw.proofVerified === true || raw.proofVerified === 'true'),
          permissionRecorded: Boolean(raw.permissionRecorded === true || raw.permissionRecorded === 'true'),
          sequenceStep: Number(raw.sequenceStep || 1) || 1,
        };

        const parsed = outreachImportItemSchema.safeParse(normalized);
        if (!parsed.success) {
          skippedCount++;
          warnings.push(`Row ${i + 1}: ${parsed.error.issues[0]?.message || 'Validation failed'}`);
          continue;
        }
        const item = parsed.data;

        // Check duplicate contact
        const dupMatches = findDuplicateContacts(item, db.contacts);
        let contact: Contact;
        if (dupMatches.length > 0) {
          contact = dupMatches[0].existing;
          duplicateCount++;
          warnings.push(
            `Row ${i + 1}: Linked "${item.fullName}" to existing contact "${contact.fullName}" (${dupMatches[0].reasons.join(', ')}).`
          );
        } else {
          contact = {
            id: generateId('ct'),
            fullName: item.fullName,
            roleTitle: item.roleTitle,
            companyName: item.companyName,
            country: item.location.split(',')[1]?.trim() || '',
            city: item.location.split(',')[0]?.trim() || '',
            email: item.email,
            emailVerificationStatus: item.email ? 'unverified' : 'unknown',
            phone: item.phone,
            whatsapp: item.phone,
            linkedinUrl: item.linkedinUrl,
            xUrl: '',
            instagramUrl: '',
            website: '',
            contactType: item.venture === 'mpshow' || item.venture === 'tanktotable' ? 'podcast_guest' : 'prospect',
            ventures: [item.venture],
            source: item.sourceLabel,
            sourceUrl: item.sourceUrl,
            leadScore: item.leadScore,
            qualificationStatus: item.leadScore >= 85 ? 'priority' : 'qualified',
            trigger: item.trigger,
            weakPoint: item.weakPoint,
            ownerId: actorId === 'api-agent' ? 'usr-bhumi' : actorId,
            tags: ['imported'],
            doNotContact: false,
            notes: '',
            createdBy: actorId,
            updatedBy: actorId,
            createdAt: now,
            updatedAt: now,
          };
          db.contacts.unshift(contact);
        }

        // Hard Rule: Never contact suppressed person
        const isSuppressed =
          contact.doNotContact ||
          db.suppressions.some(
            (s) =>
              s.contactId === contact.id ||
              (contact.email && s.identifier.toLowerCase() === contact.email.toLowerCase())
          );
        if (isSuppressed) {
          skippedCount++;
          warnings.push(`Row ${i + 1}: Skipped "${item.fullName}" (Do-Not-Contact / Suppressed).`);
          continue;
        }

        // Hard Rule: Prevent duplicate outreach for same person, venture, and campaign
        const dupDraft = db.outreachDrafts.find(
          (d) =>
            d.contactId === contact.id &&
            d.venture === item.venture &&
            d.campaignName.toLowerCase() === item.campaignName.toLowerCase() &&
            d.status !== 'rejected'
        );
        if (dupDraft) {
          skippedCount++;
          warnings.push(`Row ${i + 1}: Skipped duplicate outreach for "${contact.fullName}" in campaign "${item.campaignName}".`);
          continue;
        }

        // Ensure campaign exists
        let campaign = db.campaigns.find(
          (c) => c.venture === item.venture && c.name.toLowerCase() === item.campaignName.toLowerCase()
        );
        if (!campaign) {
          campaign = {
            id: generateId('cmp'),
            name: item.campaignName,
            venture: item.venture,
            channel: item.channel,
            description: 'Created during outreach import',
            createdBy: actorId,
            createdAt: now,
          };
          db.campaigns.unshift(campaign);
        }

        // Never allow unverified proof to be auto-flagged verified without permission
        const proofVerified = Boolean(item.proofClaim && item.proofVerified && item.permissionRecorded);

        const draft: OutreachDraft = {
          id: generateId('dr'),
          campaignId: campaign.id,
          campaignName: campaign.name,
          batchLabel: item.batchLabel,
          contactId: contact.id,
          contactName: contact.fullName,
          roleTitle: item.roleTitle,
          companyName: item.companyName,
          location: item.location,
          venture: item.venture,
          channel: item.channel,
          leadScore: item.leadScore,
          qualificationReason: item.qualificationReason,
          sourceLabel: item.sourceLabel,
          sourceUrl: item.sourceUrl,
          trigger: item.trigger,
          weakPoint: item.weakPoint,
          subject: item.subject || `Quick note for ${item.companyName}`,
          body: item.body,
          proofClaim: item.proofClaim,
          proofVerified,
          permissionRecorded: item.permissionRecorded,
          status: 'pending',
          sequenceStep: item.sequenceStep,
          replyStatus: 'none',
          createdBy: actorId,
          createdAt: now,
          updatedAt: now,
        };
        db.outreachDrafts.unshift(draft);
        createdDrafts.push(draft);
        importedCount++;
      }

      const job: ImportJob = {
        id: generateId('imp'),
        kind,
        fileName,
        totalRows: rawItems.length,
        importedCount,
        skippedCount,
        duplicateCount,
        warnings,
        importedBy: actorName,
        createdAt: now,
      };
      db.importJobs.unshift(job);

      appendAudit(db, {
        actorId,
        actorName,
        action: 'OUTREACH_IMPORTED',
        entityType: 'import_job',
        entityId: job.id,
        summary: `Imported ${importedCount}/${rawItems.length} outreach draft(s) (${skippedCount} skipped, ${duplicateCount} duplicate links).`,
      });

      return { job, createdDrafts };
    });

    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Outreach import failed' }, { status: 500 });
  }
}
