import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/provider';
import { hasPermission } from '@/lib/auth/rbac';
import { isTaskOverdue } from '@/lib/constants';
import { toCsv } from '@/lib/domain/csv';
import { readDb } from '@/lib/store/repository';

export async function GET(req: Request) {
  const auth = await requireAuth({ permission: 'export_data' });
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const type = url.searchParams.get('type') || 'contacts';
  const db = await readDb();

  if (type === 'backup_json') {
    if (!hasPermission(auth.user, 'manage_settings')) {
      return NextResponse.json({ error: 'Admin permission required for full backup.' }, { status: 403 });
    }
    const safeBackup = {
      ...db,
      users: db.users.map(({ passwordHash: _p, ...rest }) => rest),
    };
    return new NextResponse(JSON.stringify(safeBackup, null, 2), {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': 'attachment; filename="tmpsolves_backup_demo.json"',
      },
    });
  }

  let csv = '';
  let fileName = `tmpsolves_${type}.csv`;
  const userName = (id: string) => db.users.find((u) => u.id === id)?.name || id;

  if (type === 'deals') {
    const canMoney = hasPermission(auth.user, 'view_money');
    csv = toCsv(
      ['Title', 'Contact', 'Company', 'Venture', 'Stage', 'Value', 'Currency', 'Owner', 'Next Action', 'Next Action Date'],
      db.opportunities
        .filter((o) => !o.deletedAt)
        .map((o) => [
          o.title,
          o.contactName,
          o.companyName,
          o.venture,
          o.stage,
          canMoney ? o.estimatedValue : 'REDACTED',
          o.currency,
          userName(o.ownerId),
          o.nextAction,
          o.nextActionDate,
        ])
    );
  } else if (type === 'tasks') {
    csv = toCsv(
      ['Title', 'Outcome', 'Venture', 'Owner', 'Priority', 'Status', 'Due Date', 'Overdue', 'Blocker', 'Proof'],
      db.tasks
        .filter((t) => !t.deletedAt)
        .map((t) => [
          t.title,
          t.outcome,
          t.venture,
          userName(t.ownerId),
          t.priority,
          t.status,
          t.dueDate,
          isTaskOverdue(t),
          t.blockerReason || '',
          t.proofOfCompletion || '',
        ])
    );
  } else if (type === 'activities') {
    csv = toCsv(
      ['Occurred At', 'Venture', 'Channel', 'Type', 'Actor', 'Summary', 'Next Action'],
      db.activities.map((a) => [a.occurredAt, a.venture, a.channel, a.type, a.actorName, a.summary, a.nextAction || ''])
    );
  } else {
    fileName = 'tmpsolves_contacts.csv';
    csv = toCsv(
      ['Full Name', 'Role', 'Company', 'Country', 'City', 'Email', 'Phone', 'LinkedIn', 'Ventures', 'Score', 'DNC', 'Owner'],
      db.contacts
        .filter((c) => !c.deletedAt)
        .map((c) => [
          c.fullName,
          c.roleTitle,
          c.companyName,
          c.country,
          c.city,
          c.email,
          c.phone,
          c.linkedinUrl,
          c.ventures.join('; '),
          c.leadScore,
          c.doNotContact,
          userName(c.ownerId),
        ])
    );
  }

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${fileName}"`,
    },
  });
}
