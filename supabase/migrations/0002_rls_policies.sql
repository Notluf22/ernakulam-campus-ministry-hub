-- =============================================================================
-- 0002_rls_policies.sql
-- Ernakulam Campus Ministry Hub — Helper Functions & Row-Level Security (RLS)
--
-- Security Design Principles:
-- 1. Every public schema table has RLS enabled (deny-by-default).
-- 2. SECURITY DEFINER helper functions use a fixed search_path = public and
--    always filter against (select auth.uid()) to avoid RLS recursion.
-- 3. RLS policies wrap helper functions and auth.uid() in (select ...) so
--    PostgreSQL caches them as an InitPlan once per statement.
-- 4. Least privilege: audit_logs is strictly append-only (no UPDATE/DELETE).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SECURITY DEFINER Helper Functions (non-recursive role & campus checks)
-- -----------------------------------------------------------------------------

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
    and p.is_active = true
  limit 1;
$$;

create or replace function public.is_active_team_member()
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
      and p.role in ('core_team', 'coordinator', 'admin')
  );
$$;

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
      and p.role = 'admin'
  );
$$;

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
        p.role = 'admin'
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

-- Restrict function execution to intended Supabase roles
revoke all on function public.current_user_role() from public;
grant execute on function public.current_user_role() to anon, authenticated;

revoke all on function public.is_active_team_member() from public;
grant execute on function public.is_active_team_member() to anon, authenticated;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

revoke all on function public.can_manage_campus(uuid) from public;
grant execute on function public.can_manage_campus(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Enable RLS on all application tables
-- -----------------------------------------------------------------------------

alter table public.campuses enable row level security;
alter table public.profiles enable row level security;
alter table public.coordinator_campuses enable row level security;
alter table public.user_invites enable row level security;
alter table public.events enable row level security;
alter table public.app_settings enable row level security;
alter table public.audit_logs enable row level security;

-- Enforce append-only table privileges on audit_logs & singleton safety on app_settings
revoke update, delete, truncate on table public.audit_logs from public, anon, authenticated;
revoke insert, delete, truncate on table public.app_settings from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Policies: public.campuses
--    - Public (anon & authenticated): read active campuses
--    - Admin: full CRUD (including reading inactive campuses)
-- -----------------------------------------------------------------------------

drop policy if exists campuses_public_select_active on public.campuses;
create policy campuses_public_select_active
  on public.campuses
  for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists campuses_admin_select_all on public.campuses;
create policy campuses_admin_select_all
  on public.campuses
  for select
  to authenticated
  using ((select public.is_admin()));

drop policy if exists campuses_admin_insert on public.campuses;
create policy campuses_admin_insert
  on public.campuses
  for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists campuses_admin_update on public.campuses;
create policy campuses_admin_update
  on public.campuses
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists campuses_admin_delete on public.campuses;
create policy campuses_admin_delete
  on public.campuses
  for delete
  to authenticated
  using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- 4. Policies: public.profiles
--    - Authenticated users: read own profile; update own non-privileged fields
--      (BEFORE UPDATE trigger protect_profile_role_fields() blocks non-admin
--      changes to role, campus_id, is_active, email, or id)
--    - Admin: full SELECT / INSERT / UPDATE / DELETE on all profiles
-- -----------------------------------------------------------------------------

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()) and is_active = true)
  with check (id = (select auth.uid()) and is_active = true);

drop policy if exists profiles_admin_select_all on public.profiles;
create policy profiles_admin_select_all
  on public.profiles
  for select
  to authenticated
  using ((select public.is_admin()));

drop policy if exists profiles_admin_insert on public.profiles;
create policy profiles_admin_insert
  on public.profiles
  for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists profiles_admin_update_all on public.profiles;
create policy profiles_admin_update_all
  on public.profiles
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists profiles_admin_delete on public.profiles;
create policy profiles_admin_delete
  on public.profiles
  for delete
  to authenticated
  using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- 5. Policies: public.coordinator_campuses
--    - Authenticated users: read own assigned campuses
--    - Admin: full CRUD
-- -----------------------------------------------------------------------------

drop policy if exists coordinator_campuses_select_own on public.coordinator_campuses;
create policy coordinator_campuses_select_own
  on public.coordinator_campuses
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists coordinator_campuses_admin_select_all on public.coordinator_campuses;
create policy coordinator_campuses_admin_select_all
  on public.coordinator_campuses
  for select
  to authenticated
  using ((select public.is_admin()));

drop policy if exists coordinator_campuses_admin_insert on public.coordinator_campuses;
create policy coordinator_campuses_admin_insert
  on public.coordinator_campuses
  for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists coordinator_campuses_admin_update on public.coordinator_campuses;
