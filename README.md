# TMPSolves Command Centre

Internal operating system for **Mradul Parmar** and team — built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Three.js 3D Light Glassmorphism**, secure email/password authentication, server-side RBAC, and clean provider abstractions ready for **Supabase** backend integration.

---

## 1. Local Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). You will be redirected to `/login`.

Verify build, types, and tests:

```bash
npm run typecheck
npm test
npm run build
```

---

## 2. Demo Login Accounts (Clearly Labeled `DEMO DATA`)

All demo users share the local seeded password: **`TmpSolves!2026`**

| Name | Email | Role | Access Level |
|---|---|---|---|
| Mradul Parmar | `mradul@tmpsolves.internal` | Admin / Founder | Full access, approvals, money, users, settings, overrides |
| Sparsh | `sparsh@tmpsolves.internal` | CTO / Delivery | Build tasks, deployments, delivery, contacts, deals (money redacted) |
| Bhumi | `bhumi@tmpsolves.internal` | Business Development | Outreach queue, BD follow-ups, contacts, deals (no approve/money) |
| Aanya (Demo) | `aanya@tmpsolves.internal` | Founder's Office | Ops, content, events, coordination (money redacted) |
| Kabir (Demo) | `kabir@tmpsolves.internal` | Video Editor | Assigned videos, edits, footage links, task board |
| Riya (Demo Viewer) | `viewer@tmpsolves.internal` | Viewer | Read-only access across permitted views |

> Note: All seeded records are synthetic demo placeholders. Never send unverified placeholder claims as real client proof.

---

## 3. Environment Variables

See `.env.example` for the full reference:

- `NEXT_PUBLIC_APP_URL` — Base URL used in WhatsApp reminder links
- `SESSION_SECRET` — **Required in production** (generate with `openssl rand -hex 32`)
- `SESSION_TTL_HOURS` — Default session lifetime (`24` hours; Remember Me sets 7 days)
- `DEFAULT_TIMEZONE` — Defaults to `Asia/Kolkata`
- `DATA_STORE_PATH` — Local JSON persistence path before Supabase swap (`.data/tmpsolves-db.json`)
- `OUTREACH_IMPORT_API_KEY` — API key for automated research agent imports (`x-api-key` header on `POST /api/outreach/import`)
- `WHATSAPP_PROVIDER` — `mock` (default) or `meta`
- `WHATSAPP_API_VERSION`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_VERIFY_TOKEN`
- `QUIET_HOURS_START` (`22:30`), `QUIET_HOURS_END` (`08:00`)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` (for Phase 2 Supabase migration)

---

## 4. WhatsApp Business Platform Setup

1. Create a Meta App and enable **WhatsApp Business Cloud API**.
2. Create and submit approved message templates matching the names shown in **WhatsApp & Automations** (`tmps_morning_summary_v1`, `tmps_deadline_2h_v1`, `tmps_task_overdue_v1`, `tmps_overdue_retry_v1`, `tmps_admin_escalation_v1`, `tmps_evening_update_v1`, `tmps_meeting_reminder_v1`, `tmps_followup_due_v1`, `tmps_payment_due_v1`).
3. Set `WHATSAPP_PROVIDER=meta`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, and `WHATSAPP_VERIFY_TOKEN` in `.env.local`.
4. Point Meta Webhook Callback URL to `https://your-domain.com/api/whatsapp/webhook` using the same verify token.
5. Ensure each user has a WhatsApp number and `whatsappOptIn = true` inside **Settings & Users**.

---

## 5. Connecting Supabase (Phase 2)

The entire UI, authentication boundary, RBAC, and repository layer are structured for a clean swap:

1. Apply `supabase/schema.sql` to your Supabase PostgreSQL database.
2. Install `@supabase/supabase-js` and `@supabase/ssr`.
3. Swap `src/lib/auth/provider.ts` to use the Supabase Auth adapter (`src/lib/auth/supabase-adapter.ts`).
4. Replace `src/lib/store/repository.ts` file persistence with Supabase Postgres queries and Row-Level Security (RLS) policies.

---

## 6. External Research Agent Import API

Research agents (such as Claude) can push researched leads + personalized drafts directly into the Approval Inbox:

```bash
curl -X POST http://localhost:3000/api/outreach/import \
  -H "Content-Type: application/json" \
  -H "x-api-key: $OUTREACH_IMPORT_API_KEY" \
  -d '{
    "items": [{
      "fullName": "Founder Name",
      "companyName": "Luxury Realty Co",
      "venture": "tmpsolves",
      "channel": "linkedin",
      "campaignName": "UAE Luxury Batch 5",
      "leadScore": 92,
      "sourceLabel": "Press Release",
      "sourceUrl": "https://example.com/article",
      "trigger": "Launched AED 300M tower",
      "weakPoint": "No founder video or WhatsApp qualification",
      "subject": "Quick founder trust observation",
      "body": "Hi Founder — congrats on the launch..."
    }]
  }'
```

---

## 7. Backup & Restore

- **Export CSV**: Contacts, Deals, Tasks, and Activities have direct CSV export endpoints under `/api/export?type=contacts|deals|tasks|activities`.
- **Full JSON Backup (Admin only)**: Download from **Settings & Users → Backup JSON** (`/api/export?type=backup_json`).
- **Local Store File**: `.data/tmpsolves-db.json` (delete it to reset to fresh demo seed state).

---

## 8. Deployment

1. Deploy to Vercel, Railway, Render, or any Node.js 20+ host.
2. Configure all required environment variables (especially `SESSION_SECRET`).
3. Note: Serverless hosts have ephemeral filesystems — connect **Supabase Postgres** (`DATABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL`) before going live for durable multi-user production storage.
