-- =============================================================================
-- 0004_triggers_and_functions.sql
-- Ernakulam Campus Ministry Hub — Workflow Triggers, Audit Logging & Admin RPCs
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Generic updated_at timestamp trigger
-- -----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

drop trigger if exists events_set_updated_at on public.events;
create trigger events_set_updated_at
  before update on public.events
  for each row
  execute function public.set_updated_at();

drop trigger if exists app_settings_set_updated_at on public.app_settings;
create trigger app_settings_set_updated_at
  before update on public.app_settings
  for each row
  execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. handle_new_user() — Provision profile on auth.users signup & claim invite
-- -----------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
  v_full_name text;
  v_invite public.user_invites%rowtype;
begin
  v_email := lower(btrim(coalesce(new.email, '')));
  if v_email = '' then
    v_email := new.id::text || '@unknown.local';
  end if;

  v_full_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(v_email, '@', 1), ''),
    'Member'
  );

  select *
  into v_invite
  from public.user_invites
  where lower(email) = v_email
    and accepted_at is null
  limit 1;

  if found then
    insert into public.profiles (id, email, full_name, role, campus_id, is_active)
    values (new.id, v_email, v_full_name, v_invite.role, v_invite.campus_id, true)
    on conflict (id) do update
    set
      email = excluded.email,
      full_name = excluded.full_name,
      role = excluded.role,
      campus_id = excluded.campus_id,
      is_active = true,
      updated_at = now();

    update public.user_invites
    set accepted_at = now()
    where id = v_invite.id;

    if v_invite.role = 'coordinator' and v_invite.campus_id is not null then
      insert into public.coordinator_campuses (user_id, campus_id)
      values (new.id, v_invite.campus_id)
      on conflict (user_id, campus_id) do nothing;
    end if;

    insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata)
    values (
      new.id,
      v_email,
      'invite_accepted',
      'profile',
      new.id::text,
      jsonb_build_object(
        'invite_id', v_invite.id,
        'role', v_invite.role,
        'campus_id', v_invite.campus_id
      )
    );
  else
    insert into public.profiles (id, email, full_name, role, campus_id, is_active)
    values (new.id, v_email, v_full_name, 'unassigned', null, true)
    on conflict (id) do nothing;
  end if;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 3. protect_profile_role_fields() — Strictly prevent non-admin privilege escalation
-- -----------------------------------------------------------------------------

create or replace function public.protect_profile_role_fields()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_is_privileged boolean;
begin
  -- SECURITY INVOKER ensures current_user reflects the actual executing role
  -- (works in PostgREST, SQL Editor SET LOCAL ROLE tests, service_role, and auth triggers)
  v_is_privileged :=
    public.is_admin()
    or current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin', 'service_role');

  if not v_is_privileged then
    if new.role is distinct from old.role
       or new.campus_id is distinct from old.campus_id
       or new.is_active is distinct from old.is_active
       or new.email is distinct from old.email
       or new.id is distinct from old.id then
      raise exception 'Forbidden: only admins can modify role, campus_id, is_active, or email on profiles'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.protect_profile_role_fields() from public, anon, authenticated;

drop trigger if exists profiles_protect_role_fields on public.profiles;
create trigger profiles_protect_role_fields
  before update on public.profiles
  for each row
  execute function public.protect_profile_role_fields();

-- Sync coordinator_campuses automatically when an admin assigns a coordinator's primary campus_id
create or replace function public.sync_coordinator_primary_campus()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role = 'coordinator' and new.campus_id is not null then
    insert into public.coordinator_campuses (user_id, campus_id)
    values (new.id, new.campus_id)
    on conflict (user_id, campus_id) do nothing;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_coordinator_primary_campus() from public, anon, authenticated;

drop trigger if exists profiles_sync_coordinator_campus on public.profiles;
create trigger profiles_sync_coordinator_campus
  after insert or update of role, campus_id on public.profiles
  for each row
  execute function public.sync_coordinator_primary_campus();

-- -----------------------------------------------------------------------------
-- 4. enforce_event_workflow() — Privacy & approval workflow enforcement in DB
-- -----------------------------------------------------------------------------

create or replace function public.enforce_event_workflow()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_is_privileged boolean;
  v_require_core_approval boolean;
  v_content_changed boolean;
