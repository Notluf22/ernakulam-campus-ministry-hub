import type { Locale } from '@/i18n/locale';

export type UserRole = 'unassigned' | 'core_team' | 'coordinator' | 'admin';
export type InviteRole = 'core_team' | 'coordinator' | 'admin';
export type DemoRole = 'public' | 'core_team' | 'coordinator' | 'admin';

export type EventType = 'gathering' | 'celebration' | 'core_team_meeting';
export type EventVisibility = 'public' | 'core_team';
export type EventStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type PosterBucket = 'event-posters-public' | 'event-posters-private';
export type RecurrenceRule = 'none' | 'weekly' | 'monthly';
export type VisitAssignmentStatus = 'assigned' | 'confirmed' | 'declined' | 'completed';
export type CampusCategory = 'core_team_campus' | 'jy_presence';

export interface CampusInternalDetails {
  campus_id: string;
  core_meeting_day: string | null;
  core_meeting_time: string | null;
  contact_phone: string | null;
  cct_responsible: string | null;
  updated_at: string;
}

export interface Campus {
  id: string;
  code: string;
  name_en: string;
  name_ml: string | null;
  short_name: string;
  area: string;
  maps_url: string | null;
  category: CampusCategory;
  contact_person: string | null;
  welcome_note: string | null;
  whatsapp_group_url: string | null;
  gathering_day: string | null;
  gathering_time: string | null;
  core_meeting_day: string | null;
  core_meeting_time: string | null;
  contact_phone: string | null;
  cct_responsible: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  campus_id: string | null;
  is_active: boolean;
  /** Self-editable details (0007). Shown only to the person, admins and active team members. */
  phone: string | null;
  phone_is_whatsapp: boolean;
  bio: string | null;
  /** Path inside the private profile-photos bucket, always under "<id>/". */
  photo_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface CoordinatorCampus {
  user_id: string;
  campus_id: string;
}

export interface UserInvite {
  id: string;
  email: string;
  role: InviteRole;
  campus_id: string | null;
  invited_by: string | null;
  accepted_at: string | null;
  created_at: string;
}

export interface EventRecord {
  id: string;
  title_en: string | null;
  title_ml: string | null;
  description_en: string | null;
  description_ml: string | null;
  event_type: EventType;
  visibility: EventVisibility;
  status: EventStatus;
  rejection_reason: string | null;
  campus_id: string;
  event_date: string; // YYYY-MM-DD
  start_time: string; // HH:MM or HH:MM:SS
  end_time: string | null;
  venue: string;
  maps_url: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  poster_path: string | null;
  poster_bucket: PosterBucket | null;
  recurrence_group_id: string | null;
  recurrence_rule: RecurrenceRule;
  created_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventWithCampus extends EventRecord {
  campus: Campus | null;
  poster_url?: string | null;
}

export interface EventVisitAssignment {
  id: string;
  event_id: string;
  assignee_profile_id: string | null;
  assignee_name: string;
  assignee_phone: string | null;
  status: VisitAssignmentStatus;
  notes: string | null;
  assigned_by: string | null;
  reminder_sent_at: string | null;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
  assignee_profile?: Pick<Profile, 'id' | 'full_name' | 'email' | 'role'> | null;
}

export interface EventVisitAssignmentWithEvent extends EventVisitAssignment {
  event: EventWithCampus | null;
}

export interface AppSettings {
  id: 1;
  require_approval_for_core_team_meetings: boolean;
  welcome_whatsapp_url: string | null;
  updated_by: string | null;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface SessionUser {
  id: string;
  email: string;
  profile: Profile;
  managedCampusIds: string[];
  isDemo: boolean;
}

export interface ProfileWithCampuses extends Profile {
  campus?: Campus | null;
  managed_campus_ids?: string[];
}

export interface EventFilters {
  campusId?: string;
  campusCode?: string;
  eventType?: EventType;
  dateRange?: 'today' | 'week' | 'month' | 'upcoming' | 'past' | 'all';
  visibility?: EventVisibility | 'all';
  status?: EventStatus | 'all';
  search?: string;
}

export function getLocalizedTitle(
  event: Pick<EventRecord, 'title_en' | 'title_ml'>,
  locale: Locale,
): string {
  if (locale === 'ml') {
    return event.title_ml?.trim() || event.title_en?.trim() || 'Untitled Event';
  }
  return event.title_en?.trim() || event.title_ml?.trim() || 'Untitled Event';
}

export function getLocalizedDescription(
  event: Pick<EventRecord, 'description_en' | 'description_ml'>,
  locale: Locale,
): string | null {
  if (locale === 'ml') {
    return event.description_ml?.trim() || event.description_en?.trim() || null;
  }
  return event.description_en?.trim() || event.description_ml?.trim() || null;
}

export function getLocalizedCampusName(
  campus: Pick<Campus, 'name_en' | 'name_ml'>,
  locale: Locale,
): string {
  if (locale === 'ml') {
    return campus.name_ml?.trim() || campus.name_en;
  }
  return campus.name_en;
}

export function isActiveTeamRole(role: UserRole | null | undefined, isActive = true): boolean {
  return isActive && (role === 'core_team' || role === 'coordinator' || role === 'admin');
}

export function hasAdminAccess(role: UserRole | null | undefined, isActive = true): boolean {
  return isActive && (role === 'admin' || role === 'core_team');
}

export function canManageEventsRole(role: UserRole | null | undefined, isActive = true): boolean {
  return isActive && (role === 'coordinator' || role === 'core_team' || role === 'admin');
}
