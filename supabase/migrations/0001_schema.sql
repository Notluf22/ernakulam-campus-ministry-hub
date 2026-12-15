-- =============================================================================
-- 0001_schema.sql
-- Ernakulam Campus Ministry Hub — Core PostgreSQL Schema & Indexes
-- =============================================================================

-- Ensure UUID generation is available
create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Campuses
-- -----------------------------------------------------------------------------
create table if not exists public.campuses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_en text not null,
  name_ml text,
  short_name text not null,
  area text not null,
  maps_url text,
  gathering_day text,
  gathering_time text,
  core_meeting_day text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),

  constraint campuses_code_nonempty check (char_length(btrim(code)) > 0),
  constraint campuses_name_en_nonempty check (char_length(btrim(name_en)) > 0),
  constraint campuses_short_name_nonempty check (char_length(btrim(short_name)) > 0),
  constraint campuses_area_nonempty check (char_length(btrim(area)) > 0)
);

comment on table public.campuses is
  'Ernakulam Jesus Youth campus ministry units and their regular weekly schedules.';

-- -----------------------------------------------------------------------------
-- 2. Profiles (1:1 with auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null default 'unassigned',
  campus_id uuid references public.campuses(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint profiles_role_valid check (
    role in ('unassigned', 'core_team', 'coordinator', 'admin')
  ),
  constraint profiles_email_nonempty check (char_length(btrim(email)) > 0),
  constraint profiles_full_name_nonempty check (char_length(btrim(full_name)) > 0)
);

comment on table public.profiles is
  'Application user profiles linked to Supabase auth.users. Role, campus_id, and is_active can only be modified by admins.';

-- -----------------------------------------------------------------------------
-- 3. Coordinator <-> Campus Assignments (supports multi-campus coordinators)
-- -----------------------------------------------------------------------------
create table if not exists public.coordinator_campuses (
  user_id uuid not null references public.profiles(id) on delete cascade,
  campus_id uuid not null references public.campuses(id) on delete cascade,
  primary key (user_id, campus_id)
);

comment on table public.coordinator_campuses is
  'Maps coordinator profiles to the campuses they are authorized to manage.';

-- -----------------------------------------------------------------------------
-- 4. User Invites (pre-authorized Google emails mapped on first sign-in)
-- -----------------------------------------------------------------------------
create table if not exists public.user_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  role text not null,
  campus_id uuid references public.campuses(id) on delete set null,
  invited_by uuid references public.profiles(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),

  constraint user_invites_role_valid check (
    role in ('core_team', 'coordinator', 'admin')
  ),
  constraint user_invites_email_nonempty check (char_length(btrim(email)) > 0)
);

comment on table public.user_invites is
  'Admin-managed allowlist assigning initial role and campus when an invited Google user signs in.';

-- -----------------------------------------------------------------------------
-- 5. Events (Public Gatherings, Celebrations & Private Core Team Meetings)
-- -----------------------------------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title_en text,
  title_ml text,
  description_en text,
  description_ml text,
  event_type text not null,
  visibility text not null,
  status text not null default 'pending',
  rejection_reason text,
  campus_id uuid not null references public.campuses(id) on delete restrict,
  event_date date not null,
  start_time time not null,
  end_time time,
  venue text not null,
  maps_url text,
  contact_name text,
  contact_phone text,
  poster_path text,
  poster_bucket text,
  recurrence_group_id uuid,
  recurrence_rule text not null default 'none',
  created_by uuid references public.profiles(id) on delete set null,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint events_event_type_valid check (
    event_type in ('gathering', 'celebration', 'core_team_meeting')
  ),
  constraint events_visibility_valid check (
    visibility in ('public', 'core_team')
  ),
  constraint events_status_valid check (
    status in ('pending', 'approved', 'rejected', 'cancelled')
  ),
  constraint events_poster_bucket_valid check (
    poster_bucket is null
    or poster_bucket in ('event-posters-public', 'event-posters-private')
  ),
  constraint events_recurrence_rule_valid check (
    recurrence_rule in ('none', 'weekly', 'monthly')
  ),
  constraint events_title_required check (
    coalesce(nullif(btrim(title_en), ''), nullif(btrim(title_ml), '')) is not null
  ),
  constraint events_venue_nonempty check (
    char_length(btrim(venue)) > 0
  ),
  constraint events_core_team_meeting_private check (
    event_type <> 'core_team_meeting' or visibility = 'core_team'
  ),
  constraint events_core_team_poster_private check (
    visibility <> 'core_team'
    or poster_bucket is null
    or poster_bucket = 'event-posters-private'
  )
);

