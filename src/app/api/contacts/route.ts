import { NextResponse } from 'next/server';
import { generateId } from '@/lib/auth/crypto';
import { requireAuth } from '@/lib/auth/provider';
import { runContactOptOutAutomation } from '@/lib/domain/automations';
import { findDuplicateContacts, mergeContactRecords } from '@/lib/domain/duplicates';
import { companyCreateSchema, contactCreateSchema } from '@/lib/domain/validators';
import { appendAudit, mutateDb } from '@/lib/store/repository';
import type { Activity, Company, Contact, VentureKey } from '@/lib/types';

export async function POST(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const action = body.action as string | undefined;

    if (action === 'create_company') {
      const parsed = companyCreateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid company' }, { status: 400 });
      }
      const company = await mutateDb((db) => {
        const now = new Date().toISOString();
        const item: Company = {
          id: generateId('co'),
          ...parsed.data,
          ownerId: body.ownerId || auth.user.id,
          createdBy: auth.user.id,
          updatedBy: auth.user.id,
          createdAt: now,
          updatedAt: now,
        };
        db.companies.unshift(item);
        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: 'COMPANY_CREATED',
          entityType: 'company',
          entityId: item.id,
          summary: `Created company "${item.name}".`,
        });
        return item;
      });
      return NextResponse.json({ company }, { status: 201 });
    }

    if (action === 'merge_contacts') {
      const { primaryId, duplicateId } = body as { primaryId?: string; duplicateId?: string };
      if (!primaryId || !duplicateId || primaryId === duplicateId) {
        return NextResponse.json({ error: 'Valid primaryId and duplicateId required' }, { status: 400 });
      }
      const res = await mutateDb((db) => {
        const primary = db.contacts.find((c) => c.id === primaryId && !c.deletedAt);
        const dup = db.contacts.find((c) => c.id === duplicateId && !c.deletedAt);
        if (!primary || !dup) return { error: 'Contact not found', status: 404 as const };

        const merged = mergeContactRecords(primary, dup, auth.user.id);
        const idx = db.contacts.findIndex((c) => c.id === primaryId);
        db.contacts[idx] = merged;

        // Re-link activities, deals, drafts, tasks
        db.activities.forEach((a) => { if (a.contactId === duplicateId) a.contactId = primaryId; });
        db.opportunities.forEach((o) => { if (o.contactId === duplicateId) o.contactId = primaryId; });
        db.outreachDrafts.forEach((d) => { if (d.contactId === duplicateId) d.contactId = primaryId; });
        db.tasks.forEach((t) => { if (t.linkedType === 'contact' && t.linkedId === duplicateId) t.linkedId = primaryId; });
        dup.deletedAt = new Date().toISOString();

        db.activities.unshift({
          id: generateId('act'),
          venture: merged.ventures[0] || 'tmpsolves',
          contactId: primaryId,
          channel: 'system',
          type: 'note',
          actorId: auth.user.id,
          actorName: auth.user.name,
          summary: `Merged duplicate record "${dup.fullName}" into "${merged.fullName}".`,
          occurredAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });

        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: 'CONTACTS_MERGED',
          entityType: 'contact',
          entityId: primaryId,
          summary: `Merged "${dup.fullName}" into "${merged.fullName}".`,
        });

        return { contact: merged };
      });
      if ('error' in res) return NextResponse.json({ error: res.error }, { status: res.status });
      return NextResponse.json(res);
    }

    if (action === 'log_activity') {
      const { contactId, venture, channel, type, whatPitched, summary, reply, interestLevel, nextAction, nextFollowUpDate } = body as {
        contactId: string;
        venture?: VentureKey;
        channel?: Activity['channel'];
        type?: Activity['type'];
        whatPitched?: string;
        summary: string;
        reply?: string;
        interestLevel?: Activity['interestLevel'];
        nextAction?: string;
        nextFollowUpDate?: string;
      };
      if (!contactId || !summary?.trim()) {
        return NextResponse.json({ error: 'Contact and summary are required' }, { status: 400 });
      }
      const activity = await mutateDb((db) => {
        const contact = db.contacts.find((c) => c.id === contactId);
        const now = new Date().toISOString();
        const item: Activity = {
          id: generateId('act'),
          venture: venture || contact?.ventures[0] || 'tmpsolves',
          contactId,
          companyId: contact?.companyId,
          channel: channel || 'call',
          type: type || 'note',
          actorId: auth.user.id,
          actorName: auth.user.name,
          whatPitched,
          summary: summary.trim(),
          reply,
          interestLevel,
          nextAction,
          nextFollowUpDate,
          occurredAt: now,
          createdAt: now,
        };
        db.activities.unshift(item);
        if (contact) {
          contact.lastContactedDate = now;
          if (nextFollowUpDate) contact.nextFollowUpDate = nextFollowUpDate;
          contact.updatedAt = now;
        }
        return item;
      });
      return NextResponse.json({ activity }, { status: 201 });
    }

    // Default: Create contact with duplicate warning check
    const parsed = contactCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid contact' }, { status: 400 });
    }

    const res = await mutateDb((db) => {
      const duplicates = findDuplicateContacts(parsed.data, db.contacts);
      if (duplicates.length > 0 && !parsed.data.allowDuplicate) {
        return {
          duplicateWarning: true,
          matches: duplicates.map((d) => ({
            id: d.existing.id,
            fullName: d.existing.fullName,
            companyName: d.existing.companyName,
            email: d.existing.email,
            reasons: d.reasons,
          })),
          status: 409 as const,
        };
      }

      const now = new Date().toISOString();
      const contact: Contact = {
        id: generateId('ct'),
        fullName: parsed.data.fullName,
        roleTitle: parsed.data.roleTitle,
        companyName: parsed.data.companyName,
        country: parsed.data.country,
        city: parsed.data.city,
        email: parsed.data.email,
        emailVerificationStatus: parsed.data.emailVerificationStatus,
        phone: parsed.data.phone,
        whatsapp: parsed.data.whatsapp,
        linkedinUrl: parsed.data.linkedinUrl,
        xUrl: parsed.data.xUrl,
        instagramUrl: parsed.data.instagramUrl,
        website: parsed.data.website,
        contactType: parsed.data.contactType,
        ventures: parsed.data.ventures,
        source: parsed.data.source,
        sourceUrl: parsed.data.sourceUrl,
        leadScore: parsed.data.leadScore,
        qualificationStatus: parsed.data.qualificationStatus,
        trigger: parsed.data.trigger,
        weakPoint: parsed.data.weakPoint,
        ownerId: parsed.data.ownerId || auth.user.id,
        tags: parsed.data.tags,
        doNotContact: parsed.data.doNotContact,
        notes: parsed.data.notes,
        createdBy: auth.user.id,
        updatedBy: auth.user.id,
        createdAt: now,
        updatedAt: now,
      };
      db.contacts.unshift(contact);
      if (contact.doNotContact) {
        runContactOptOutAutomation(db, contact, auth.user.name);
      }
      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: 'CONTACT_CREATED',
        entityType: 'contact',
        entityId: contact.id,
        summary: `Created contact "${contact.fullName}" (${contact.companyName}).`,
      });
      return { contact };
    });

    if ('duplicateWarning' in res) {
      return NextResponse.json(res, { status: res.status });
    }
    return NextResponse.json(res, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Contact action failed' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = (await req.json()) as Partial<Contact> & { id: string; softDelete?: boolean };
    if (!body.id) return NextResponse.json({ error: 'Contact ID required' }, { status: 400 });

    const res = await mutateDb((db) => {
      const contact = db.contacts.find((c) => c.id === body.id && !c.deletedAt);
      if (!contact) return { error: 'Contact not found', status: 404 as const };

      if (body.softDelete) {
        contact.deletedAt = new Date().toISOString();
        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: 'CONTACT_SOFT_DELETED',
          entityType: 'contact',
          entityId: contact.id,
          summary: `Soft-deleted contact "${contact.fullName}".`,
        });
        return { ok: true };
      }

      const prevDnc = contact.doNotContact;
      Object.assign(contact, {
        fullName: body.fullName ?? contact.fullName,
        roleTitle: body.roleTitle ?? contact.roleTitle,
        companyName: body.companyName ?? contact.companyName,
        email: body.email ?? contact.email,
        phone: body.phone ?? contact.phone,
        whatsapp: body.whatsapp ?? contact.whatsapp,
        notes: body.notes ?? contact.notes,
        doNotContact: typeof body.doNotContact === 'boolean' ? body.doNotContact : contact.doNotContact,
        dncReason: body.dncReason ?? contact.dncReason,
        updatedBy: auth.user.id,
        updatedAt: new Date().toISOString(),
      });

      if (!prevDnc && contact.doNotContact) {
        runContactOptOutAutomation(db, contact, auth.user.name);
      }

      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: !prevDnc && contact.doNotContact ? 'CONTACT_DNC_ENABLED' : 'CONTACT_UPDATED',
        entityType: 'contact',
        entityId: contact.id,
        summary: `Updated contact "${contact.fullName}" (DNC: ${contact.doNotContact}).`,
      });

      return { contact };
    });

    if ('error' in res) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json(res);
  } catch {
    return NextResponse.json({ error: 'Failed to update contact' }, { status: 500 });
  }
}
