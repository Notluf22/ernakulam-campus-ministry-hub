-- =============================================================================
-- 0005_event_visit_assignments.sql
-- Ernakulam Campus Ministry Hub — Campus Gathering Visit Assignments
--
-- Privacy & Security:
--   * Strictly private to active Ernakulam Campus Team members via Postgres RLS
--     (anon and unassigned users see ZERO rows).
--   * Only active admins can create or delete visit assignments or record
--     reminder dispatches.
--   * Assigned active team members can update ONLY status
--     ('confirmed' | 'declined' | 'completed'), notes, and responded_at on
--     their own assignment — enforced by BEFORE UPDATE trigger
--     protect_visit_assignment_fields().
--   * All lifecycle actions (visit.assigned, visit.updated, visit.reminded,
--     visit.unassigned) are logged to public.audit_logs.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Table: public.event_visit_assignments
-- -----------------------------------------------------------------------------

create table if not exists public.event_visit_assignments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  assignee_profile_id uuid,
  assignee_name text not null,
  assignee_phone text,
  status text not null default 'assigned',
  notes text,
  assigned_by uuid,
  reminder_sent_at timestamptz,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint event_visit_assignments_event_id_fkey
    foreign key (event_id) references public.events(id) on delete cascade,
  constraint event_visit_assignments_assignee_profile_id_fkey
    foreign key (assignee_profile_id) references public.profiles(id) on delete set null,
  constraint event_visit_assignments_assigned_by_fkey
    foreign key (assigned_by) references public.profiles(id) on delete set null,
  constraint event_visit_assignments_assignee_name_nonempty
    check (length(trim(assignee_name)) > 0),
  constraint event_visit_assignments_status_valid
    check (status in ('assigned', 'confirmed', 'declined', 'completed'))
);

comment on table public.event_visit_assignments is
  'Private campus-gathering visit assignments for Ernakulam Campus Team members (strictly isolated via RLS).';

-- -----------------------------------------------------------------------------
-- 2. Indexes (FK indexes, assignee lookup, and duplicate prevention)
-- -----------------------------------------------------------------------------

create index if not exists idx_visit_assignments_event
  on public.event_visit_assignments (event_id);

create index if not exists idx_visit_assignments_assignee
  on public.event_visit_assignments (assignee_profile_id)
  where assignee_profile_id is not null;

create index if not exists idx_visit_assignments_assigned_by
  on public.event_visit_assignments (assigned_by)
  where assigned_by is not null;

create unique index if not exists uq_visit_assignments_event_profile
  on public.event_visit_assignments (event_id, assignee_profile_id)
  where assignee_profile_id is not null;

-- -----------------------------------------------------------------------------
-- 3. Row-Level Security Policies
-- -----------------------------------------------------------------------------

alter table public.event_visit_assignments enable row level security;

-- Active team members (core_team, coordinator, admin) can read visit assignments.
-- Public (anon) and unassigned/inactive users see zero rows.
drop policy if exists event_visit_assignments_team_select on public.event_visit_assignments;
create policy event_visit_assignments_team_select
  on public.event_visit_assignments
  for select
  to authenticated
  using ((select public.is_active_team_member()));

-- Admin-only assignment creation
drop policy if exists event_visit_assignments_admin_insert on public.event_visit_assignments;
create policy event_visit_assignments_admin_insert
  on public.event_visit_assignments
  for insert
  to authenticated
  with check ((select public.is_admin()));

-- Admin-only assignment deletion
drop policy if exists event_visit_assignments_admin_delete on public.event_visit_assignments;
create policy event_visit_assignments_admin_delete
  on public.event_visit_assignments
  for delete
  to authenticated
  using ((select public.is_admin()));

-- Admin can update any assignment; assigned active team member can respond to their own
-- (column-level immutability for non-admins enforced by protect_visit_assignment_fields())
drop policy if exists event_visit_assignments_update on public.event_visit_assignments;
create policy event_visit_assignments_update
  on public.event_visit_assignments
  for update
  to authenticated
  using (
    (select public.is_admin())
    or (
      assignee_profile_id = (select auth.uid())
      and (select public.is_active_team_member())
    )
  )
  with check (
    (select public.is_admin())
    or (
      assignee_profile_id = (select auth.uid())
      and (select public.is_active_team_member())
    )
  );

-- -----------------------------------------------------------------------------
-- 4. Triggers: updated_at, field protection & audit logging
-- -----------------------------------------------------------------------------

-- Reuse public.set_updated_at() from 0004_triggers_and_functions.sql
drop trigger if exists event_visit_assignments_set_updated_at on public.event_visit_assignments;
create trigger event_visit_assignments_set_updated_at
  before update on public.event_visit_assignments
  for each row
  execute function public.set_updated_at();

