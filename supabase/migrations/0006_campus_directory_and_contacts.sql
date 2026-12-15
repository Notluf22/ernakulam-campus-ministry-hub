-- =============================================================================
-- 0006_campus_directory_and_contacts.sql
-- Ernakulam Campus Ministry Hub — Expanded 48-Campus Directory & Team-Only
-- Internal Contact Details (Phone Numbers, Core Meeting Schedules, CCT Owners)
--
-- Privacy & Security:
--   * Public `public.campuses` exposes ONLY public-safe fields (campus names,
--     category, area, Google Maps link, public gathering schedule, and public
--     first/display contact name — NEVER phone numbers or core meeting times).
--   * `public.campus_internal_details` holds strictly private team fields:
--     `core_meeting_day`, `core_meeting_time`, `contact_phone`, and
--     `cct_responsible`.
--   * RLS on `public.campus_internal_details` allows SELECT ONLY for active
--     team members (`is_active_team_member()`), and INSERT/UPDATE/DELETE ONLY
--     for active admins (`is_admin()`). `anon` and `unassigned` see ZERO rows.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extend public.campuses with public-safe tier & contact name columns
-- -----------------------------------------------------------------------------

alter table public.campuses
  add column if not exists category text not null default 'core_team_campus';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'campuses_category_valid'
      and conrelid = 'public.campuses'::regclass
  ) then
    alter table public.campuses
      add constraint campuses_category_valid
      check (category in ('core_team_campus', 'jy_presence'));
  end if;
end $$;

alter table public.campuses
  add column if not exists contact_person text;

comment on column public.campuses.category is
  'Directory tier: core_team_campus (active core team unit) or jy_presence (Jesus Youth campus presence).';

comment on column public.campuses.contact_person is
  'Public-safe display/first name of campus contact. Phone numbers MUST NEVER be stored in public.campuses.';

-- -----------------------------------------------------------------------------
-- 2. Create public.campus_internal_details (strictly team-only via RLS)
-- -----------------------------------------------------------------------------

create table if not exists public.campus_internal_details (
  campus_id uuid primary key,
  core_meeting_day text,
  core_meeting_time text,
  contact_phone text,
  cct_responsible text,
  updated_at timestamptz not null default now(),

  constraint campus_internal_details_campus_id_fkey
    foreign key (campus_id) references public.campuses(id) on delete cascade
);

comment on table public.campus_internal_details is
  'Strictly private Ernakulam Campus Team details: core team meeting day/time, student contact phone numbers, and CCT responsible assignments.';

-- -----------------------------------------------------------------------------
-- 3. Indexes
-- -----------------------------------------------------------------------------

create index if not exists idx_campuses_category_active
  on public.campuses (is_active, category, short_name);

create index if not exists idx_campus_internal_details_cct
  on public.campus_internal_details (cct_responsible)
  where cct_responsible is not null;

-- -----------------------------------------------------------------------------
-- 4. Row-Level Security on public.campus_internal_details
-- -----------------------------------------------------------------------------

alter table public.campus_internal_details enable row level security;

-- Active team members (core_team, coordinator, admin) only — anon/unassigned see 0 rows
drop policy if exists campus_internal_details_team_select on public.campus_internal_details;
create policy campus_internal_details_team_select
  on public.campus_internal_details
  for select
  to authenticated
  using ((select public.is_active_team_member()));

-- Admin-only writes
drop policy if exists campus_internal_details_admin_insert on public.campus_internal_details;
create policy campus_internal_details_admin_insert
  on public.campus_internal_details
  for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists campus_internal_details_admin_update on public.campus_internal_details;
create policy campus_internal_details_admin_update
  on public.campus_internal_details
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists campus_internal_details_admin_delete on public.campus_internal_details;
create policy campus_internal_details_admin_delete
  on public.campus_internal_details
  for delete
  to authenticated
  using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- 5. Triggers
-- -----------------------------------------------------------------------------

drop trigger if exists campus_internal_details_set_updated_at on public.campus_internal_details;
create trigger campus_internal_details_set_updated_at
  before update on public.campus_internal_details
  for each row
  execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. Migrate existing campuses.core_meeting_day -> campus_internal_details
--    and clear campuses.core_meeting_day so anon queries never see it
-- -----------------------------------------------------------------------------

insert into public.campus_internal_details (campus_id, core_meeting_day)
select c.id, c.core_meeting_day
from public.campuses c
where c.core_meeting_day is not null
on conflict (campus_id) do update
set core_meeting_day = coalesce(
  public.campus_internal_details.core_meeting_day,
  excluded.core_meeting_day
);

update public.campuses
set core_meeting_day = null
where core_meeting_day is not null;
