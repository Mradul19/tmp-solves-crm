-- =============================================================================
-- TMPSolves Command Centre — Supabase / PostgreSQL Schema Blueprint
-- Ready for Phase 2 backend migration (not yet executed).
-- Enable pgcrypto for gen_random_uuid()
-- =============================================================================
create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique, -- links to auth.users(id) when Supabase Auth is connected
  email text unique not null,
  name text not null,
  initials text not null,
  title text not null,
  role text not null check (role in ('admin','cto','bd','founders_office','editor','viewer')),
  active boolean not null default true,
  permissions text[] not null default '{}',
  whatsapp_number text,
  whatsapp_opt_in boolean not null default false,
  whatsapp_opt_in_date timestamptz,
  reminders_paused boolean not null default false,
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  website text,
  country text,
  city text,
  industry text,
  niche text,
  founder_name text,
  team_size text,
  revenue_signal text,
  funding_signal text,
  marketing_weakness text,
  source text,
  source_url text,
  qualification_score int not null default 50,
  ventures text[] not null default '{tmpsolves}',
  owner_id uuid references public.users(id),
  notes text,
  created_by uuid references public.users(id),
  updated_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  role_title text,
  company_id uuid references public.companies(id),
  company_name text,
  country text,
  city text,
  email text,
  email_verification_status text not null default 'unknown',
  phone text,
  whatsapp text,
  linkedin_url text,
  x_url text,
  instagram_url text,
  website text,
  contact_type text not null default 'prospect',
  ventures text[] not null default '{tmpsolves}',
  source text,
  source_url text,
  lead_score int not null default 50,
  qualification_status text not null default 'unqualified',
  trigger_note text,
  weak_point text,
  last_contacted_date timestamptz,
  next_follow_up_date timestamptz,
  owner_id uuid references public.users(id),
  tags text[] not null default '{}',
  do_not_contact boolean not null default false,
  dnc_reason text,
  notes text,
  created_by uuid references public.users(id),
  updated_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_contacts_email on public.contacts (lower(email)) where deleted_at is null;
create index if not exists idx_contacts_linkedin on public.contacts (lower(linkedin_url)) where deleted_at is null;

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  contact_id uuid references public.contacts(id),
  company_id uuid references public.companies(id),
  venture text not null check (venture in ('tmpsolves','mpshow','tanktotable','captable')),
  owner_id uuid references public.users(id),
  stage text not null,
  estimated_value numeric(12,2) not null default 0,
  currency text not null default 'USD',
  probability int not null default 30,
  expected_close_date timestamptz,
  source text,
  offer text,
  next_action text not null,
  next_action_date timestamptz not null,
  last_activity_date timestamptz,
  loss_reason text,
  metadata jsonb not null default '{}'::jsonb,
  notes text,
  created_by uuid references public.users(id),
  updated_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.outreach_drafts (
  id uuid primary key default gen_random_uuid(),
  campaign_name text,
  batch_label text,
  contact_id uuid references public.contacts(id),
  venture text not null,
  channel text not null check (channel in ('email','linkedin','x','instagram','whatsapp')),
  lead_score int not null default 50,
  qualification_reason text,
  source_label text,
  source_url text,
  trigger_note text,
  weak_point text,
  subject text,
  body text not null,
  proof_claim text,
  proof_verified boolean not null default false,
  permission_recorded boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','edited_approved','rejected','parked','sent')),
  sequence_step int not null default 1,
  reviewer_id uuid references public.users(id),
  review_date timestamptz,
  sent_date timestamptz,
  sent_by uuid references public.users(id),
  reply_status text not null default 'none',
  reply_summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  outcome text not null,
  venture text not null,
  category text not null default 'general',
  owner_id uuid references public.users(id),
  priority text not null check (priority in ('urgent','high','normal','low')),
  status text not null check (status in ('not_started','in_progress','waiting','blocked','review','done')),
  due_date timestamptz not null,
  linked_type text,
  linked_id text,
  dependency text,
  blocker_reason text,
  unblocker_id uuid references public.users(id),
  proof_of_completion text,
  admin_override_reason text,
  last_update text,
  last_updated_at timestamptz not null default now(),
  created_by uuid references public.users(id),
  assigned_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id text not null,
  actor_name text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  summary text not null,
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);

-- Enable Row-Level Security when Supabase Auth is connected:
alter table public.users enable row level security;
alter table public.companies enable row level security;
alter table public.contacts enable row level security;
alter table public.opportunities enable row level security;
alter table public.outreach_drafts enable row level security;
alter table public.tasks enable row level security;
alter table public.audit_logs enable row level security;
