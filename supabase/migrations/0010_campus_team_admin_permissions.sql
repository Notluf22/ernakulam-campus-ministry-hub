-- =============================================================================
-- 0010_campus_team_admin_permissions.sql
-- Ernakulam Campus Ministry Hub — Grant Ernakulam Campus Team (`core_team`)
-- the exact same database permissions as Ministry Admin (`admin`).
--
-- Scope:
--   1. public.is_admin()              -> active role IN ('admin', 'core_team')
--   2. public.can_manage_campus(uuid) -> active role IN ('admin', 'core_team')
--                                        OR assigned active coordinator
--   3. storage.objects poster policies -> allow ('coordinator', 'core_team', 'admin')
--
-- All other RLS policies, triggers (protect_profile_role_fields,
-- enforce_event_workflow, protect_visit_assignment_fields), and admin RPCs
-- (approve_recurrence_series) already delegate to public.is_admin() and
-- public.can_manage_campus(uuid), so updating these helpers automatically
-- grants active `core_team` identical permissions to `admin`.
--
-- `coordinator`, `unassigned`, `anon`, and inactive (`is_active = false`)
-- permissions remain strictly unchanged.
-- =============================================================================

-- 1. Update public.is_admin() to include active core_team members
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.role in ('admin', 'core_team')
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 2. Update public.can_manage_campus(uuid) to include active core_team members
create or replace function public.can_manage_campus(p_campus_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and (
        p.role in ('admin', 'core_team')
        or (
          p.role = 'coordinator'
          and p_campus_id is not null
          and (
            p.campus_id = p_campus_id
            or exists (
              select 1
              from public.coordinator_campuses cc
              where cc.user_id = p.id
                and cc.campus_id = p_campus_id
            )
          )
        )
      )
  );
$$;

revoke all on function public.can_manage_campus(uuid) from public;
grant execute on function public.can_manage_campus(uuid) to authenticated;

-- 3. Update storage.objects poster write policies so active core_team can
--    upload, update, and delete event posters just like admin and coordinator
drop policy if exists event_posters_insert_coordinator_admin on storage.objects;
create policy event_posters_insert_coordinator_admin
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id in ('event-posters-public', 'event-posters-private')
    and (select public.current_user_role()) in ('coordinator', 'core_team', 'admin')
  );

drop policy if exists event_posters_update_coordinator_admin on storage.objects;
create policy event_posters_update_coordinator_admin
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id in ('event-posters-public', 'event-posters-private')
    and (select public.current_user_role()) in ('coordinator', 'core_team', 'admin')
  )
  with check (
    bucket_id in ('event-posters-public', 'event-posters-private')
    and (select public.current_user_role()) in ('coordinator', 'core_team', 'admin')
  );

drop policy if exists event_posters_delete_coordinator_admin on storage.objects;
create policy event_posters_delete_coordinator_admin
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id in ('event-posters-public', 'event-posters-private')
    and (select public.current_user_role()) in ('coordinator', 'core_team', 'admin')
  );
