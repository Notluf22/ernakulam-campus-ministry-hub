-- =============================================================================
-- 0009_campus_whatsapp_chat_url.sql
-- Ernakulam Campus Ministry Hub — Direct WhatsApp Chat & Group Invite Links
-- for Campus Welcome Cards + Global Ministry Default in app_settings
--
-- Privacy & Security:
--   * Allows both official HTTPS WhatsApp direct chat links (`https://wa.me/<digits>`)
--     and group invite links (`https://chat.whatsapp.com/...`) for intentionally
--     public campus/ministry welcome channels.
--   * Keeps `public.app_settings` RLS strictly team-only while exposing ONLY the
--     single public `welcome_whatsapp_url` via `public.get_welcome_whatsapp_url()`
--     (`SECURITY DEFINER`, `STABLE`, fixed `search_path = public`).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Update public.campuses WhatsApp URL CHECK constraint
-- -----------------------------------------------------------------------------

alter table public.campuses
  drop constraint if exists campuses_whatsapp_group_url_check;

alter table public.campuses
  add constraint campuses_whatsapp_group_url_check
  check (
    whatsapp_group_url is null
    or whatsapp_group_url ~ '^https://(wa\.me/[0-9]{8,15}(\?.*)?|chat\.whatsapp\.com/[A-Za-z0-9_-]+/?(\?.*)?)$'
  );

comment on column public.campuses.whatsapp_group_url is
  'Optional public campus fellowship WhatsApp chat (https://wa.me/<digits>) or group invite URL (https://chat.whatsapp.com/...).';

-- -----------------------------------------------------------------------------
-- 2. Add global default welcome_whatsapp_url to public.app_settings
-- -----------------------------------------------------------------------------

alter table public.app_settings
  add column if not exists welcome_whatsapp_url text;

alter table public.app_settings
  drop constraint if exists app_settings_welcome_whatsapp_url_check;

alter table public.app_settings
  add constraint app_settings_welcome_whatsapp_url_check
  check (
    welcome_whatsapp_url is null
    or welcome_whatsapp_url ~ '^https://(wa\.me/[0-9]{8,15}(\?.*)?|chat\.whatsapp\.com/[A-Za-z0-9_-]+/?(\?.*)?)$'
  );

comment on column public.app_settings.welcome_whatsapp_url is
  'Optional global ministry default WhatsApp chat/group link shown on campus welcome cards when a campus has not set its own.';

-- -----------------------------------------------------------------------------
-- 3. Public-safe SECURITY DEFINER accessor for welcome_whatsapp_url only
--    (keeps public.app_settings table RLS strictly limited to active team)
-- -----------------------------------------------------------------------------

create or replace function public.get_welcome_whatsapp_url()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select s.welcome_whatsapp_url
  from public.app_settings s
  where s.id = 1;
$$;

revoke all on function public.get_welcome_whatsapp_url() from public;
grant execute on function public.get_welcome_whatsapp_url() to anon, authenticated;
