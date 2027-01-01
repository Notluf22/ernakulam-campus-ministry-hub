# Row-Level Security (RLS), Triggers & Database Security Reference

This document details every table, PostgreSQL constraint, Row-Level Security (RLS) policy, Storage policy, trigger, and RPC function in **Ernakulam Campus Ministry Hub**.

> **Core Security Rule:** Every access control, privacy boundary, role boundary, and approval workflow rule is enforced inside PostgreSQL — never solely in React/Next.js UI code. Even if someone queries Supabase PostgREST or Storage directly with the public `anon` key or a signed-in JWT, PostgreSQL enforces these rules on every row.

---

## 1. Roles & Trust Model

| Role | Who they are | How they get the role |
| --- | --- | --- |
| `anon` | Unauthenticated student / public visitor | Default Supabase anonymous session |
| `unassigned` | Signed in with Google, not yet invited or assigned | Auto-created by `handle_new_user()` when email is not in `user_invites` |
| `core_team` | Active Ernakulam Campus Team member (full Ministry Admin permissions since `0010`) | Pre-invited via `user_invites` or promoted by an `admin` / `core_team` |
| `coordinator` | Campus coordinator managing 1+ campuses | Pre-invited via `user_invites` or promoted by an `admin` / `core_team` |
| `admin` | Ernakulam Campus Ministry admin | Pre-invited via `user_invites` or promoted by an `admin` / `core_team` |

> **Deactivation (`profiles.is_active = false`):** All helper functions require `is_active = true`. Setting a profile to `is_active = false` immediately revokes all team, coordinator, and admin permissions at the database layer on the very next query.

---

## 2. Helper Functions (`0002_rls_policies.sql`)

All helper functions are defined as `SECURITY DEFINER`, `STABLE`, and `SET search_path = public`. They query `public.profiles` and `public.coordinator_campuses` directly for `(select auth.uid())`, avoiding infinite RLS recursion on `profiles` while keeping policies fast via PostgreSQL's `InitPlan` caching (`(select public.is_admin())`).

| Function | Returns | Logic | Execute Grants |
| --- | --- | --- | --- |
| `public.current_user_role()` | `text` | Returns `profiles.role` for `auth.uid()` where `is_active = true` (or `NULL` for `anon` / inactive users). | `anon`, `authenticated` |
| `public.is_active_team_member()` | `boolean` | `true` iff `auth.uid()` has an active profile with `role IN ('core_team', 'coordinator', 'admin')`. | `anon`, `authenticated` |
| `public.is_admin()` | `boolean` | `true` iff `auth.uid()` has an active profile with `role IN ('admin', 'core_team')` (updated in `0010_campus_team_admin_permissions.sql`). | `anon`, `authenticated` |
| `public.can_manage_campus(p_campus_id uuid)` | `boolean` | `true` iff user is an active `admin` or `core_team`, OR an active `coordinator` whose `profiles.campus_id = p_campus_id` or who has a `(user_id, p_campus_id)` row in `coordinator_campuses`. | `authenticated` |

All trigger functions (`set_updated_at`, `handle_new_user`, `protect_profile_role_fields`, `sync_coordinator_primary_campus`, `enforce_event_workflow`, `log_audit_event`, `protect_visit_assignment_fields`, `log_visit_assignment_audit`) have `EXECUTE` **revoked** from `PUBLIC`, `anon`, and `authenticated`.

---

## 3. Table-by-Table RLS Policies

Every table in the `public` schema has `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`.

### 3.1 `public.campuses`

| Policy Name | Command | Roles | Rule (`USING` / `WITH CHECK`) |
| --- | --- | --- | --- |
| `campuses_public_select_active` | `SELECT` | `anon`, `authenticated` | `is_active = true` |
| `campuses_admin_select_all` | `SELECT` | `authenticated` | `(select public.is_admin())` (allows viewing archived/inactive campuses) |
| `campuses_admin_insert` | `INSERT` | `authenticated` | `WITH CHECK ((select public.is_admin()))` |
| `campuses_admin_update` | `UPDATE` | `authenticated` | `USING/WITH CHECK ((select public.is_admin()))` |
| `campuses_admin_delete` | `DELETE` | `authenticated` | `USING ((select public.is_admin()))` |

> **Public Fresher Welcome Columns (`0008` / `0009`):** `welcome_note` (max 500 chars via `campuses_welcome_note_length_check`) and `whatsapp_group_url` (validated by `campuses_whatsapp_group_url_check` in `0009_campus_whatsapp_chat_url.sql` to allow only `https://wa.me/<8-15 digits>` direct ministry chat links or `https://chat.whatsapp.com/...` group invite links) live on `public.campuses` for public fresher onboarding. Writes remain admin-only via `campuses_admin_insert` / `campuses_admin_update`.

