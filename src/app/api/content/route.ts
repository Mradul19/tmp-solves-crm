import { NextResponse } from 'next/server';
import { generateId } from '@/lib/auth/crypto';
import { requireAuth } from '@/lib/auth/provider';
import { runContentPublishedAutomation, runRecordingCompleteAutomation } from '@/lib/domain/automations';
import { appendAudit, mutateDb } from '@/lib/store/repository';
import type { ContentItem, Episode, VentureKey } from '@/lib/types';

export async function POST(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const kind = body.kind === 'episode' ? 'episode' : 'content';

    if (kind === 'episode') {
      if (!body.title?.trim() || !body.guestName?.trim()) {
        return NextResponse.json({ error: 'Episode title and guest name required.' }, { status: 400 });
      }
      const episode = await mutateDb((db) => {
        const now = new Date().toISOString();
        const item: Episode = {
          id: generateId('ep'),
          title: body.title.trim(),
          venture: body.venture === 'tanktotable' ? 'tanktotable' : 'mpshow',
          guestName: body.guestName.trim(),
          companyName: body.companyName || '',
          recordingDate: body.recordingDate || now,
          venue: body.venue || 'Studio TBD',
          rawFootageLink: body.rawFootageLink || '',
          editStatus: 'awaiting_footage',
          clipsCount: 0,
          collabStatus: 'pending',
          publishDate: body.publishDate || new Date(Date.now() + 14 * 86400 * 1000).toISOString(),
          youtubeLink: '',
          spotifyLink: '',
          testimonialCaptured: false,
          notes: body.notes || '',
          status: 'scheduled',
          createdAt: now,
          updatedAt: now,
        };
        db.episodes.unshift(item);
        appendAudit(db, {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: 'EPISODE_CREATED',
          entityType: 'episode',
          entityId: item.id,
          summary: `Created episode "${item.title}".`,
        });
        return item;
      });
      return NextResponse.json({ episode }, { status: 201 });
    }

    if (!body.title?.trim()) {
      return NextResponse.json({ error: 'Content title required.' }, { status: 400 });
    }
    const content = await mutateDb((db) => {
      const now = new Date().toISOString();
      const item: ContentItem = {
        id: generateId('cn'),
        title: body.title.trim(),
        venture: (body.venture as VentureKey) || 'tmpsolves',
        platform: body.platform || 'LinkedIn',
        pillar: body.pillar || 'Founder Authority',
        hook: body.hook || '',
        script: body.script || '',
        ownerId: body.ownerId || auth.user.id,
        editorId: body.editorId || db.users.find((u) => u.role === 'editor')?.id || auth.user.id,
        editDeadline: body.editDeadline || new Date(Date.now() + 5 * 86400 * 1000).toISOString(),
        approvalStatus: 'draft',
        status: 'planned',
        scheduledPublishDate: body.scheduledPublishDate || new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
        rawFootageLink: body.rawFootageLink || '',
        referenceVideoLink: body.referenceVideoLink || '',
        ctaKeyword: body.ctaKeyword || '',
        metrics: { views: 0, comments: 0, shares: 0, saves: 0, profileVisits: 0, dms: 0, callsAttributed: 0 },
        createdBy: auth.user.id,
        createdAt: now,
        updatedAt: now,
      };
      db.contentItems.unshift(item);
      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: 'CONTENT_CREATED',
        entityType: 'content',
        entityId: item.id,
        summary: `Created content item "${item.title}".`,
      });
      return item;
    });
    return NextResponse.json({ content }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to create content/episode' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAuth({ allowReadOnly: false });
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { kind, id, action } = body as { kind?: 'content' | 'episode'; id: string; action?: string };
    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    const res = await mutateDb((db) => {
      const now = new Date().toISOString();
      if (kind === 'episode') {
        const ep = db.episodes.find((e) => e.id === id);
        if (!ep) return { error: 'Episode not found', status: 404 as const };

        if (action === 'recording_complete') {
          ep.status = 'recorded';
          ep.editStatus = 'rough_cut';
          runRecordingCompleteAutomation(
            db,
            { id: ep.id, title: ep.title, venture: ep.venture, editDeadline: ep.publishDate, kind: 'episode' },
            auth.user.name
          );
        } else if (action === 'publish') {
          ep.status = 'published';
          ep.editStatus = 'final_approved';
          if (body.youtubeLink) ep.youtubeLink = body.youtubeLink;
          runContentPublishedAutomation(db, ep, auth.user.name);
        } else {
          Object.assign(ep, {
            editStatus: body.editStatus ?? ep.editStatus,
            collabStatus: body.collabStatus ?? ep.collabStatus,
            youtubeLink: body.youtubeLink ?? ep.youtubeLink,
            spotifyLink: body.spotifyLink ?? ep.spotifyLink,
            rawFootageLink: body.rawFootageLink ?? ep.rawFootageLink,
            testimonialCaptured:
              typeof body.testimonialCaptured === 'boolean' ? body.testimonialCaptured : ep.testimonialCaptured,
          });
        }
        ep.updatedAt = now;
        return { episode: ep };
      }

      const item = db.contentItems.find((c) => c.id === id);
      if (!item) return { error: 'Content item not found', status: 404 as const };

      if (action === 'recording_complete') {
        item.status = 'recorded';
        runRecordingCompleteAutomation(
          db,
          { id: item.id, title: item.title, venture: item.venture, editDeadline: item.editDeadline, kind: 'content' },
          auth.user.name
        );
      } else if (action === 'publish') {
        item.status = 'published';
        if (body.publishedLink) item.publishedLink = body.publishedLink;
        runContentPublishedAutomation(db, item, auth.user.name);
      } else {
        if (body.approvalStatus) item.approvalStatus = body.approvalStatus;
        if (body.status) item.status = body.status;
        if (body.revisionNotes !== undefined) item.revisionNotes = body.revisionNotes;
        if (body.metrics) item.metrics = { ...item.metrics, ...body.metrics };
      }
      item.updatedAt = now;
      appendAudit(db, {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: 'CONTENT_UPDATED',
        entityType: 'content',
        entityId: item.id,
        summary: `Updated "${item.title}" (${action || item.status}).`,
      });
      return { content: item };
    });

    if ('error' in res) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json(res);
  } catch {
    return NextResponse.json({ error: 'Failed to update content/episode' }, { status: 500 });
  }
}
