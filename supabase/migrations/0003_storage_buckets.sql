-- =============================================================================
-- 0003_storage_buckets.sql
-- Ernakulam Campus Ministry Hub — Supabase Storage Buckets & RLS Policies
--
-- Buckets:
--   1. event-posters-public  (public=true,  256 KB max, webp/jpeg/png)
--   2. event-posters-private (public=false, 256 KB max, webp/jpeg/png)
--
-- Note: storage.objects has RLS enabled by default in Supabase.
-- Private core-team event posters must be stored in event-posters-private and
-- served only via short-lived signed URLs to active team members.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Create / update storage buckets idempotently
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'event-posters-public',
  'event-posters-public',
  true,
  262144, -- 256 KB
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'event-posters-private',
  'event-posters-private',
  false,
  262144, -- 256 KB
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- -----------------------------------------------------------------------------
-- 2. Storage RLS Policies on storage.objects
-- -----------------------------------------------------------------------------

-- Public read access for event-posters-public
drop policy if exists event_posters_public_select on storage.objects;
create policy event_posters_public_select
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'event-posters-public');

-- Private read access for event-posters-private (active team members only)
drop policy if exists event_posters_private_select on storage.objects;
create policy event_posters_private_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'event-posters-private'
    and (select public.is_active_team_member())
  );

-- Upload (INSERT) restricted to active coordinators and admins
drop policy if exists event_posters_insert_coordinator_admin on storage.objects;
create policy event_posters_insert_coordinator_admin
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id in ('event-posters-public', 'event-posters-private')
    and (select public.current_user_role()) in ('coordinator', 'admin')
  );

-- Replace/Update restricted to active coordinators and admins
drop policy if exists event_posters_update_coordinator_admin on storage.objects;
create policy event_posters_update_coordinator_admin
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id in ('event-posters-public', 'event-posters-private')
    and (select public.current_user_role()) in ('coordinator', 'admin')
  )
  with check (
    bucket_id in ('event-posters-public', 'event-posters-private')
    and (select public.current_user_role()) in ('coordinator', 'admin')
  );

-- Delete restricted to active coordinators and admins
drop policy if exists event_posters_delete_coordinator_admin on storage.objects;
create policy event_posters_delete_coordinator_admin
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id in ('event-posters-public', 'event-posters-private')
    and (select public.current_user_role()) in ('coordinator', 'admin')
  );