begin
  -- Normalize poster bucket when poster_path is absent
  if new.poster_path is null or btrim(new.poster_path) = '' then
    new.poster_path := null;
    new.poster_bucket := null;
  end if;

  -- Invariant 1: Core team meetings are ALWAYS private (applies to every role including admins)
  if new.event_type = 'core_team_meeting' then
    new.visibility := 'core_team';
  end if;

  -- Invariant 2: Core team visibility events can never reference the public poster bucket
  if new.visibility = 'core_team'
     and new.poster_bucket is not null
     and new.poster_bucket <> 'event-posters-private' then
    raise exception 'Core team events must store posters in event-posters-private'
      using errcode = '22023';
  end if;

  select coalesce(s.require_approval_for_core_team_meetings, false)
  into v_require_core_approval
  from public.app_settings s
  where s.id = 1;

  v_require_core_approval := coalesce(v_require_core_approval, false);

  -- SECURITY INVOKER ensures current_user reflects the actual executing role
  v_is_privileged :=
    public.is_admin()
    or current_user in ('postgres', 'supabase_admin', 'service_role');

  if v_is_privileged then
    if tg_op = 'INSERT' then
      if new.created_by is null and auth.uid() is not null then
        new.created_by := auth.uid();
      end if;

      if new.status = 'approved' then
        new.approved_by := coalesce(new.approved_by, auth.uid());
        new.approved_at := coalesce(new.approved_at, now());
        new.rejection_reason := null;
      elsif new.status = 'pending' then
        new.rejection_reason := null;
      end if;
    elsif tg_op = 'UPDATE' then
      if new.status = 'approved' and old.status is distinct from 'approved' then
        new.approved_by := coalesce(new.approved_by, auth.uid());
        new.approved_at := now();
        new.rejection_reason := null;
      elsif new.status = 'pending' then
        new.approved_by := null;
        new.approved_at := null;
        new.rejection_reason := null;
      end if;
    end if;

    return new;
  end if;

  -- Non-admin path (Coordinators)
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.rejection_reason := null;

    if new.event_type = 'core_team_meeting' and not v_require_core_approval then
      new.status := 'approved';
      new.approved_by := auth.uid();
      new.approved_at := now();
    else
      -- Public events (and core team meetings when approval is required) always start as pending
      new.status := 'pending';
      new.approved_by := null;
      new.approved_at := null;
    end if;

    return new;
  end if;

  -- Non-admin UPDATE path
  new.created_by := old.created_by;

  -- Coordinators cannot directly reject events
  if new.status = 'rejected' and old.status is distinct from 'rejected' then
    raise exception 'Forbidden: only admins can reject events'
      using errcode = '42501';
  end if;

  -- Coordinators cannot directly approve events unless it is an auto-approved core team meeting
  if new.status = 'approved' and old.status is distinct from 'approved' then
    if new.event_type = 'core_team_meeting' and not v_require_core_approval then
      new.approved_by := auth.uid();
      new.approved_at := now();
      new.rejection_reason := null;
    else
      raise exception 'Forbidden: coordinators cannot directly approve events'
        using errcode = '42501';
    end if;
  end if;

  -- Detect substantive content edits
  v_content_changed :=
    new.title_en is distinct from old.title_en
    or new.title_ml is distinct from old.title_ml
    or new.description_en is distinct from old.description_en
    or new.description_ml is distinct from old.description_ml
    or new.event_type is distinct from old.event_type
    or new.visibility is distinct from old.visibility
    or new.campus_id is distinct from old.campus_id
    or new.event_date is distinct from old.event_date
    or new.start_time is distinct from old.start_time
    or new.end_time is distinct from old.end_time
    or new.venue is distinct from old.venue
    or new.maps_url is distinct from old.maps_url
    or new.contact_name is distinct from old.contact_name
    or new.contact_phone is distinct from old.contact_phone
    or new.poster_path is distinct from old.poster_path
    or new.poster_bucket is distinct from old.poster_bucket
    or new.recurrence_rule is distinct from old.recurrence_rule;

  -- Editing an approved public event (or approval-gated core team meeting) resets it to pending
  if old.status = 'approved' and new.status = 'approved' and v_content_changed then
    if new.visibility = 'public'
       or (new.event_type = 'core_team_meeting' and v_require_core_approval) then
      new.status := 'pending';
      new.approved_by := null;
      new.approved_at := null;
      new.rejection_reason := null;
    end if;
  end if;

  -- Resubmitting a rejected event clears previous rejection metadata
  if old.status = 'rejected' and (new.status = 'pending' or v_content_changed) then
    new.status := 'pending';
    new.approved_by := null;
    new.approved_at := null;
    new.rejection_reason := null;
  end if;

  -- Only approved events can be cancelled by coordinators; pending/rejected stay pending
  if new.status = 'cancelled' and old.status not in ('approved', 'cancelled') then
    raise exception 'Only approved events can be marked as cancelled'
      using errcode = '22023';
  end if;

  -- Protect approval columns from tampering on pending records
  if new.status = 'pending' then
    new.approved_by := null;
    new.approved_at := null;
    new.rejection_reason := null;
  elsif old.status = 'approved' and new.status in ('approved', 'cancelled') then
    new.approved_by := old.approved_by;
    new.approved_at := old.approved_at;
    new.rejection_reason := null;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_event_workflow() from public, anon, authenticated;