-- Block non-admin updates to protected assignment metadata & enforce allowed response statuses
create or replace function public.protect_visit_assignment_fields()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_is_privileged boolean;
begin
  -- SECURITY INVOKER ensures current_user reflects the actual executing role
  v_is_privileged :=
    public.is_admin()
    or current_user in ('postgres', 'supabase_admin', 'service_role');

  if not v_is_privileged then
    if new.id is distinct from old.id
       or new.event_id is distinct from old.event_id
       or new.assignee_profile_id is distinct from old.assignee_profile_id
       or new.assignee_name is distinct from old.assignee_name
       or new.assignee_phone is distinct from old.assignee_phone
       or new.assigned_by is distinct from old.assigned_by
       or new.reminder_sent_at is distinct from old.reminder_sent_at
       or new.created_at is distinct from old.created_at then
      raise exception 'Forbidden: non-admin team members can only update status, notes, and responded_at on their own visit assignment'
        using errcode = '42501';
    end if;

    if new.status is distinct from old.status
       and new.status not in ('confirmed', 'declined', 'completed') then
      raise exception 'Forbidden: team members can only set status to confirmed, declined, or completed'
        using errcode = '42501';
    end if;

    if new.status is distinct from old.status
       and new.status in ('confirmed', 'declined', 'completed')
       and new.responded_at is not distinct from old.responded_at then
      new.responded_at := now();
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.protect_visit_assignment_fields() from public, anon, authenticated;

drop trigger if exists event_visit_assignments_protect_fields on public.event_visit_assignments;
create trigger event_visit_assignments_protect_fields
  before update on public.event_visit_assignments
  for each row
  execute function public.protect_visit_assignment_fields();

-- Audit logging for visit assignment lifecycle (append-only into public.audit_logs)
create or replace function public.log_visit_assignment_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid;
  v_actor_email text;
begin
  v_actor_id := auth.uid();

  if v_actor_id is not null then
    select p.email into v_actor_email
    from public.profiles p
    where p.id = v_actor_id;
  end if;

  v_actor_email := coalesce(v_actor_email, 'system');

  if tg_op = 'INSERT' then
    insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata)
    values (
      v_actor_id,
      v_actor_email,
      'visit.assigned',
      'event_visit_assignment',
      new.id::text,
      jsonb_build_object(
        'event_id', new.event_id,
        'assignee_profile_id', new.assignee_profile_id,
        'assignee_name', new.assignee_name,
        'status', new.status,
        'notes', new.notes
      )
    );

  elsif tg_op = 'UPDATE' then
    if old.reminder_sent_at is distinct from new.reminder_sent_at then
      insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata)
      values (
        v_actor_id,
        v_actor_email,
        'visit.reminded',
        'event_visit_assignment',
        new.id::text,
        jsonb_build_object(
          'event_id', new.event_id,
          'assignee_profile_id', new.assignee_profile_id,
          'assignee_name', new.assignee_name,
          'reminder_sent_at', new.reminder_sent_at
        )
      );
    end if;

    if old.status is distinct from new.status
       or old.notes is distinct from new.notes
       or old.assignee_profile_id is distinct from new.assignee_profile_id
       or old.assignee_name is distinct from new.assignee_name
       or old.assignee_phone is distinct from new.assignee_phone then
      insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata)
      values (
        v_actor_id,
        v_actor_email,
        'visit.updated',
        'event_visit_assignment',
        new.id::text,
        jsonb_build_object(
          'event_id', new.event_id,
          'assignee_profile_id', new.assignee_profile_id,
          'assignee_name', new.assignee_name,
          'old_status', old.status,
          'new_status', new.status,
          'notes', new.notes,
          'responded_at', new.responded_at
        )
      );
    end if;

  elsif tg_op = 'DELETE' then
    insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata)
    values (
      v_actor_id,
      v_actor_email,
      'visit.unassigned',
      'event_visit_assignment',
      old.id::text,
      jsonb_build_object(
        'event_id', old.event_id,
        'assignee_profile_id', old.assignee_profile_id,
        'assignee_name', old.assignee_name,
        'status', old.status
      )
    );
  end if;

  return coalesce(new, old);
end;
$$;

revoke all on function public.log_visit_assignment_audit() from public, anon, authenticated;

drop trigger if exists event_visit_assignments_audit_log on public.event_visit_assignments;
create trigger event_visit_assignments_audit_log
  after insert or update or delete on public.event_visit_assignments
  for each row
  execute function public.log_visit_assignment_audit();