### 3.2 `public.profiles`

| Policy Name | Command | Roles | Rule (`USING` / `WITH CHECK`) |
| --- | --- | --- | --- |
| `profiles_select_own` | `SELECT` | `authenticated` | `id = (select auth.uid())` |
| `profiles_update_own` | `UPDATE` | `authenticated` | `id = (select auth.uid()) AND is_active = true` (paired with `protect_profile_role_fields` trigger) |
| `profiles_admin_select_all` | `SELECT` | `authenticated` | `(select public.is_admin())` |
| `profiles_admin_insert` | `INSERT` | `authenticated` | `WITH CHECK ((select public.is_admin()))` |
| `profiles_admin_update_all` | `UPDATE` | `authenticated` | `USING/WITH CHECK ((select public.is_admin()))` |
| `profiles_admin_delete` | `DELETE` | `authenticated` | `USING ((select public.is_admin()))` |

**How Admin-Only Role Changes Are Guaranteed:**
1. Non-admins can only ever target their own row via `profiles_update_own` (e.g., to update `full_name`).
2. Before any `UPDATE` is written, the `BEFORE UPDATE` trigger `profiles_protect_role_fields` executes `protect_profile_role_fields()`.
3. Unless the caller is an active `admin` (via `public.is_admin()`) or a privileged database role (`service_role`, `postgres`, `supabase_admin`, `supabase_auth_admin` — checked under `SECURITY INVOKER` so `current_user` cannot be spoofed), any attempt to modify `role`, `campus_id`, `is_active`, `email`, or `id` raises PostgreSQL error `42501` (`insufficient_privilege`) and aborts the transaction.
4. Every authorized change to `role`, `campus_id`, or `is_active` is automatically recorded in `public.audit_logs` by `profiles_audit_log`.

### 3.3 `public.coordinator_campuses`

| Policy Name | Command | Roles | Rule (`USING` / `WITH CHECK`) |
| --- | --- | --- | --- |
| `coordinator_campuses_select_own` | `SELECT` | `authenticated` | `user_id = (select auth.uid())` |
| `coordinator_campuses_admin_select_all` | `SELECT` | `authenticated` | `(select public.is_admin())` |
| `coordinator_campuses_admin_insert` | `INSERT` | `authenticated` | `WITH CHECK ((select public.is_admin()))` |
| `coordinator_campuses_admin_update` | `UPDATE` | `authenticated` | `USING/WITH CHECK ((select public.is_admin()))` |
| `coordinator_campuses_admin_delete` | `DELETE` | `authenticated` | `USING ((select public.is_admin()))` |

> **Note:** When an admin assigns a coordinator's primary `profiles.campus_id`, `sync_coordinator_primary_campus()` automatically inserts `(user_id, campus_id)` into `coordinator_campuses` (`ON CONFLICT DO NOTHING`) so multi-campus lists stay consistent.

### 3.4 `public.user_invites`

| Policy Name | Command | Roles | Rule (`USING` / `WITH CHECK`) |
| --- | --- | --- | --- |
| `user_invites_admin_select` | `SELECT` | `authenticated` | `(select public.is_admin())` |
| `user_invites_admin_insert` | `INSERT` | `authenticated` | `WITH CHECK ((select public.is_admin()))` |
| `user_invites_admin_update` | `UPDATE` | `authenticated` | `USING/WITH CHECK ((select public.is_admin()))` |
| `user_invites_admin_delete` | `DELETE` | `authenticated` | `USING ((select public.is_admin()))` |

- `anon`, `unassigned`, and `coordinator` have **zero** direct access to `user_invites` (preventing email harvesting). Active `admin` and `core_team` members manage invites via `public.is_admin()`.
- On first Google sign-in, `handle_new_user()` runs as `SECURITY DEFINER`, matches `lower(email)` against `user_invites_email_lower_uidx`, provisions the invited role & campus, marks `accepted_at = now()`, and logs `invite_accepted`.

### 3.5 `public.events`