drop trigger if exists events_enforce_workflow on public.events;
create trigger events_enforce_workflow
  before insert or update on public.events
  for each row
  execute function public.enforce_event_workflow();

-- -----------------------------------------------------------------------------
-- 5. log_audit_event() — Automatic append-only audit trail
-- -----------------------------------------------------------------------------

create or replace function public.log_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid;
  v_actor_email text;
  v_action text;
  v_entity_id text;
  v_metadata jsonb;
begin
  v_actor_id := auth.uid();

  if v_actor_id is not null then
    select p.email into v_actor_email
    from public.profiles p
    where p.id = v_actor_id;
  end if;

  v_actor_email := coalesce(v_actor_email, 'system');

  if tg_table_name = 'events' then
    if tg_op = 'INSERT' then
      v_entity_id := new.id::text;
      if new.status = 'approved' then
        v_action := case
          when new.event_type = 'core_team_meeting' and not public.is_admin() then 'event_auto_approved'
          else 'event_created_approved'
        end;
      else
        v_action := 'event_submitted';
      end if;

      v_metadata := jsonb_build_object(
        'title_en', new.title_en,
        'title_ml', new.title_ml,
        'campus_id', new.campus_id,
        'event_type', new.event_type,
        'visibility', new.visibility,
        'status', new.status,
        'event_date', new.event_date,
        'recurrence_group_id', new.recurrence_group_id
      );

      insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata)
      values (v_actor_id, v_actor_email, v_action, 'event', v_entity_id, v_metadata);

    elsif tg_op = 'UPDATE' then
      if old.status is distinct from new.status then
        v_entity_id := new.id::text;
        v_action := case
          when new.status = 'approved' then 'event_approved'
          when new.status = 'rejected' then 'event_rejected'
          when new.status = 'cancelled' then 'event_cancelled'
          when new.status = 'pending' and old.status = 'approved' then 'event_requeued_for_approval'
          when new.status = 'pending' and old.status = 'rejected' then 'event_resubmitted'
          else 'event_status_changed'
        end;

        v_metadata := jsonb_build_object(
          'old_status', old.status,
          'new_status', new.status,
          'title_en', new.title_en,
          'title_ml', new.title_ml,
          'campus_id', new.campus_id,
          'event_type', new.event_type,
          'visibility', new.visibility,
          'event_date', new.event_date,
          'rejection_reason', new.rejection_reason,
          'recurrence_group_id', new.recurrence_group_id
        );

        insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata)
        values (v_actor_id, v_actor_email, v_action, 'event', v_entity_id, v_metadata);
      end if;

    elsif tg_op = 'DELETE' then
      insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata)
      values (
        v_actor_id,
        v_actor_email,
        'event_deleted',
        'event',
        old.id::text,
        jsonb_build_object(
          'title_en', old.title_en,
          'title_ml', old.title_ml,
          'campus_id', old.campus_id,
          'status', old.status,
          'event_date', old.event_date
        )
      );
    end if;

  elsif tg_table_name = 'profiles' and tg_op = 'UPDATE' then
    if old.role is distinct from new.role
       or old.campus_id is distinct from new.campus_id
       or old.is_active is distinct from new.is_active then
      v_action := case
        when old.role is distinct from new.role then 'profile_role_changed'
        when old.is_active is distinct from new.is_active then 'profile_active_status_changed'
        else 'profile_campus_changed'
      end;

      insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata)
      values (
        v_actor_id,
        v_actor_email,
        v_action,
        'profile',
        new.id::text,
        jsonb_build_object(
          'target_email', new.email,
          'old_role', old.role,
          'new_role', new.role,
          'old_campus_id', old.campus_id,
          'new_campus_id', new.campus_id,
          'old_is_active', old.is_active,
          'new_is_active', new.is_active
        )
      );
    end if;

  elsif tg_table_name = 'app_settings' and tg_op = 'UPDATE' then
    if old.require_approval_for_core_team_meetings is distinct from new.require_approval_for_core_team_meetings then
      insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata)
      values (
        v_actor_id,
        v_actor_email,
        'app_settings_updated',
        'app_settings',
        new.id::text,
        jsonb_build_object(
          'old_require_approval_for_core_team_meetings', old.require_approval_for_core_team_meetings,
          'new_require_approval_for_core_team_meetings', new.require_approval_for_core_team_meetings
        )
      );
    end if;

  elsif tg_table_name = 'user_invites' then
    if tg_op = 'INSERT' then
      insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata)
      values (
        v_actor_id,
        v_actor_email,
        'user_invited',
        'user_invite',
        new.id::text,
        jsonb_build_object(
          'invited_email', lower(new.email),
          'role', new.role,
          'campus_id', new.campus_id
        )
      );
    elsif tg_op = 'DELETE' then
      insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata)
      values (
        v_actor_id,
        v_actor_email,
        'user_invite_revoked',
        'user_invite',
        old.id::text,
        jsonb_build_object(
          'invited_email', lower(old.email),
          'role', old.role,
          'campus_id', old.campus_id
        )
      );
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

