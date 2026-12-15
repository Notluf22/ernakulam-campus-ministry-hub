-- =============================================================================
-- 0007_profile_details.sql
-- Self-editable profile details (phone, WhatsApp flag, bio, photo) and a private
-- bucket for profile photos.
--
-- Safety: role, campus_id, is_active and email stay admin-only, enforced by
-- protect_profile_role_fields() in 0004. profiles_update_own (0002) already lets
-- an active user update their own row, so these new columns need no new policy.
-- Phone numbers and photos are visible only to the person, admins and active
-- team members; never to the public.
-- =============================================================================

alter table public.profiles
  add column if not exists phone text,
  add column if not exists phone_is_whatsapp boolean not null default true,
  add column if not exists bio text,
  add column if not exists photo_path text;

alter table public.profiles drop constraint if exists profiles_phone_format;
alter table public.profiles add constraint profiles_phone_format
  check (phone is null or phone ~ '^\+?[0-9][0-9 ]{6,18}$');

alter table public.profiles drop constraint if exists profiles_bio_length;
alter table public.profiles add constraint profiles_bio_length
  check (bio is null or char_length(bio) <= 280);

-- A photo path must sit in the owner's own folder: <user id>/<file>.
alter table public.profiles drop constraint if exists profiles_photo_path_owner;
alter table public.profiles add constraint profiles_photo_path_owner
  check (photo_path is null or photo_path like (id::text || '/%'));

-- -----------------------------------------------------------------------------
-- Private bucket for profile photos (256 KB, compressed in the browser first)
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', false, 262144, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Read: the owner, or any active team member (for rosters and visit lists).
drop policy if exists profile_photos_select on storage.objects;
create policy profile_photos_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'profile-photos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_active_team_member())
    )
  );

-- Write: only into your own folder.
drop policy if exists profile_photos_insert_own on storage.objects;
create policy profile_photos_insert_own
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists profile_photos_delete_own on storage.objects;
create policy profile_photos_delete_own
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