create policy coordinator_campuses_admin_update
  on public.coordinator_campuses
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists coordinator_campuses_admin_delete on public.coordinator_campuses;
create policy coordinator_campuses_admin_delete
  on public.coordinator_campuses
  for delete
  to authenticated
  using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- 6. Policies: public.user_invites
--    - Admin-only CRUD (handle_new_user() trigger reads invites via SECURITY DEFINER)
-- -----------------------------------------------------------------------------

drop policy if exists user_invites_admin_select on public.user_invites;
create policy user_invites_admin_select
  on public.user_invites
  for select
  to authenticated
  using ((select public.is_admin()));

drop policy if exists user_invites_admin_insert on public.user_invites;
create policy user_invites_admin_insert
  on public.user_invites
  for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists user_invites_admin_update on public.user_invites;
create policy user_invites_admin_update
  on public.user_invites
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists user_invites_admin_delete on public.user_invites;
create policy user_invites_admin_delete
  on public.user_invites
  for delete
  to authenticated
  using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- 7. Policies: public.events
--    - Public (anon & authenticated): SELECT only visibility='public' AND
--      status IN ('approved', 'cancelled'). Pending, rejected, and core_team
--      rows are NEVER exposed to anon or unassigned users.
--    - Active team members (core_team, coordinator, admin): SELECT
--      visibility='core_team' AND status IN ('approved', 'cancelled').
--    - Coordinators: SELECT all statuses for managed campuses (or own created),
--      INSERT & UPDATE for managed campuses (workflow & status guards enforced
--      in BEFORE INSERT/UPDATE trigger enforce_event_workflow()).
--    - Admins: full SELECT / INSERT / UPDATE / DELETE on all events.
-- -----------------------------------------------------------------------------

drop policy if exists events_public_select on public.events;
create policy events_public_select
  on public.events
  for select
  to anon, authenticated
  using (
    visibility = 'public'
    and status in ('approved', 'cancelled')
  );

drop policy if exists events_team_select_core_team on public.events;
create policy events_team_select_core_team
  on public.events
  for select
  to authenticated
  using (
    visibility = 'core_team'
    and status in ('approved', 'cancelled')
    and (select public.is_active_team_member())
  );

drop policy if exists events_coordinator_select_managed on public.events;
create policy events_coordinator_select_managed
  on public.events
  for select
  to authenticated
  using (
    (select public.can_manage_campus(campus_id))
    or (
      created_by = (select auth.uid())
      and (select public.current_user_role()) = 'coordinator'
    )
  );

drop policy if exists events_coordinator_insert_managed on public.events;
create policy events_coordinator_insert_managed
  on public.events
  for insert
  to authenticated
  with check (
    (select public.can_manage_campus(campus_id))
    and (created_by is null or created_by = (select auth.uid()))
  );

drop policy if exists events_coordinator_update_managed on public.events;
create policy events_coordinator_update_managed
  on public.events
  for update
  to authenticated
  using ((select public.can_manage_campus(campus_id)))
  with check ((select public.can_manage_campus(campus_id)));

drop policy if exists events_admin_select_all on public.events;
create policy events_admin_select_all
  on public.events
  for select
  to authenticated
  using ((select public.is_admin()));

drop policy if exists events_admin_insert on public.events;
create policy events_admin_insert
  on public.events
  for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists events_admin_update on public.events;
create policy events_admin_update
  on public.events
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists events_admin_delete on public.events;
create policy events_admin_delete
  on public.events
  for delete
  to authenticated
  using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- 8. Policies: public.app_settings
--    - Active team members: read settings
--    - Admin: update singleton settings row
-- -----------------------------------------------------------------------------

drop policy if exists app_settings_team_select on public.app_settings;
create policy app_settings_team_select
  on public.app_settings
  for select
  to authenticated
  using ((select public.is_active_team_member()));

drop policy if exists app_settings_admin_update on public.app_settings;
create policy app_settings_admin_update
  on public.app_settings
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()) and id = 1);

-- -----------------------------------------------------------------------------
-- 9. Policies: public.audit_logs (append-only)
--    - Admin: read all audit logs & insert explicit admin audit entries
--    - Automated audit triggers write via SECURITY DEFINER
--    - No UPDATE or DELETE policies (and privileges revoked above)
-- -----------------------------------------------------------------------------

drop policy if exists audit_logs_admin_select on public.audit_logs;
create policy audit_logs_admin_select
  on public.audit_logs
  for select
  to authenticated
  using ((select public.is_admin()));

drop policy if exists audit_logs_admin_insert on public.audit_logs;
create policy audit_logs_admin_insert
  on public.audit_logs
  for insert
  to authenticated
  with check ((select public.is_admin()));