revoke all on function public.log_audit_event() from public, anon, authenticated;

drop trigger if exists events_audit_log on public.events;
create trigger events_audit_log
  after insert or update or delete on public.events
  for each row
  execute function public.log_audit_event();

drop trigger if exists profiles_audit_log on public.profiles;
create trigger profiles_audit_log
  after update on public.profiles
  for each row
  execute function public.log_audit_event();

drop trigger if exists app_settings_audit_log on public.app_settings;
create trigger app_settings_audit_log
  after update on public.app_settings
  for each row
  execute function public.log_audit_event();

drop trigger if exists user_invites_audit_log on public.user_invites;
create trigger user_invites_audit_log
  after insert or delete on public.user_invites
  for each row
  execute function public.log_audit_event();

-- -----------------------------------------------------------------------------
-- 6. approve_recurrence_series(p_group_id uuid) — One-click admin series approval
-- -----------------------------------------------------------------------------

create or replace function public.approve_recurrence_series(p_group_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated_count integer := 0;
  v_actor_id uuid;
  v_actor_email text;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: admin access required to approve a recurrence series'
      using errcode = '42501';
  end if;

  if p_group_id is null then
    raise exception 'p_group_id is required'
      using errcode = '22023';
  end if;

  v_actor_id := auth.uid();

  select p.email into v_actor_email
  from public.profiles p
  where p.id = v_actor_id;

  update public.events
  set
    status = 'approved',
    approved_by = v_actor_id,
    approved_at = now(),
    rejection_reason = null,
    updated_at = now()
  where recurrence_group_id = p_group_id
    and status = 'pending';

  get diagnostics v_updated_count = row_count;

  if v_updated_count > 0 then
    insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, metadata)
    values (
      v_actor_id,
      coalesce(v_actor_email, 'system'),
      'recurrence_series_approved',
      'recurrence_group',
      p_group_id::text,
      jsonb_build_object(
        'recurrence_group_id', p_group_id,
        'approved_count', v_updated_count
      )
    );
  end if;

  return v_updated_count;
end;
$$;

revoke all on function public.approve_recurrence_series(uuid) from public, anon;
grant execute on function public.approve_recurrence_series(uuid) to authenticated;
