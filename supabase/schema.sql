-- =============================================================================
-- TMPSolves Command Centre — Production Supabase PostgreSQL Schema
-- Safe to run in Supabase SQL Editor (idempotent with IF NOT EXISTS).
-- Security model:
--   - RLS is ENABLED on every table in `public`.
--   - Direct `anon` / `authenticated` REST access is REVOKED by default so
--     financial, contact, and admin tables can never be leaked to browsers.
--   - All reads/writes flow through authenticated Next.js server API routes
--     using the server-only SUPABASE_SERVICE_ROLE_KEY with RBAC & redaction.
-- =============================================================================

create table if not exists public.workspace_settings (
  id text primary key default 'default',
  workspace_name text not null default 'TMPSolves Command Centre',
  default_timezone text not null default 'Asia/Kolkata',
  quiet_hours_start text not null default '22:30',
  quiet_hours_end text not null default '08:00',
  escalation_delay_hours integer not null default 2,
  allow_external_import_api boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.users (
  id text primary key,
  auth_user_id uuid unique, -- optional link to auth.users(id) when Supabase Auth sync is enabled
  email text unique not null,
  password_hash text not null,
  name text not null,
  initials text not null,
  title text not null,
  role text not null check (role in ('admin','cto','bd','founders_office','editor','viewer')),
  active boolean not null default true,
  permissions jsonb not null default '[]'::jsonb,
  whatsapp_number text not null default '',
  whatsapp_opt_in boolean not null default false,
  whatsapp_opt_in_date timestamptz,
  reminders_paused boolean not null default false,
  timezone text not null default 'Asia/Kolkata',
  invite_token text,
  invite_accepted boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.companies (
  id text primary key,
  name text not null,
  website text not null default '',
  country text not null default '',
  city text not null default '',
  industry text not null default '',
  niche text not null default '',
  founder_name text not null default '',
  team_size text not null default '',
  revenue_signal text not null default '',
  funding_signal text not null default '',
  marketing_weakness text not null default '',
  source text not null default '',
  source_url text not null default '',
  qualification_score integer not null default 50,
  owner_id text not null default '',
  ventures jsonb not null default '["tmpsolves"]'::jsonb,
  notes text not null default '',
  created_by text not null default '',
  updated_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.contacts (
  id text primary key,
  full_name text not null,
  role_title text not null default '',
  company_id text,
  company_name text not null default '',
  country text not null default '',
  city text not null default '',
  email text not null default '',
  email_verification_status text not null default 'unknown'
    check (email_verification_status in ('verified','unverified','risky','unknown')),
  phone text not null default '',
  whatsapp text not null default '',
  linkedin_url text not null default '',
  x_url text not null default '',
  instagram_url text not null default '',
  website text not null default '',
  contact_type text not null default 'prospect'
    check (contact_type in ('prospect','client','podcast_guest','partner','creator','investor','vendor','team','other')),
  ventures jsonb not null default '["tmpsolves"]'::jsonb,
  source text not null default '',
  source_url text not null default '',
  lead_score integer not null default 50,
  qualification_status text not null default 'unqualified'
    check (qualification_status in ('unqualified','qualified','priority','disqualified')),
  trigger_note text not null default '',
  weak_point text not null default '',
  last_contacted_date timestamptz,
  next_follow_up_date timestamptz,
  owner_id text not null default '',
  tags jsonb not null default '[]'::jsonb,
  do_not_contact boolean not null default false,
  dnc_reason text,
  notes text not null default '',
  created_by text not null default '',
  updated_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_contacts_email_lower on public.contacts (lower(email)) where deleted_at is null and email <> '';
create index if not exists idx_contacts_linkedin_lower on public.contacts (lower(linkedin_url)) where deleted_at is null and linkedin_url <> '';
create index if not exists idx_contacts_owner on public.contacts (owner_id) where deleted_at is null;

create table if not exists public.opportunities (
  id text primary key,
  title text not null,
  contact_id text not null,
  contact_name text not null,
  company_id text,
  company_name text not null default '',
  venture text not null check (venture in ('tmpsolves','mpshow','tanktotable','captable')),
  owner_id text not null default '',
  stage text not null,
  estimated_value numeric(12,2) not null default 0,
  currency text not null default 'USD',
  probability integer not null default 30,
  expected_close_date text not null default '',
  source text not null default '',
  offer text not null default '',
  next_action text not null default '',
  next_action_date text not null default '',
  last_activity_date timestamptz not null default now(),
  loss_reason text,
  notes text not null default '',
  feature_fee numeric(12,2),
  payment_status text,
  recording_date text,
  studio text,
  collab_commitments text,
  publish_date text,
  episode_link text,
  testimonial_status text,
  shark_tank_season text,
  shark_tank_episode text,
  air_date text,
  target_publish_date text,
  intro_source text,
  collab_status text,
  sponsor_relevance text,
  event_name text,
  attended boolean,
  created_by text not null default '',
  updated_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_opportunities_venture_stage on public.opportunities (venture, stage) where deleted_at is null;

create table if not exists public.outreach_campaigns (
  id text primary key,
  name text not null,
  venture text not null check (venture in ('tmpsolves','mpshow','tanktotable','captable')),
  channel text not null check (channel in ('email','linkedin','x','instagram','whatsapp')),
  description text not null default '',
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.outreach_drafts (
  id text primary key,
  campaign_id text not null,
  campaign_name text not null,
  batch_label text not null default '',
  contact_id text not null,
  contact_name text not null,
  role_title text not null default '',
  company_name text not null default '',
  location text not null default '',
  venture text not null check (venture in ('tmpsolves','mpshow','tanktotable','captable')),
  channel text not null check (channel in ('email','linkedin','x','instagram','whatsapp')),
  lead_score integer not null default 50,
  qualification_reason text not null default '',
  source_label text not null default '',
  source_url text not null default '',
  trigger_note text not null default '',
  weak_point text not null default '',
  subject text not null default '',
  body text not null,
  proof_claim text not null default '',
  proof_asset_id text,
  proof_verified boolean not null default false,
  permission_recorded boolean not null default false,
  status text not null default 'pending'
    check (status in ('pending','approved','edited_approved','rejected','parked','sent')),
  sequence_step integer not null default 1,
  reviewer_id text,
  review_date timestamptz,
  review_note text,
  sent_date timestamptz,
  sent_by text,
  reply_status text not null default 'none'
    check (reply_status in ('none','replied','positive','objection','opted_out')),
  reply_summary text,
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_outreach_drafts_status on public.outreach_drafts (status, venture);
create index if not exists idx_outreach_drafts_contact on public.outreach_drafts (contact_id);

create table if not exists public.tasks (
  id text primary key,
  title text not null,
  outcome text not null,
  venture text not null check (venture in ('tmpsolves','mpshow','tanktotable','captable')),
  category text not null default 'general',
  owner_id text not null,
  collaborator_ids jsonb not null default '[]'::jsonb,
  priority text not null default 'normal' check (priority in ('urgent','high','normal','low')),
  status text not null default 'not_started'
    check (status in ('not_started','in_progress','waiting','blocked','review','done')),
  due_date timestamptz not null,
  linked_type text,
  linked_id text,
  linked_label text,
  dependency text,
  blocker_reason text,
  unblocker_id text,
  last_update text not null default '',
  last_updated_at timestamptz not null default now(),
  next_update_due timestamptz,
  proof_of_completion text,
  admin_override_reason text,
  created_by text not null default '',
  assigned_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_tasks_owner_status on public.tasks (owner_id, status) where deleted_at is null;
create index if not exists idx_tasks_due_date on public.tasks (due_date) where deleted_at is null and status <> 'done';

create table if not exists public.task_updates (
  id text primary key,
  task_id text not null references public.tasks(id) on delete cascade,
  author_id text not null,
  author_name text not null,
  note text not null,
  from_status text,
  to_status text,
  proof_link text,
  created_at timestamptz not null default now()
);

create index if not exists idx_task_updates_task_id on public.task_updates (task_id, created_at desc);

create table if not exists public.activities (
  id text primary key,
  venture text not null check (venture in ('tmpsolves','mpshow','tanktotable','captable')),
  contact_id text not null,
  company_id text,
  deal_id text,
  channel text not null,
  type text not null,
  actor_id text not null,
  actor_name text not null,
  what_pitched text,
  summary text not null,
  reply text,
  interest_level text,
  next_action text,
  next_follow_up_date text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_activities_contact on public.activities (contact_id, occurred_at desc);

create table if not exists public.meetings (
  id text primary key,
  title text not null,
  venture text not null check (venture in ('tmpsolves','mpshow','tanktotable','captable')),
  meeting_type text not null default 'sales_call',
  contact_id text,
  contact_name text not null default '',
  company_name text not null default '',
  owner_id text not null,
  participant_ids jsonb not null default '[]'::jsonb,
  start_time timestamptz not null,
  duration_minutes integer not null default 30,
  timezone text not null default 'Asia/Kolkata',
  meeting_link text not null default '',
  location text not null default '',
  purpose text not null default '',
  prep_notes text not null default '',
  outcome text,
  decisions text,
  next_action text,
  follow_up_date text,
  recording_link text,
  status text not null default 'scheduled' check (status in ('scheduled','done','cancelled','no_show')),
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_meetings_start_time on public.meetings (start_time);

create table if not exists public.content_items (
  id text primary key,
  title text not null,
  venture text not null check (venture in ('tmpsolves','mpshow','tanktotable','captable')),
  platform text not null,
  pillar text not null default '',
  hook text not null default '',
  script text not null default '',
  owner_id text not null,
  editor_id text not null,
  shoot_date text,
  edit_deadline text not null,
  approval_status text not null default 'draft',
  status text not null default 'planned',
  scheduled_publish_date text not null,
  published_link text,
  raw_footage_link text,
  reference_video_link text,
  caption text,
  pinned_comment text,
  cta_keyword text,
  cta_resource text,
  revision_notes text,
  metrics jsonb not null default '{"views":0,"comments":0,"shares":0,"saves":0,"profileVisits":0,"dms":0,"callsAttributed":0}'::jsonb,
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.episodes (
  id text primary key,
  title text not null,
  venture text not null check (venture in ('mpshow','tanktotable')),
  guest_contact_id text,
  guest_name text not null,
  company_name text not null default '',
  recording_date text not null,
  venue text not null default '',
  raw_footage_link text not null default '',
  edit_status text not null default 'awaiting_footage',
  clips_count integer not null default 0,
  collab_status text not null default 'pending',
  publish_date text not null,
  youtube_link text not null default '',
  spotify_link text not null default '',
  testimonial_captured boolean not null default false,
  notes text not null default '',
  status text not null default 'scheduled',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id text primary key,
  name text not null,
  client_name text not null,
  company_name text not null default '',
  contact_id text,
  deal_id text,
  venture text not null check (venture in ('tmpsolves','mpshow','tanktotable','captable')),
  offer_sold text not null default '',
  start_date text not null,
  target_completion_date text not null,
  owner_id text not null,
  milestones jsonb not null default '[]'::jsonb,
  deliverables jsonb not null default '[]'::jsonb,
  assets_received text not null default '',
  blockers text not null default '',
  review_status text not null default 'on_track',
  launch_link text not null default '',
  case_study_status text not null default 'not_started',
  testimonial_status text not null default 'not_started',
  retainer_status text not null default 'none',
  progress integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id text primary key,
  invoice_number text unique not null,
  client_name text not null,
  company_name text not null default '',
  venture text not null check (venture in ('tmpsolves','mpshow','tanktotable','captable')),
  deal_id text,
  project_id text,
  owner_id text not null,
  amount numeric(12,2) not null default 0,
  currency text not null default 'USD',
  issue_date text not null,
  due_date text not null,
  status text not null default 'sent' check (status in ('draft','sent','overdue','partial','paid','void')),
  payment_method text,
  received_date text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.proof_assets (
  id text primary key,
  client_name text not null,
  company_name text not null default '',
  venture text not null check (venture in ('tmpsolves','mpshow','tanktotable','captable')),
  result text not null,
  metric_number text not null default '',
  timeframe text not null default '',
  verified boolean not null default false,
  permission_status text not null default 'pending' check (permission_status in ('pending','approved','internal_only','denied')),
  public_use_allowed boolean not null default false,
  testimonial_link text not null default '',
  video_link text not null default '',
  allowed_channels jsonb not null default '["Internal Only"]'::jsonb,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.suppressions (
  id text primary key,
  contact_id text,
  identifier text not null,
  reason text not null default '',
  source text not null default '',
  added_by text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_suppressions_identifier on public.suppressions (lower(identifier));

create table if not exists public.whatsapp_rules (
  id text primary key,
  key text unique not null,
  label text not null,
  description text not null default '',
  enabled boolean not null default true,
  template_name text not null,
  schedule_label text not null default ''
);

create table if not exists public.notification_deliveries (
  id text primary key,
  dedupe_key text unique not null,
  rule_key text not null,
  rule_label text not null,
  recipient_user_id text not null,
  recipient_name text not null,
  recipient_phone text not null,
  channel text not null default 'whatsapp',
  provider text not null default 'mock',
  message text not null,
  crm_link text not null,
  status text not null,
  attempts integer not null default 1,
  error text,
  created_at timestamptz not null default now()
);

create index if not exists idx_notif_deliveries_created on public.notification_deliveries (created_at desc);

create table if not exists public.automation_logs (
  id text primary key,
  rule text not null,
  trigger_entity text not null,
  detail text not null,
  dedupe_key text,
  actor_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_automation_logs_created on public.automation_logs (created_at desc);

create table if not exists public.audit_logs (
  id text primary key,
  actor_id text not null,
  actor_name text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  summary text not null,
  before_state text,
  after_state text,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);

create table if not exists public.import_jobs (
  id text primary key,
  kind text not null,
  file_name text not null,
  total_rows integer not null default 0,
  imported_count integer not null default 0,
  skipped_count integer not null default 0,
  duplicate_count integer not null default 0,
  warnings jsonb not null default '[]'::jsonb,
  imported_by text not null default '',
  created_at timestamptz not null default now()
);

-- =============================================================================
-- ROW LEVEL SECURITY & LEAST-PRIVILEGE GRANTS
-- Lock down direct PostgREST access for anon/authenticated.
-- Server API routes use SUPABASE_SERVICE_ROLE_KEY (server-only, never exposed).
-- =============================================================================
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'workspace_settings','users','companies','contacts','opportunities',
    'outreach_campaigns','outreach_drafts','tasks','task_updates','activities',
    'meetings','content_items','episodes','projects','invoices','proof_assets',
    'suppressions','whatsapp_rules','notification_deliveries','automation_logs',
    'audit_logs','import_jobs'
  ] loop
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('revoke all on table public.%I from anon, authenticated;', tbl);
    execute format('grant select, insert, update, delete on table public.%I to service_role;', tbl);
  end loop;
end $$;