| Policy Name | Command | Roles | Rule (`USING` / `WITH CHECK`) |
| --- | --- | --- | --- |
| `events_public_select` | `SELECT` | `anon`, `authenticated` | `visibility = 'public' AND status IN ('approved', 'cancelled')` |
| `events_team_select_core_team` | `SELECT` | `authenticated` | `visibility = 'core_team' AND status IN ('approved', 'cancelled') AND (select public.is_active_team_member())` |
| `events_coordinator_select_managed` | `SELECT` | `authenticated` | `(select public.can_manage_campus(campus_id)) OR (created_by = (select auth.uid()) AND (select public.current_user_role()) = 'coordinator')` |
| `events_coordinator_insert_managed` | `INSERT` | `authenticated` | `WITH CHECK ((select public.can_manage_campus(campus_id)) AND (created_by IS NULL OR created_by = (select auth.uid())))` |
| `events_coordinator_update_managed` | `UPDATE` | `authenticated` | `USING/WITH CHECK ((select public.can_manage_campus(campus_id)))` |
| `events_admin_select_all` | `SELECT` | `authenticated` | `(select public.is_admin())` |
| `events_admin_insert` | `INSERT` | `authenticated` | `WITH CHECK ((select public.is_admin()))` |
| `events_admin_update` | `UPDATE` | `authenticated` | `USING/WITH CHECK ((select public.is_admin()))` |
| `events_admin_delete` | `DELETE` | `authenticated` | `USING ((select public.is_admin()))` |