comment on table public.events is
  'Campus ministry events. Core team meetings are strictly visibility=core_team and isolated via RLS.';

-- -----------------------------------------------------------------------------
-- 6. App Settings (singleton configuration row)
-- -----------------------------------------------------------------------------
create table if not exists public.app_settings (
  id int primary key default 1,
  require_approval_for_core_team_meetings boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),

  constraint app_settings_singleton check (id = 1)
);

comment on table public.app_settings is
  'Singleton ministry-wide workflow settings (id = 1).';

-- Ensure singleton row exists immediately after schema creation
insert into public.app_settings (id, require_approval_for_core_team_meetings)
values (1, false)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 7. Audit Logs (append-only security & moderation trail)
-- -----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),

  constraint audit_logs_action_nonempty check (char_length(btrim(action)) > 0),
  constraint audit_logs_entity_type_nonempty check (char_length(btrim(entity_type)) > 0),
  constraint audit_logs_entity_id_nonempty check (char_length(btrim(entity_id)) > 0)
);

comment on table public.audit_logs is
  'Append-only audit trail for event approvals/rejections/cancellations, role changes, invites, and settings changes.';

-- -----------------------------------------------------------------------------
-- 8. Indexes (composite, partial, expression, and foreign-key indexes)
-- -----------------------------------------------------------------------------

-- Campuses: fast active campus listing
create index if not exists campuses_active_short_name_idx
  on public.campuses (short_name)
  where is_active = true;

-- Profiles: FK index + case-insensitive email & role lookups
create index if not exists profiles_campus_id_idx
  on public.profiles (campus_id)
  where campus_id is not null;

create index if not exists profiles_role_active_idx
  on public.profiles (role, is_active);

create unique index if not exists profiles_email_lower_uidx
  on public.profiles (lower(email));

-- Coordinator campuses: reverse FK index on campus_id (PK already covers user_id)
create index if not exists coordinator_campuses_campus_id_idx
  on public.coordinator_campuses (campus_id, user_id);

-- User invites: case-insensitive unique email lookup + FK indexes
create unique index if not exists user_invites_email_lower_uidx
  on public.user_invites (lower(email));

create index if not exists user_invites_campus_id_idx
  on public.user_invites (campus_id)
  where campus_id is not null;

create index if not exists user_invites_invited_by_idx
  on public.user_invites (invited_by)
  where invited_by is not null;

-- Events: hot mobile feed queries, campus schedules, recurrence, moderation queue & FKs
create index if not exists events_visibility_status_date_time_idx
  on public.events (visibility, status, event_date, start_time);

create index if not exists events_campus_date_idx
  on public.events (campus_id, event_date);

create index if not exists events_recurrence_group_id_idx
  on public.events (recurrence_group_id)
  where recurrence_group_id is not null;

create index if not exists events_created_by_idx
  on public.events (created_by)
  where created_by is not null;

create index if not exists events_approved_by_idx
  on public.events (approved_by)
  where approved_by is not null;

create index if not exists events_pending_queue_idx
  on public.events (event_date, created_at)
  where status = 'pending';

-- App settings: FK index
create index if not exists app_settings_updated_by_idx
  on public.app_settings (updated_by)
  where updated_by is not null;

-- Audit logs: chronological feed + entity history + actor FK index
create index if not exists audit_logs_created_at_desc_idx
  on public.audit_logs (created_at desc);

create index if not exists audit_logs_entity_created_idx
  on public.audit_logs (entity_type, entity_id, created_at desc);

create index if not exists audit_logs_actor_id_idx
  on public.audit_logs (actor_id)
  where actor_id is not null;
