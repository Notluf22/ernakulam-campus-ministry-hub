-- =============================================================================
-- 0008_campus_welcome_info.sql
-- Ernakulam Campus Ministry Hub — Fresher-Friendly Campus Welcome Note &
-- Optional Public Campus Fellowship WhatsApp Group Invite Link
--
-- Privacy & Security:
--   * Both `welcome_note` and `whatsapp_group_url` intentionally live on
--     `public.campuses` because they are public-facing fresher onboarding info
--     with ZERO personal phone numbers.
--   * `campuses_whatsapp_group_url_check` strictly permits ONLY official
--     `https://chat.whatsapp.com/...` group invite links (blocking `wa.me`,
--     `tel:`, non-HTTPS, or arbitrary URLs at the Postgres constraint layer).
--   * Only active admins can modify `public.campuses` via existing RLS policies.
-- =============================================================================

alter table public.campuses
  add column if not exists welcome_note text;

alter table public.campuses
  add column if not exists whatsapp_group_url text;

alter table public.campuses
  drop constraint if exists campuses_whatsapp_group_url_check;

alter table public.campuses
  add constraint campuses_whatsapp_group_url_check
  check (
    whatsapp_group_url is null
    or whatsapp_group_url ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9_-]+/?(\?.*)?$'
  );

alter table public.campuses
  drop constraint if exists campuses_welcome_note_length_check;

alter table public.campuses
  add constraint campuses_welcome_note_length_check
  check (
    welcome_note is null
    or length(welcome_note) <= 500
  );

comment on column public.campuses.welcome_note is
  'Public fresher-friendly welcome note (max 500 chars) shown on the campus page. Must not contain personal phone numbers.';

comment on column public.campuses.whatsapp_group_url is
  'Optional public campus fellowship WhatsApp group invite URL (strictly https://chat.whatsapp.com/...).';