**Why `status IN ('approved', 'cancelled')` for public & team feeds:**
- `approved` events appear as active upcoming events.
- `cancelled` events remain readable so students immediately see a **Cancelled** badge (for example, when weekly campus gatherings are paused during semester exams) instead of wondering if an event vanished.
- `pending` and `rejected` events are **never** exposed to `anon` or `unassigned` users (and coordinators only see their own managed campuses' pending/rejected events). Active `admin` and `core_team` members can review and approve all events via `public.is_admin()`.

### 3.6 `public.app_settings`

| Policy Name | Command | Roles | Rule (`USING` / `WITH CHECK`) |
| --- | --- | --- | --- |
| `app_settings_team_select` | `SELECT` | `authenticated` | `(select public.is_active_team_member())` |
| `app_settings_admin_update` | `UPDATE` | `authenticated` | `USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()) AND id = 1)` |

- `INSERT`, `DELETE`, and `TRUNCATE` privileges are revoked from `PUBLIC`, `anon`, and `authenticated`. A `CHECK (id = 1)` constraint enforces the singleton row.
- Migration `0009_campus_whatsapp_chat_url.sql` adds `welcome_whatsapp_url` (validated by `app_settings_welcome_whatsapp_url_check` for `https://wa.me/...` or `https://chat.whatsapp.com/...`) and exposes **only** that column to `anon`/`authenticated` via the narrow `SECURITY DEFINER` function `public.get_welcome_whatsapp_url()` (`STABLE`, fixed `search_path = public`), keeping all other `app_settings` columns strictly team-only.

### 3.7 `public.audit_logs` (Append-Only)

| Policy Name | Command | Roles | Rule (`USING` / `WITH CHECK`) |
| --- | --- | --- | --- |
| `audit_logs_admin_select` | `SELECT` | `authenticated` | `(select public.is_admin())` |
| `audit_logs_admin_insert` | `INSERT` | `authenticated` | `WITH CHECK ((select public.is_admin()))` |

- `UPDATE`, `DELETE`, and `TRUNCATE` privileges are revoked from `PUBLIC`, `anon`, and `authenticated`, and no `UPDATE`/`DELETE` policies exist.
- System triggers (`log_audit_event`, `log_visit_assignment_audit`, `handle_new_user`) and `approve_recurrence_series` append audit rows via `SECURITY DEFINER`.

### 3.8 `public.event_visit_assignments` (`0005_event_visit_assignments.sql`)

Strictly private to active Ernakulam Campus Team members — public (`anon`), `unassigned`, and deactivated (`is_active = false`) users see **zero rows**.

| Policy Name | Command | Roles | Rule (`USING` / `WITH CHECK`) |
| --- | --- | --- | --- |
| `event_visit_assignments_team_select` | `SELECT` | `authenticated` | `(select public.is_active_team_member())` |
| `event_visit_assignments_admin_insert` | `INSERT` | `authenticated` | `WITH CHECK ((select public.is_admin()))` |
| `event_visit_assignments_admin_delete` | `DELETE` | `authenticated` | `USING ((select public.is_admin()))` |
| `event_visit_assignments_update` | `UPDATE` | `authenticated` | `USING/WITH CHECK ((select public.is_admin()) OR (assignee_profile_id = (select auth.uid()) AND (select public.is_active_team_member())))` |

**How Non-Admin Assignment Updates Are Constrained (`protect_visit_assignment_fields()`):**
1. The `BEFORE UPDATE` trigger `event_visit_assignments_protect_fields` runs under `SECURITY INVOKER` with fixed `search_path = public`.
2. Unless the caller is an active `admin` (`public.is_admin()`) or a privileged DB role (`postgres`, `supabase_admin`, `service_role`), any attempt to change `id`, `event_id`, `assignee_profile_id`, `assignee_name`, `assignee_phone`, `assigned_by`, `reminder_sent_at`, or `created_at` raises PostgreSQL error `42501` (`insufficient_privilege`).
3. Non-admin assignees can **only** update `status` to `'confirmed'`, `'declined'`, or `'completed'`, plus `notes` and `responded_at` (auto-stamped with `now()` if omitted) on their own assignment (`assignee_profile_id = auth.uid()`).
4. Duplicate assignments for the same `(event_id, assignee_profile_id)` are blocked at the database layer by partial unique index `uq_visit_assignments_event_profile`.
5. `log_visit_assignment_audit()` automatically records `visit.assigned`, `visit.updated`, `visit.reminded`, and `visit.unassigned` entries in `public.audit_logs`.

### 3.9 `public.campus_internal_details` (`0006_campus_directory_and_contacts.sql`)

Splits sensitive campus-level ministry details away from the public `public.campuses` table so student phone numbers, internal core team meeting schedules, and CCT responsible assignments are **never** exposed to `anon` or `unassigned` callers at the database layer.

| Policy Name | Command | Roles | Rule (`USING` / `WITH CHECK`) |
| --- | --- | --- | --- |
| `campus_internal_details_team_select` | `SELECT` | `authenticated` | `(select public.is_active_team_member())` |
| `campus_internal_details_admin_insert` | `INSERT` | `authenticated` | `WITH CHECK ((select public.is_admin()))` |
| `campus_internal_details_admin_update` | `UPDATE` | `authenticated` | `USING/WITH CHECK ((select public.is_admin()))` |
| `campus_internal_details_admin_delete` | `DELETE` | `authenticated` | `USING ((select public.is_admin()))` |

**How Student Contact Phone Numbers & Core Meeting Times Stay Private:**
1. **Column Separation:** `public.campuses` only stores public-safe fields (`name_en`, `name_ml`, `short_name`, `category`, `area`, `maps_url`, `gathering_day`, `gathering_time`, public-safe display name `contact_person`, `welcome_note`, and group-only `whatsapp_group_url`). Migration `0006` moves legacy `campuses.core_meeting_day` values into `campus_internal_details` and clears `campuses.core_meeting_day = NULL`.
2. **Postgres RLS Isolation:** `contact_phone`, `core_meeting_day`, `core_meeting_time`, and `cct_responsible` live exclusively in `public.campus_internal_details`, where `SELECT` requires `(select public.is_active_team_member())` (active `core_team`, `coordinator`, or `admin`). Direct PostgREST queries from `anon` or `unassigned` JWTs return **zero rows**.
3. **Admin-Only Mutation:** Only active `admin` profiles (`(select public.is_admin())`) can insert, update, or delete rows in `public.campus_internal_details`.

---

## 4. Storage Buckets & Policies (`0003_storage_buckets.sql`)

| Bucket | Public | File Limit | Allowed MIME Types |
| --- | --- | --- | --- |
| `event-posters-public` | `true` | 256 KB (`262144` bytes) | `image/webp`, `image/jpeg`, `image/png` |
| `event-posters-private` | `false` | 256 KB (`262144` bytes) | `image/webp`, `image/jpeg`, `image/png` |

| Policy Name on `storage.objects` | Command | Roles | Rule |
| --- | --- | --- | --- |
| `event_posters_public_select` | `SELECT` | `anon`, `authenticated` | `bucket_id = 'event-posters-public'` |
| `event_posters_private_select` | `SELECT` | `authenticated` | `bucket_id = 'event-posters-private' AND (select public.is_active_team_member())` |
| `event_posters_insert_coordinator_admin` | `INSERT` | `authenticated` | `bucket_id IN ('event-posters-public', 'event-posters-private') AND (select public.current_user_role()) IN ('coordinator', 'core_team', 'admin')` (updated in `0010`) |
| `event_posters_update_coordinator_admin` | `UPDATE` | `authenticated` | Same as above (`USING` and `WITH CHECK`) |
| `event_posters_delete_coordinator_admin` | `DELETE` | `authenticated` | Same as above (`USING`) |

---

## 5. How Core Team Meeting Privacy Is Guaranteed (Defense in Depth)

Four independent PostgreSQL layers prevent any Core Team Meeting or its poster from ever leaking publicly:

1. **Table `CHECK` Constraints (`0001_schema.sql`):**
   - `events_core_team_meeting_private`: `event_type <> 'core_team_meeting' OR visibility = 'core_team'`
   - `events_core_team_poster_private`: `visibility <> 'core_team' OR poster_bucket IS NULL OR poster_bucket = 'event-posters-private'`
2. **`BEFORE INSERT OR UPDATE` Trigger (`enforce_event_workflow`):**
   - Unconditionally forces `NEW.visibility := 'core_team'` whenever `NEW.event_type = 'core_team_meeting'` (even for admins).
   - Rejects any core-team event referencing `event-posters-public` with SQLSTATE `22023`.
3. **Table RLS (`0002_rls_policies.sql`):**
   - `events_public_select` only matches `visibility = 'public'`.
   - `events_team_select_core_team` requires `is_active_team_member() = true`, so `anon` and `unassigned` receive **zero rows** even if they know an event's UUID.
4. **Private Storage Bucket (`0003_storage_buckets.sql`):**
   - `event-posters-private` has `public = false` and `event_posters_private_select` requires `is_active_team_member() = true`, so unauthenticated or `unassigned` users cannot read posters or generate signed URLs.

---

## 6. Triggers & Admin RPCs (`0004`–`0006`)

| Object | Fires On | Purpose |
| --- | --- | --- |
| `set_updated_at()` | `BEFORE UPDATE` on `profiles`, `events`, `app_settings`, `event_visit_assignments`, `campus_internal_details` | Automatically updates `updated_at = now()`. |
| `handle_new_user()` | `AFTER INSERT` on `auth.users` | Matches `lower(email)` in `user_invites`; provisions `profiles` (and `coordinator_campuses` for coordinators) with invited role or defaults to `'unassigned'`. |
| `protect_profile_role_fields()` | `BEFORE UPDATE` on `profiles` | Blocks non-admins from changing `role`, `campus_id`, `is_active`, `email`, or `id`. |
| `sync_coordinator_primary_campus()` | `AFTER INSERT OR UPDATE` on `profiles` | Keeps `coordinator_campuses` populated when an admin assigns `profiles.campus_id` to a coordinator. |
| `enforce_event_workflow()` | `BEFORE INSERT OR UPDATE` on `events` | Enforces core-team privacy, prevents coordinator self-approval of public events, applies `app_settings.require_approval_for_core_team_meetings`, resets edited approved public events back to `pending`, allows exam-week cancellation of approved events, and protects `approved_by`/`approved_at`. |
| `log_audit_event()` | `AFTER INSERT/UPDATE/DELETE` on `events`, `AFTER UPDATE` on `profiles` & `app_settings`, `AFTER INSERT/DELETE` on `user_invites` | Writes structured, append-only audit entries to `public.audit_logs`. |
| `protect_visit_assignment_fields()` | `BEFORE UPDATE` on `event_visit_assignments` | Blocks non-admin team members from modifying `id`, `event_id`, `assignee_profile_id`, `assignee_name`, `assignee_phone`, `assigned_by`, `reminder_sent_at`, or `created_at`; restricts status transitions to `'confirmed'`, `'declined'`, or `'completed'`. |
| `log_visit_assignment_audit()` | `AFTER INSERT/UPDATE/DELETE` on `event_visit_assignments` | Writes `visit.assigned`, `visit.updated`, `visit.reminded`, and `visit.unassigned` audit records to `public.audit_logs`. |
| `approve_recurrence_series(p_group_id uuid)` | Admin RPC (`POST /rest/v1/rpc/approve_recurrence_series`) | Verifies `public.is_admin()`, approves all `pending` occurrences sharing `recurrence_group_id` in one transaction, logs `recurrence_series_approved`, and returns the count of approved rows. |

---

## 7. Quick Security Verification Checklist (SQL Editor)

Run these checks inside a rolled-back transaction in the Supabase SQL Editor to verify RLS isolation:

```sql
begin;

-- 1. Verify anon CANNOT see core_team, pending, or rejected events
set local role anon;
select count(*) filter (where visibility = 'core_team') as leaked_core_team,
       count(*) filter (where status in ('pending', 'rejected')) as leaked_unapproved
from public.events;
-- Expected: leaked_core_team = 0, leaked_unapproved = 0

-- 2. Verify anon CANNOT read user_invites, audit_logs, event_visit_assignments, or campus_internal_details
select count(*) as leaked_invites from public.user_invites;
select count(*) as leaked_audits from public.audit_logs;
select count(*) as leaked_visit_assignments from public.event_visit_assignments;
select count(*) as leaked_campus_internal_details from public.campus_internal_details;
select count(*) filter (where core_meeting_day is not null) as leaked_public_core_days from public.campuses;
-- Expected: 0, 0, 0, 0, and 0

rollback;
```
