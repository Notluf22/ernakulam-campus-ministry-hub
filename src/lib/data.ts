import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { generateRecurrenceDates, matchesDateRange } from './dates';
import { DEMO_USER_IDS, getDemoStore, isValidDemoRole } from './demo-data';
import { DEMO_ROLE_COOKIE_NAME, isDemoMode } from './supabase/client';
import { createSupabaseServerClient } from './supabase/server';
import {
  canManageEventsRole,
  hasAdminAccess,
  isActiveTeamRole,
  type AppSettings,
  type AuditLog,
  type Campus,
  type CampusInternalDetails,
  type DemoRole,
  type EventFilters,
  type EventRecord,
  type EventStatus,
  type EventVisitAssignment,
  type EventVisitAssignmentWithEvent,
  type EventWithCampus,
  type Profile,
  type ProfileWithCampuses,
  type SessionUser,
  type UserInvite,
} from './types';
import {
  appSettingsUpdateSchema,
  campusUpsertSchema,
  eventCreateSchema,
  eventRejectSchema,
  eventUpdateSchema,
  inviteCreateSchema,
  profileAdminUpdateSchema,
  profileSelfUpdateSchema,
  visitAssignmentCreateSchema,
  visitAssignmentIdSchema,
  visitAssignmentRespondSchema,
  type CampusUpsertInput,
  type EventCreateInput,
  type EventUpdateInput,
  type InviteCreateInput,
  type ProfileAdminUpdateInput,
  type ProfileSelfUpdateInput,
  type VisitAssignmentCreateInput,
} from './validation';

export { isDemoMode };

export async function getDemoRole(): Promise<DemoRole> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(DEMO_ROLE_COOKIE_NAME)?.value;
    if (isValidDemoRole(raw)) return raw;
  } catch {
    // Fallback when called outside request scope
  }
  return 'public';
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EVENT_SELECT_WITH_CAMPUS = '*, campus:campuses!events_campus_id_fkey(*)';
const PROFILE_SELECT_WITH_CAMPUS = '*, campus:campuses!profiles_campus_id_fkey(*)';
const VISIT_ASSIGNMENT_SELECT =
  '*, event:events!event_visit_assignments_event_id_fkey(*, campus:campuses!events_campus_id_fkey(*)), assignee_profile:profiles!event_visit_assignments_assignee_profile_id_fkey(id, full_name, email, role)';

export const getCurrentSession = cache(async (): Promise<SessionUser | null> => {
  if (isDemoMode()) {
    const role = await getDemoRole();
    if (role === 'public') return null;
    const store = getDemoStore();
    const userId = DEMO_USER_IDS[role];
    const profile = store.profiles.find((p) => p.id === userId);
    if (!profile) return null;
    const managedCampusIds =
      hasAdminAccess(profile.role, profile.is_active)
        ? store.campuses.filter((c) => c.is_active).map((c) => c.id)
        : store.coordinatorCampuses
            .filter((cc) => cc.user_id === profile.id)
            .map((cc) => cc.campus_id);
    return {
      id: profile.id,
      email: profile.email,
      profile,
      managedCampusIds,
      isDemo: true,
    };
  }

  // Zero-hop anonymous fast-path: skip Supabase auth round-trip when no sb-* session cookie exists
  try {
    const cookieStore = await cookies();
    const hasSbCookie = cookieStore
      .getAll()
      .some((cookie) => cookie.name.startsWith('sb-'));
    if (!hasSbCookie) {
      return null;
    }
  } catch {
    // Outside request scope (e.g. build-time evaluation)
    return null;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return null;

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || !profile) return null;

  const typedProfile = profile as Profile;
  let managedCampusIds: string[] = [];

  if (hasAdminAccess(typedProfile.role, typedProfile.is_active)) {
    const { data: campuses } = await supabase
      .from('campuses')
      .select('id')
      .eq('is_active', true);
    managedCampusIds = (campuses ?? []).map((c: { id: string }) => c.id);
  } else if (typedProfile.role === 'coordinator') {
    const { data: rows } = await supabase
      .from('coordinator_campuses')
      .select('campus_id')
      .eq('user_id', user.id);
    const idSet = new Set(
      (rows ?? []).map((r: { campus_id: string }) => r.campus_id),
    );
    if (typedProfile.campus_id) {
      idSet.add(typedProfile.campus_id);
    }
    managedCampusIds = Array.from(idSet);
  }

  return {
    id: user.id,
    email: typedProfile.email,
    profile: typedProfile,
    managedCampusIds,
    isDemo: false,
  };
});

function attachCampus(event: EventRecord, campuses: Campus[]): EventWithCampus {
  const campus = campuses.find((c) => c.id === event.campus_id) ?? null;
  return {
    ...event,
    campus,
    poster_url:
      event.poster_path && /^https?:|^data:/.test(event.poster_path)
        ? event.poster_path
        : null,
  };
}

function applyEventFilters(
  events: EventWithCampus[],
  filters?: EventFilters,
): EventWithCampus[] {
  if (!filters) return events;
  const search = filters.search?.trim().toLowerCase();

  return events.filter((ev) => {
    if (filters.campusId && ev.campus_id !== filters.campusId) return false;
    if (
      filters.campusCode &&
      ev.campus?.code.toLowerCase() !== filters.campusCode.toLowerCase()
    ) {
      return false;
    }
    if (filters.eventType && ev.event_type !== filters.eventType) return false;
    if (filters.visibility && filters.visibility !== 'all' && ev.visibility !== filters.visibility) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && ev.status !== filters.status) {
      return false;
    }
    if (!matchesDateRange(ev.event_date, filters.dateRange)) return false;
    if (search) {
      const hay = [
        ev.title_en,
        ev.title_ml,
        ev.description_en,
        ev.description_ml,
        ev.venue,
        ev.campus?.name_en,
        ev.campus?.short_name,
        ev.campus?.area,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}

function sortEventsAsc(events: EventWithCampus[]): EventWithCampus[] {
  return [...events].sort((a, b) => {
    const dateCmp = a.event_date.localeCompare(b.event_date);
    if (dateCmp !== 0) return dateCmp;
    return a.start_time.localeCompare(b.start_time);
  });
}

function recordDemoAudit(
  actor: SessionUser | null,
  action: string,
  entityType: string,
  entityId: string,
  metadata: Record<string, unknown> = {},
) {
  const store = getDemoStore();
  store.auditLogs.unshift({
    id: crypto.randomUUID(),
    actor_id: actor?.id ?? null,
    actor_email: actor?.email ?? null,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata,
    created_at: new Date().toISOString(),
  });
  if (store.auditLogs.length > 200) {
    store.auditLogs.length = 200;
  }
}

export async function resolvePosterUrl(
  event: Pick<EventRecord, 'poster_path' | 'poster_bucket'>,
  existingClient?: SupabaseClient | null,
): Promise<string | null> {
  if (!event.poster_path) return null;
  if (/^https?:|^data:/.test(event.poster_path)) {
    return event.poster_path;
  }
  if (isDemoMode() || !event.poster_bucket) return null;

  const supabase = existingClient ?? (await createSupabaseServerClient());
  if (!supabase) return null;

  if (event.poster_bucket === 'event-posters-public') {
    const { data } = supabase.storage
      .from('event-posters-public')
      .getPublicUrl(event.poster_path);
    return data.publicUrl ?? null;
  }

  const { data, error } = await supabase.storage
    .from('event-posters-private')
    .createSignedUrl(event.poster_path, 3600);
  if (error) return null;
  return data?.signedUrl ?? null;
}

async function hydratePosterUrls(
  events: EventWithCampus[],
  existingClient?: SupabaseClient | null,
): Promise<EventWithCampus[]> {
  if (isDemoMode()) return events;
  const hasAnyPoster = events.some((ev) => Boolean(ev.poster_path));
  if (!hasAnyPoster) {
    return events.map((ev) => ({ ...ev, poster_url: null }));
  }
  const supabase = existingClient ?? (await createSupabaseServerClient());
  return Promise.all(
    events.map(async (ev) => ({
      ...ev,
      poster_url: ev.poster_path ? await resolvePosterUrl(ev, supabase) : null,
    })),
  );
}

// ============================================================================
// CAMPUSES
// ============================================================================

function stripPrivateCampus(campus: Campus): Campus {
  return {
    ...campus,
    category: campus.category ?? 'core_team_campus',
    contact_person: campus.contact_person ?? null,
    welcome_note: campus.welcome_note ?? null,
    whatsapp_group_url: campus.whatsapp_group_url ?? null,
    core_meeting_day: null,
    core_meeting_time: null,
    contact_phone: null,
    cct_responsible: null,
  };
}

function mergeCampusInternalDetails(
  raw: Partial<Campus> & Pick<Campus, 'id' | 'code' | 'name_en' | 'short_name' | 'area' | 'is_active' | 'created_at'>,
  details?: CampusInternalDetails | null,
): Campus {
  return {
    id: raw.id,
    code: raw.code,
    name_en: raw.name_en,
    name_ml: raw.name_ml ?? null,
    short_name: raw.short_name,
    area: raw.area,
    maps_url: raw.maps_url ?? null,
    category: raw.category ?? 'core_team_campus',
    contact_person: raw.contact_person ?? null,
    welcome_note: raw.welcome_note ?? null,
    whatsapp_group_url: raw.whatsapp_group_url ?? null,
    gathering_day: raw.gathering_day ?? null,
    gathering_time: raw.gathering_time ?? null,
    core_meeting_day: details?.core_meeting_day ?? raw.core_meeting_day ?? null,
    core_meeting_time: details?.core_meeting_time ?? raw.core_meeting_time ?? null,
    contact_phone: details?.contact_phone ?? raw.contact_phone ?? null,
    cct_responsible: details?.cct_responsible ?? raw.cct_responsible ?? null,
    is_active: raw.is_active,
    created_at: raw.created_at,
  };
}

const listCampusesCached = cache(async (includeInactive: boolean): Promise<Campus[]> => {
  const session = await getCurrentSession();
  const isTeam = Boolean(
    session && isActiveTeamRole(session.profile.role, session.profile.is_active),
  );

  if (isDemoMode()) {
    const store = getDemoStore();
    return store.campuses
      .filter((c) => includeInactive || c.is_active)
      .map((c) => (isTeam ? { ...c } : stripPrivateCampus(c)))
      .sort((a, b) => a.name_en.localeCompare(b.name_en));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  let campusQuery = supabase
    .from('campuses')
    .select('*')
    .order('name_en', { ascending: true });
  if (!includeInactive) {
    campusQuery = campusQuery.eq('is_active', true);
  }

  if (!isTeam) {
    const { data, error } = await campusQuery;
    if (error) throw new Error(error.message);
    return ((data ?? []) as Campus[]).map(stripPrivateCampus);
  }

  // Run public campuses + private internal details concurrently (zero waterfall)
  const [{ data, error }, { data: detailsRows, error: detailsError }] = await Promise.all([
    campusQuery,
    supabase.from('campus_internal_details').select('*'),
  ]);

  if (error) throw new Error(error.message);
  const rawCampuses = (data ?? []) as Campus[];

  if (detailsError) {
    // Fallback gracefully if migration 0006 hasn't been applied yet
    return rawCampuses.map((c) => mergeCampusInternalDetails(c, null));
  }

  const detailsMap = new Map<string, CampusInternalDetails>();
  for (const row of (detailsRows ?? []) as CampusInternalDetails[]) {
    detailsMap.set(row.campus_id, row);
  }

  return rawCampuses.map((c) =>
    mergeCampusInternalDetails(c, detailsMap.get(c.id) ?? null),
  );
});

export async function listCampuses(options?: {
  includeInactive?: boolean;
}): Promise<Campus[]> {
  return listCampusesCached(Boolean(options?.includeInactive));
}

export async function getCampusByCodeOrId(codeOrId: string): Promise<Campus | null> {
  const campuses = await listCampuses({ includeInactive: true });
  const lowered = codeOrId.trim().toLowerCase();
  return (
    campuses.find(
      (c) => c.id.toLowerCase() === lowered || c.code.toLowerCase() === lowered,
    ) ?? null
  );
}

export async function upsertCampus(
  input: CampusUpsertInput & { id?: string },
): Promise<Campus> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    throw new Error('Forbidden: Admin access required');
  }
  const parsed = campusUpsertSchema.parse(input);

  if (isDemoMode()) {
    const store = getDemoStore();
    if (input.id) {
      const idx = store.campuses.findIndex((c) => c.id === input.id);
      if (idx === -1) throw new Error('Campus not found');
      const updated: Campus = {
        ...store.campuses[idx],
        ...parsed,
        name_ml: parsed.name_ml ?? null,
        maps_url: parsed.maps_url ?? null,
        category: parsed.category,
        contact_person: parsed.contact_person ?? null,
        welcome_note: parsed.welcome_note ?? null,
        whatsapp_group_url: parsed.whatsapp_group_url ?? null,
        gathering_day: parsed.gathering_day ?? null,
        gathering_time: parsed.gathering_time ?? null,
        core_meeting_day: parsed.core_meeting_day ?? null,
        core_meeting_time: parsed.core_meeting_time ?? null,
        contact_phone: parsed.contact_phone ?? null,
        cct_responsible: parsed.cct_responsible ?? null,
      };
      store.campuses[idx] = updated;
      recordDemoAudit(session, 'campus.updated', 'campus', updated.id, {
        code: updated.code,
      });
      return updated;
    }

    const created: Campus = {
      id: crypto.randomUUID(),
      code: parsed.code,
      name_en: parsed.name_en,
      name_ml: parsed.name_ml ?? null,
      short_name: parsed.short_name,
      area: parsed.area,
      maps_url: parsed.maps_url ?? null,
      category: parsed.category,
      contact_person: parsed.contact_person ?? null,
      welcome_note: parsed.welcome_note ?? null,
      whatsapp_group_url: parsed.whatsapp_group_url ?? null,
      gathering_day: parsed.gathering_day ?? null,
      gathering_time: parsed.gathering_time ?? null,
      core_meeting_day: parsed.core_meeting_day ?? null,
      core_meeting_time: parsed.core_meeting_time ?? null,
      contact_phone: parsed.contact_phone ?? null,
      cct_responsible: parsed.cct_responsible ?? null,
      is_active: parsed.is_active,
      created_at: new Date().toISOString(),
    };
    store.campuses.push(created);
    recordDemoAudit(session, 'campus.created', 'campus', created.id, {
      code: created.code,
    });
    return created;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  // Keep private fields strictly out of public.campuses (core_meeting_day stays NULL)
  const publicPayload = {
    code: parsed.code,
    name_en: parsed.name_en,
    name_ml: parsed.name_ml ?? null,
    short_name: parsed.short_name,
    area: parsed.area,
    maps_url: parsed.maps_url ?? null,
    category: parsed.category,
    contact_person: parsed.contact_person ?? null,
    welcome_note: parsed.welcome_note ?? null,
    whatsapp_group_url: parsed.whatsapp_group_url ?? null,
    gathering_day: parsed.gathering_day ?? null,
    gathering_time: parsed.gathering_time ?? null,
    core_meeting_day: null,
    is_active: parsed.is_active,
  };

  const query = input.id
    ? supabase.from('campuses').update(publicPayload).eq('id', input.id).select('*').single()
    : supabase.from('campuses').insert(publicPayload).select('*').single();

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const savedCampus = data as Campus;
  const internalPayload = {
    campus_id: savedCampus.id,
    core_meeting_day: parsed.core_meeting_day ?? null,
    core_meeting_time: parsed.core_meeting_time ?? null,
    contact_phone: parsed.contact_phone ?? null,
    cct_responsible: parsed.cct_responsible ?? null,
    updated_at: new Date().toISOString(),
  };

  const { data: internalRow, error: internalError } = await supabase
    .from('campus_internal_details')
    .upsert(internalPayload, { onConflict: 'campus_id' })
    .select('*')
    .single();

  if (internalError) throw new Error(internalError.message);

  return mergeCampusInternalDetails(
    savedCampus,
    internalRow as CampusInternalDetails,
  );
}

/**
 * Known Ernakulam Campus Core Team (CCT) & Admin members, including active
 * admins and newly invited CCT members without assigned campuses yet.
 */
const BASE_CCT_MEMBERS: readonly string[] = [
  'Adhish',
  'Amiliya',
  'Angela',
  'Anna Aghin',
  'Anna Rose',
  'Anwin',
  'Astel',
  'Edwin',
  'Fulton',
  'Jobin',
  'Joel',
  'Johanna',
  'Manoj',
  'Theja',
  'Theresa',
];

function mergeCctNames(
  assignedNames: Iterable<string | null | undefined>,
  profileNames: Iterable<string | null | undefined>,
): string[] {
  const canonical = new Map<string, string>();

  const addBase = (raw: string | null | undefined) => {
    const cleaned = raw?.trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (!canonical.has(key)) {
      canonical.set(key, cleaned);
    }
  };

  for (const name of BASE_CCT_MEMBERS) addBase(name);
  for (const name of assignedNames) addBase(name);

  for (const raw of profileNames) {
    const cleaned = raw?.replace(/\s*\([^)]*\)\s*$/g, '').trim();
    if (!cleaned) continue;
    const lower = cleaned.toLowerCase();
    let covered = false;
    for (const existingLower of canonical.keys()) {
      if (lower === existingLower || lower.startsWith(`${existingLower} `)) {
        covered = true;
        break;
      }
    }
    if (!covered) {
      canonical.set(lower, cleaned);
    }
  }

  return Array.from(canonical.values()).sort((a, b) =>
    a.localeCompare(b, 'en', { sensitivity: 'base' }),
  );
}

const listCctMembersCached = cache(async (): Promise<string[]> => {
  const session = await getCurrentSession();
  if (!session || !isActiveTeamRole(session.profile.role, session.profile.is_active)) {
    return [];
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    return mergeCctNames(
      store.campuses.map((c) => c.cct_responsible),
      store.profiles
        .filter((p) => p.is_active && (p.role === 'admin' || p.role === 'core_team'))
        .map((p) => p.full_name),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [...BASE_CCT_MEMBERS];

  const [detailsRes, profilesRes] = await Promise.all([
    supabase
      .from('campus_internal_details')
      .select('cct_responsible')
      .not('cct_responsible', 'is', null),
    supabase
      .from('profiles')
      .select('full_name')
      .eq('is_active', true)
      .in('role', ['admin', 'core_team']),
  ]);

  const assignedNames = ((detailsRes.data ?? []) as { cct_responsible: string | null }[]).map(
    (r) => r.cct_responsible,
  );
  const profileNames = ((profilesRes.data ?? []) as { full_name: string | null }[]).map(
    (p) => p.full_name,
  );

  return mergeCctNames(assignedNames, profileNames);
});

/**
 * Returns the deduplicated, sorted list of all Ernakulam CCT & Admin members
 * (including members with zero campuses assigned yet). Strictly active-team-only.
 */
export async function listCctMembers(): Promise<string[]> {
  return listCctMembersCached();
}

// ============================================================================
// EVENTS — QUERIES
// ============================================================================

function stripPrivateCampusFields(ev: EventWithCampus): EventWithCampus {
  return {
    ...ev,
    campus: ev.campus ? stripPrivateCampus(ev.campus) : null,
  };
}

const listRawPublicEventsCached = cache(async (): Promise<EventWithCampus[]> => {
  if (isDemoMode()) {
    const store = getDemoStore();
    return sortEventsAsc(
      store.events
        .filter(
          (e) =>
            e.visibility === 'public' &&
            (e.status === 'approved' || e.status === 'cancelled'),
        )
        .map((e) => stripPrivateCampusFields(attachCampus(e, store.campuses))),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('events')
    .select(EVENT_SELECT_WITH_CAMPUS)
    .eq('visibility', 'public')
    .in('status', ['approved', 'cancelled'])
    .order('event_date', { ascending: true })
    .order('start_time', { ascending: true });

  if (error) throw new Error(error.message);
  return (await hydratePosterUrls((data ?? []) as EventWithCampus[], supabase)).map(
    stripPrivateCampusFields,
  );
});

export async function listPublicEvents(
  filters?: EventFilters,
): Promise<EventWithCampus[]> {
  const events = await listRawPublicEventsCached();
  return applyEventFilters(events, filters);
}

export async function listCoreTeamEvents(
  filters?: EventFilters,
): Promise<EventWithCampus[]> {
  const session = await getCurrentSession();
  if (!session || !isActiveTeamRole(session.profile.role, session.profile.is_active)) {
    return [];
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    const visible = store.events
      .filter(
        (e) =>
          e.visibility === 'core_team' &&
          (e.status === 'approved' || e.status === 'cancelled'),
      )
      .map((e) => attachCampus(e, store.campuses));
    return sortEventsAsc(applyEventFilters(visible, filters));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('events')
    .select(EVENT_SELECT_WITH_CAMPUS)
    .eq('visibility', 'core_team')
    .in('status', ['approved', 'cancelled'])
    .order('event_date', { ascending: true })
    .order('start_time', { ascending: true });

  if (error) throw new Error(error.message);
  const hydrated = await hydratePosterUrls((data ?? []) as EventWithCampus[], supabase);
  return applyEventFilters(hydrated, filters);
}

export async function getEventById(id: string): Promise<EventWithCampus | null> {
  const session = await getCurrentSession();
  const isTeam = Boolean(
    session && isActiveTeamRole(session.profile.role, session.profile.is_active),
  );
  const isAdmin = Boolean(
    session && hasAdminAccess(session.profile.role, session.profile.is_active),
  );

  if (isDemoMode()) {
    const store = getDemoStore();
    const found = store.events.find((e) => e.id === id);
    if (!found) return null;

    // Enforce the exact same privacy rules as Postgres RLS
    if (isAdmin) {
      return attachCampus(found, store.campuses);
    }
    if (
      session?.profile.role === 'coordinator' &&
      session.profile.is_active &&
      (session.managedCampusIds.includes(found.campus_id) ||
        found.created_by === session.id)
    ) {
      return attachCampus(found, store.campuses);
    }
    if (found.visibility === 'core_team') {
      if (!isTeam) return null;
      if (found.status !== 'approved' && found.status !== 'cancelled') return null;
      return attachCampus(found, store.campuses);
    }
    if (found.status !== 'approved' && found.status !== 'cancelled') {
      return null;
    }
    const hydrated = attachCampus(found, store.campuses);
    return isTeam ? hydrated : stripPrivateCampusFields(hydrated);
  }

  if (!UUID_REGEX.test(id)) return null;

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('events')
    .select(EVENT_SELECT_WITH_CAMPUS)
    .eq('id', id)
    .maybeSingle();

  if (error || !data) return null;
  const ev = data as EventWithCampus;
  const hydrated: EventWithCampus = {
    ...ev,
    poster_url: ev.poster_path ? await resolvePosterUrl(ev, supabase) : null,
  };
  return isTeam ? hydrated : stripPrivateCampusFields(hydrated);
}

export async function listCoordinatorEvents(filters?: {
  status?: EventStatus | 'all';
  campusId?: string;
}): Promise<EventWithCampus[]> {
  const session = await getCurrentSession();
  if (
    !session ||
    !session.profile.is_active ||
    !canManageEventsRole(session.profile.role, session.profile.is_active)
  ) {
    return [];
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    const allowed = store.events
      .filter((e) => {
        if (hasAdminAccess(session.profile.role, session.profile.is_active)) return true;
        return (
          session.managedCampusIds.includes(e.campus_id) || e.created_by === session.id
        );
      })
      .map((e) => attachCampus(e, store.campuses));

    return sortEventsAsc(
      applyEventFilters(allowed, {
        status: filters?.status ?? 'all',
        campusId: filters?.campusId,
      }),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  let query = supabase
    .from('events')
    .select(EVENT_SELECT_WITH_CAMPUS)
    .order('event_date', { ascending: true })
    .order('start_time', { ascending: true });

  if (session.profile.role === 'coordinator') {
    const validCampusIds = session.managedCampusIds.filter((cid) => UUID_REGEX.test(cid));
    if (validCampusIds.length > 0) {
      query = query.or(
        `campus_id.in.(${validCampusIds.join(',')}),created_by.eq.${session.id}`,
      );
    } else {
      query = query.eq('created_by', session.id);
    }
  }
  if (filters?.campusId) {
    query = query.eq('campus_id', filters.campusId);
  }
  if (filters?.status && filters.status !== 'all') {
    query = query.eq('status', filters.status);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return hydratePosterUrls((data ?? []) as EventWithCampus[], supabase);
}

export async function listPendingEvents(): Promise<EventWithCampus[]> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    return [];
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    return sortEventsAsc(
      store.events
        .filter((e) => e.status === 'pending')
        .map((e) => attachCampus(e, store.campuses)),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('events')
    .select(EVENT_SELECT_WITH_CAMPUS)
    .eq('status', 'pending')
    .order('event_date', { ascending: true })
    .order('start_time', { ascending: true });

  if (error) throw new Error(error.message);
  return hydratePosterUrls((data ?? []) as EventWithCampus[], supabase);
}

export async function listAllEventsAdmin(
  filters?: EventFilters,
): Promise<EventWithCampus[]> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    return [];
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    const all = store.events.map((e) => attachCampus(e, store.campuses));
    return sortEventsAsc(applyEventFilters(all, filters));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('events')
    .select(EVENT_SELECT_WITH_CAMPUS)
    .order('event_date', { ascending: true })
    .order('start_time', { ascending: true });

  if (error) throw new Error(error.message);
  const hydrated = await hydratePosterUrls((data ?? []) as EventWithCampus[], supabase);
  return applyEventFilters(hydrated, filters);
}

// ============================================================================
// EVENTS — MUTATIONS
// ============================================================================

export async function createEvents(input: EventCreateInput): Promise<EventWithCampus[]> {
  const session = await getCurrentSession();
  if (
    !session ||
    !session.profile.is_active ||
    !canManageEventsRole(session.profile.role, session.profile.is_active)
  ) {
    throw new Error('Forbidden: Coordinator or Admin access required');
  }

  const parsed = eventCreateSchema.parse(input);
  if (
    session.profile.role === 'coordinator' &&
    !session.managedCampusIds.includes(parsed.campus_id)
  ) {
    throw new Error('Forbidden: You can only create events for your assigned campus');
  }

  const settings = await getAppSettings();
  const visibility =
    parsed.event_type === 'core_team_meeting'
      ? 'core_team'
      : (parsed.visibility ?? 'public');

  const isAutoApproved =
    hasAdminAccess(session.profile.role, session.profile.is_active) ||
    (parsed.event_type === 'core_team_meeting' &&
      !settings.require_approval_for_core_team_meetings);

  const status: EventStatus = isAutoApproved ? 'approved' : 'pending';
  const dates = generateRecurrenceDates(
    parsed.event_date,
    parsed.recurrence_rule,
    parsed.recurrence_count,
  );
  const recurrenceGroupId = dates.length > 1 ? crypto.randomUUID() : null;
  const nowIso = new Date().toISOString();

  const posterBucket = parsed.poster_path
    ? visibility === 'core_team'
      ? 'event-posters-private'
      : (parsed.poster_bucket ?? 'event-posters-public')
    : null;

  if (isDemoMode()) {
    const store = getDemoStore();
    const created: EventWithCampus[] = dates.map((eventDate) => {
      const record: EventRecord = {
        id: crypto.randomUUID(),
        title_en: parsed.title_en ?? null,
        title_ml: parsed.title_ml ?? null,
        description_en: parsed.description_en ?? null,
        description_ml: parsed.description_ml ?? null,
        event_type: parsed.event_type,
        visibility,
        status,
        rejection_reason: null,
        campus_id: parsed.campus_id,
        event_date: eventDate,
        start_time: parsed.start_time,
        end_time: parsed.end_time ?? null,
        venue: parsed.venue,
        maps_url: parsed.maps_url ?? null,
        contact_name: parsed.contact_name ?? null,
        contact_phone: parsed.contact_phone ?? null,
        poster_path: parsed.poster_path ?? null,
        poster_bucket: posterBucket,
        recurrence_group_id: recurrenceGroupId,
        recurrence_rule: parsed.recurrence_rule,
        created_by: session.id,
        approved_by: isAutoApproved ? session.id : null,
        approved_at: isAutoApproved ? nowIso : null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      store.events.push(record);
      return attachCampus(record, store.campuses);
    });

    recordDemoAudit(session, 'event.created', 'event', created[0]?.id ?? 'batch', {
      count: created.length,
      status,
      visibility,
      event_type: parsed.event_type,
    });
    return created;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const rows = dates.map((eventDate) => ({
    title_en: parsed.title_en ?? null,
    title_ml: parsed.title_ml ?? null,
    description_en: parsed.description_en ?? null,
    description_ml: parsed.description_ml ?? null,
    event_type: parsed.event_type,
    visibility,
    status,
    campus_id: parsed.campus_id,
    event_date: eventDate,
    start_time: parsed.start_time,
    end_time: parsed.end_time ?? null,
    venue: parsed.venue,
    maps_url: parsed.maps_url ?? null,
    contact_name: parsed.contact_name ?? null,
    contact_phone: parsed.contact_phone ?? null,
    poster_path: parsed.poster_path ?? null,
    poster_bucket: posterBucket,
    recurrence_group_id: recurrenceGroupId,
    recurrence_rule: parsed.recurrence_rule,
    created_by: session.id,
    approved_by: isAutoApproved ? session.id : null,
    approved_at: isAutoApproved ? nowIso : null,
  }));

  const { data, error } = await supabase
    .from('events')
    .insert(rows)
    .select(EVENT_SELECT_WITH_CAMPUS);

  if (error) throw new Error(error.message);
  return hydratePosterUrls((data ?? []) as EventWithCampus[], supabase);
}

export async function updateEvent(
  id: string,
  input: EventUpdateInput,
): Promise<EventWithCampus> {
  const session = await getCurrentSession();
  if (
    !session ||
    !session.profile.is_active ||
    !canManageEventsRole(session.profile.role, session.profile.is_active)
  ) {
    throw new Error('Forbidden');
  }

  const parsed = eventUpdateSchema.parse(input);

  if (isDemoMode()) {
    const store = getDemoStore();
    const idx = store.events.findIndex((e) => e.id === id);
    if (idx === -1) throw new Error('Event not found');
    const existing = store.events[idx];

    if (
      session.profile.role === 'coordinator' &&
      !session.managedCampusIds.includes(existing.campus_id)
    ) {
      throw new Error('Forbidden: Cannot edit events for another campus');
    }

    const nextEventType = parsed.event_type ?? existing.event_type;
    const nextVisibility =
      nextEventType === 'core_team_meeting'
        ? 'core_team'
        : (parsed.visibility ?? existing.visibility);

    let nextStatus = existing.status;
    let nextRejectionReason = existing.rejection_reason;

    // Mirror Postgres enforce_event_workflow(): editing an approved/rejected public event as a coordinator returns it to pending
    if (session.profile.role === 'coordinator') {
      if (nextVisibility === 'public') {
        nextStatus = 'pending';
        nextRejectionReason = null;
      } else if (
        nextEventType === 'core_team_meeting' &&
        store.settings.require_approval_for_core_team_meetings
      ) {
        nextStatus = 'pending';
        nextRejectionReason = null;
      }
    }

    const updated: EventRecord = {
      ...existing,
      ...(parsed.title_en !== undefined ? { title_en: parsed.title_en } : {}),
      ...(parsed.title_ml !== undefined ? { title_ml: parsed.title_ml } : {}),
      ...(parsed.description_en !== undefined ? { description_en: parsed.description_en } : {}),
      ...(parsed.description_ml !== undefined ? { description_ml: parsed.description_ml } : {}),
      event_type: nextEventType,
      visibility: nextVisibility,
      status: nextStatus,
      rejection_reason: nextRejectionReason,
      ...(parsed.campus_id !== undefined ? { campus_id: parsed.campus_id } : {}),
      ...(parsed.event_date !== undefined ? { event_date: parsed.event_date } : {}),
      ...(parsed.start_time !== undefined ? { start_time: parsed.start_time } : {}),
      ...(parsed.end_time !== undefined ? { end_time: parsed.end_time } : {}),
      ...(parsed.venue !== undefined ? { venue: parsed.venue } : {}),
      ...(parsed.maps_url !== undefined ? { maps_url: parsed.maps_url } : {}),
      ...(parsed.contact_name !== undefined ? { contact_name: parsed.contact_name } : {}),
      ...(parsed.contact_phone !== undefined ? { contact_phone: parsed.contact_phone } : {}),
      ...(parsed.poster_path !== undefined ? { poster_path: parsed.poster_path } : {}),
      ...(parsed.poster_bucket !== undefined ? { poster_bucket: parsed.poster_bucket } : {}),
      updated_at: new Date().toISOString(),
    };

    store.events[idx] = updated;
    recordDemoAudit(session, 'event.updated', 'event', updated.id, {
      status: updated.status,
    });
    return attachCampus(updated, store.campuses);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { data, error } = await supabase
    .from('events')
    .update({
      ...parsed,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(EVENT_SELECT_WITH_CAMPUS)
    .single();

  if (error) throw new Error(error.message);
  const ev = data as EventWithCampus;
  return {
    ...ev,
    poster_url: ev.poster_path ? await resolvePosterUrl(ev, supabase) : null,
  };
}

export async function cancelEvent(id: string): Promise<EventWithCampus> {
  const session = await getCurrentSession();
  if (
    !session ||
    !session.profile.is_active ||
    !canManageEventsRole(session.profile.role, session.profile.is_active)
  ) {
    throw new Error('Forbidden');
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    const idx = store.events.findIndex((e) => e.id === id);
    if (idx === -1) throw new Error('Event not found');
    const existing = store.events[idx];
    if (
      session.profile.role === 'coordinator' &&
      !session.managedCampusIds.includes(existing.campus_id)
    ) {
      throw new Error('Forbidden');
    }
    const updated: EventRecord = {
      ...existing,
      status: 'cancelled',
      updated_at: new Date().toISOString(),
    };
    store.events[idx] = updated;
    recordDemoAudit(session, 'event.cancelled', 'event', updated.id, {
      title: updated.title_en ?? updated.title_ml,
    });
    return attachCampus(updated, store.campuses);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { data, error } = await supabase
    .from('events')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(EVENT_SELECT_WITH_CAMPUS)
    .single();

  if (error) throw new Error(error.message);
  const ev = data as EventWithCampus;
  return {
    ...ev,
    poster_url: ev.poster_path ? await resolvePosterUrl(ev, supabase) : null,
  };
}

export async function approveEvent(id: string): Promise<EventWithCampus> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    throw new Error('Forbidden: Admin access required');
  }

  const nowIso = new Date().toISOString();

  if (isDemoMode()) {
    const store = getDemoStore();
    const idx = store.events.findIndex((e) => e.id === id);
    if (idx === -1) throw new Error('Event not found');
    const updated: EventRecord = {
      ...store.events[idx],
      status: 'approved',
      rejection_reason: null,
      approved_by: session.id,
      approved_at: nowIso,
      updated_at: nowIso,
    };
    store.events[idx] = updated;
    recordDemoAudit(session, 'event.approved', 'event', updated.id, {
      title: updated.title_en ?? updated.title_ml,
    });
    return attachCampus(updated, store.campuses);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { data, error } = await supabase
    .from('events')
    .update({
      status: 'approved',
      rejection_reason: null,
      approved_by: session.id,
      approved_at: nowIso,
      updated_at: nowIso,
    })
    .eq('id', id)
    .select(EVENT_SELECT_WITH_CAMPUS)
    .single();

  if (error) throw new Error(error.message);
  const ev = data as EventWithCampus;
  return {
    ...ev,
    poster_url: ev.poster_path ? await resolvePosterUrl(ev, supabase) : null,
  };
}

export async function approveRecurrenceSeries(groupId: string): Promise<number> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    throw new Error('Forbidden: Admin access required');
  }

  const nowIso = new Date().toISOString();

  if (isDemoMode()) {
    const store = getDemoStore();
    let count = 0;
    store.events = store.events.map((ev) => {
      if (ev.recurrence_group_id === groupId && ev.status === 'pending') {
        count += 1;
        return {
          ...ev,
          status: 'approved',
          rejection_reason: null,
          approved_by: session.id,
          approved_at: nowIso,
          updated_at: nowIso,
        };
      }
      return ev;
    });
    recordDemoAudit(session, 'event.series_approved', 'recurrence_group', groupId, {
      approved_count: count,
    });
    return count;
  }

  if (!UUID_REGEX.test(groupId)) {
    throw new Error('Invalid recurrence series ID');
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { data, error } = await supabase.rpc('approve_recurrence_series', {
    p_group_id: groupId,
  });
  if (error) throw new Error(error.message);
  return typeof data === 'number' ? data : Number(data) || 0;
}

export async function rejectEvent(
  id: string,
  reason: string,
): Promise<EventWithCampus> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    throw new Error('Forbidden: Admin access required');
  }

  const parsed = eventRejectSchema.parse({ reason });
  const nowIso = new Date().toISOString();

  if (isDemoMode()) {
    const store = getDemoStore();
    const idx = store.events.findIndex((e) => e.id === id);
    if (idx === -1) throw new Error('Event not found');
    const updated: EventRecord = {
      ...store.events[idx],
      status: 'rejected',
      rejection_reason: parsed.reason,
      updated_at: nowIso,
    };
    store.events[idx] = updated;
    recordDemoAudit(session, 'event.rejected', 'event', updated.id, {
      reason: parsed.reason,
    });
    return attachCampus(updated, store.campuses);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { data, error } = await supabase
    .from('events')
    .update({
      status: 'rejected',
      rejection_reason: parsed.reason,
      updated_at: nowIso,
    })
    .eq('id', id)
    .select(EVENT_SELECT_WITH_CAMPUS)
    .single();

  if (error) throw new Error(error.message);
  const ev = data as EventWithCampus;
  return {
    ...ev,
    poster_url: ev.poster_path ? await resolvePosterUrl(ev, supabase) : null,
  };
}

export async function deleteEvent(id: string): Promise<void> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    throw new Error('Forbidden: Admin access required');
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    store.events = store.events.filter((e) => e.id !== id);
    recordDemoAudit(session, 'event.deleted', 'event', id);
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { error } = await supabase.from('events').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ============================================================================
// INVITES & PROFILES (ADMIN)
// ============================================================================

export async function listInvites(): Promise<UserInvite[]> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    return [];
  }

  if (isDemoMode()) {
    return [...getDemoStore().invites].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('user_invites')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as UserInvite[];
}

export async function createInvite(input: InviteCreateInput): Promise<UserInvite> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    throw new Error('Forbidden: Admin access required');
  }

  const parsed = inviteCreateSchema.parse(input);

  if (isDemoMode()) {
    const store = getDemoStore();
    const existing = store.invites.find((i) => i.email.toLowerCase() === parsed.email);
    if (existing) {
      throw new Error('An invite for this email already exists.');
    }
    const created: UserInvite = {
      id: crypto.randomUUID(),
      email: parsed.email,
      role: parsed.role,
      campus_id: parsed.campus_id ?? null,
      invited_by: session.id,
      accepted_at: null,
      created_at: new Date().toISOString(),
    };
    store.invites.unshift(created);
    recordDemoAudit(session, 'invite.created', 'user_invite', created.id, {
      email: created.email,
      role: created.role,
    });
    return created;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { data, error } = await supabase
    .from('user_invites')
    .insert({
      email: parsed.email,
      role: parsed.role,
      campus_id: parsed.campus_id ?? null,
      invited_by: session.id,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('An invite for this email already exists.');
    }
    throw new Error(error.message);
  }
  return data as UserInvite;
}

export async function revokeInvite(id: string): Promise<void> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    throw new Error('Forbidden: Admin access required');
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    store.invites = store.invites.filter((i) => i.id !== id);
    recordDemoAudit(session, 'invite.revoked', 'user_invite', id);
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { error } = await supabase.from('user_invites').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function listProfiles(): Promise<ProfileWithCampuses[]> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    return [];
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    return store.profiles.map((p) => ({
      ...p,
      campus: store.campuses.find((c) => c.id === p.campus_id) ?? null,
      managed_campus_ids: store.coordinatorCampuses
        .filter((cc) => cc.user_id === p.id)
        .map((cc) => cc.campus_id),
    }));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const [{ data: profiles, error }, { data: ccRows, error: ccError }] = await Promise.all([
    supabase
      .from('profiles')
      .select(PROFILE_SELECT_WITH_CAMPUS)
      .order('created_at', { ascending: false }),
    supabase.from('coordinator_campuses').select('*'),
  ]);

  if (error) throw new Error(error.message);
  if (ccError) throw new Error(ccError.message);

  const ccMap = new Map<string, string[]>();
  for (const row of (ccRows ?? []) as { user_id: string; campus_id: string }[]) {
    const list = ccMap.get(row.user_id) ?? [];
    list.push(row.campus_id);
    ccMap.set(row.user_id, list);
  }

  return ((profiles ?? []) as ProfileWithCampuses[]).map((p) => ({
    ...p,
    managed_campus_ids: ccMap.get(p.id) ?? [],
  }));
}

export async function updateProfileAsAdmin(
  userId: string,
  input: ProfileAdminUpdateInput,
): Promise<ProfileWithCampuses> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    throw new Error('Forbidden: Admin access required');
  }

  const parsed = profileAdminUpdateSchema.parse(input);

  if (isDemoMode()) {
    const store = getDemoStore();
    const idx = store.profiles.findIndex((p) => p.id === userId);
    if (idx === -1) throw new Error('User not found');

    const updated: Profile = {
      ...store.profiles[idx],
      role: parsed.role,
      campus_id: parsed.campus_id ?? null,
      is_active: parsed.is_active,
      updated_at: new Date().toISOString(),
    };
    store.profiles[idx] = updated;

    if (parsed.managed_campus_ids !== undefined) {
      store.coordinatorCampuses = store.coordinatorCampuses.filter(
        (cc) => cc.user_id !== userId,
      );
      for (const campusId of parsed.managed_campus_ids) {
        store.coordinatorCampuses.push({ user_id: userId, campus_id: campusId });
      }
    } else if (parsed.role === 'coordinator' && parsed.campus_id) {
      const hasAny = store.coordinatorCampuses.some((cc) => cc.user_id === userId);
      if (!hasAny) {
        store.coordinatorCampuses.push({ user_id: userId, campus_id: parsed.campus_id });
      }
    }

    recordDemoAudit(session, 'profile.updated', 'profile', userId, {
      role: updated.role,
      campus_id: updated.campus_id,
      is_active: updated.is_active,
    });

    return {
      ...updated,
      campus: store.campuses.find((c) => c.id === updated.campus_id) ?? null,
      managed_campus_ids: store.coordinatorCampuses
        .filter((cc) => cc.user_id === userId)
        .map((cc) => cc.campus_id),
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { data, error } = await supabase
    .from('profiles')
    .update({
      role: parsed.role,
      campus_id: parsed.campus_id ?? null,
      is_active: parsed.is_active,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select(PROFILE_SELECT_WITH_CAMPUS)
    .single();

  if (error) throw new Error(error.message);

  let managedCampusIds: string[] = [];

  if (parsed.managed_campus_ids !== undefined) {
    const uniqueCampusIds = Array.from(new Set(parsed.managed_campus_ids));
    const { error: deleteError } = await supabase
      .from('coordinator_campuses')
      .delete()
      .eq('user_id', userId);
    if (deleteError) throw new Error(deleteError.message);

    if (uniqueCampusIds.length > 0) {
      const { error: insertError } = await supabase.from('coordinator_campuses').insert(
        uniqueCampusIds.map((campus_id) => ({
          user_id: userId,
          campus_id,
        })),
      );
      if (insertError) throw new Error(insertError.message);
    }
    managedCampusIds = uniqueCampusIds;
  } else {
    const { data: ccRows, error: ccError } = await supabase
      .from('coordinator_campuses')
      .select('campus_id')
      .eq('user_id', userId);
    if (ccError) throw new Error(ccError.message);
    managedCampusIds = (ccRows ?? []).map((r: { campus_id: string }) => r.campus_id);
  }

  return {
    ...(data as ProfileWithCampuses),
    managed_campus_ids: managedCampusIds,
  };
}

// ============================================================================
// OWN PROFILE (self-edit: name, phone, bio, photo; never role/campus/status)
// ============================================================================

/** Signed URL for a profile photo, or the data URL used in demo mode. */
export async function resolveProfilePhotoUrl(
  profile: Pick<Profile, 'photo_path'>,
): Promise<string | null> {
  if (!profile.photo_path) return null;
  if (/^data:/.test(profile.photo_path)) return profile.photo_path;
  if (isDemoMode()) return null;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.storage
    .from('profile-photos')
    .createSignedUrl(profile.photo_path, 3600);
  return error ? null : (data?.signedUrl ?? null);
}

/**
 * Updates the signed-in person's own profile. `photoPath` is a new photo already
 * stored under "<id>/" (or a data URL in demo mode); undefined keeps the current one.
 */
export async function updateOwnProfile(
  input: ProfileSelfUpdateInput,
  photoPath?: string,
): Promise<Profile> {
  const session = await getCurrentSession();
  if (!session || !session.profile.is_active) {
    throw new Error('Forbidden: sign in to edit your profile');
  }
  const parsed = profileSelfUpdateSchema.parse(input);
  const previousPhoto = session.profile.photo_path;
  const nextPhoto = photoPath ?? (parsed.remove_photo ? null : previousPhoto);
  const changes = {
    full_name: parsed.full_name,
    phone: parsed.phone ?? null,
    phone_is_whatsapp: parsed.phone_is_whatsapp,
    bio: parsed.bio ?? null,
    photo_path: nextPhoto,
  };

  if (isDemoMode()) {
    const store = getDemoStore();
    const idx = store.profiles.findIndex((p) => p.id === session.id);
    if (idx === -1) throw new Error('Profile not found');
    const updated: Profile = { ...store.profiles[idx], ...changes, updated_at: new Date().toISOString() };
    store.profiles[idx] = updated;
    recordDemoAudit(session, 'profile.self_updated', 'profile', session.id, {
      fields: Object.keys(changes),
    });
    return updated;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { data, error } = await supabase
    .from('profiles')
    .update({ ...changes, updated_at: new Date().toISOString() })
    .eq('id', session.id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);

  // Best effort: drop the old photo once the new path is saved.
  if (previousPhoto && previousPhoto !== nextPhoto && !/^data:/.test(previousPhoto)) {
    await supabase.storage.from('profile-photos').remove([previousPhoto]);
  }
  return data as Profile;
}

// ============================================================================
// APP SETTINGS & AUDIT LOGS
// ============================================================================

export const getPublicWelcomeWhatsappUrl = cache(async (): Promise<string | null> => {
  const envFallback = process.env.NEXT_PUBLIC_WELCOME_WHATSAPP_URL?.trim() || null;

  if (isDemoMode()) {
    return getDemoStore().settings.welcome_whatsapp_url ?? envFallback;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return envFallback;

  const { data, error } = await supabase.rpc('get_welcome_whatsapp_url');
  if (!error && typeof data === 'string' && data.trim()) {
    return data.trim();
  }
  return envFallback;
});

export const getAppSettings = cache(async (): Promise<AppSettings> => {
  if (isDemoMode()) {
    return getDemoStore().settings;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      id: 1,
      require_approval_for_core_team_meetings: false,
      welcome_whatsapp_url: null,
      updated_by: null,
      updated_at: new Date().toISOString(),
    };
  }

  const { data } = await supabase
    .from('app_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (!data) {
    return {
      id: 1,
      require_approval_for_core_team_meetings: false,
      welcome_whatsapp_url: null,
      updated_by: null,
      updated_at: new Date().toISOString(),
    };
  }
  return {
    ...(data as AppSettings),
    welcome_whatsapp_url: (data as Partial<AppSettings>).welcome_whatsapp_url ?? null,
  };
});

export async function updateAppSettings(input: {
  require_approval_for_core_team_meetings?: boolean;
  welcome_whatsapp_url?: string | null;
}): Promise<AppSettings> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    throw new Error('Forbidden: Admin access required');
  }

  const parsed = appSettingsUpdateSchema.parse(input);
  const nowIso = new Date().toISOString();

  if (isDemoMode()) {
    const store = getDemoStore();
    store.settings = {
      id: 1,
      require_approval_for_core_team_meetings:
        parsed.require_approval_for_core_team_meetings ??
        store.settings.require_approval_for_core_team_meetings,
      welcome_whatsapp_url:
        parsed.welcome_whatsapp_url !== undefined
          ? parsed.welcome_whatsapp_url
          : store.settings.welcome_whatsapp_url,
      updated_by: session.id,
      updated_at: nowIso,
    };
    recordDemoAudit(session, 'settings.updated', 'app_settings', '1', parsed);
    return store.settings;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const updatePayload: Record<string, unknown> = {
    updated_by: session.id,
    updated_at: nowIso,
  };
  if (parsed.require_approval_for_core_team_meetings !== undefined) {
    updatePayload.require_approval_for_core_team_meetings =
      parsed.require_approval_for_core_team_meetings;
  }
  if (parsed.welcome_whatsapp_url !== undefined) {
    updatePayload.welcome_whatsapp_url = parsed.welcome_whatsapp_url;
  }

  const { data, error } = await supabase
    .from('app_settings')
    .update(updatePayload)
    .eq('id', 1)
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return {
    ...(data as AppSettings),
    welcome_whatsapp_url: (data as Partial<AppSettings>).welcome_whatsapp_url ?? null,
  };
}

export async function listAuditLogs(limit = 50): Promise<AuditLog[]> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    return [];
  }

  if (isDemoMode()) {
    return getDemoStore().auditLogs.slice(0, limit);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []) as AuditLog[];
}

// ============================================================================
// CAMPUS GATHERING VISIT ASSIGNMENTS (PRIVATE TO ACTIVE TEAM MEMBERS)
// ============================================================================

function hydrateDemoVisitAssignment(
  assignment: EventVisitAssignment,
): EventVisitAssignmentWithEvent {
  const store = getDemoStore();
  const ev = store.events.find((e) => e.id === assignment.event_id);
  const profile = assignment.assignee_profile_id
    ? store.profiles.find((p) => p.id === assignment.assignee_profile_id)
    : undefined;

  return {
    ...assignment,
    assignee_profile: profile
      ? {
          id: profile.id,
          full_name: profile.full_name,
          email: profile.email,
          role: profile.role,
        }
      : null,
    event: ev ? attachCampus(ev, store.campuses) : null,
  };
}

function sortVisitAssignments(
  items: EventVisitAssignmentWithEvent[],
): EventVisitAssignmentWithEvent[] {
  return [...items].sort((a, b) => {
    const aDate = a.event?.event_date ?? '9999-12-31';
    const bDate = b.event?.event_date ?? '9999-12-31';
    const dateCmp = aDate.localeCompare(bDate);
    if (dateCmp !== 0) return dateCmp;
    const aTime = a.event?.start_time ?? '23:59';
    const bTime = b.event?.start_time ?? '23:59';
    const timeCmp = aTime.localeCompare(bTime);
    if (timeCmp !== 0) return timeCmp;
    return a.created_at.localeCompare(b.created_at);
  });
}

export async function listVisitAssignments(
  eventIds?: string[],
): Promise<EventVisitAssignmentWithEvent[]> {
  const session = await getCurrentSession();
  if (!session || !isActiveTeamRole(session.profile.role, session.profile.is_active)) {
    return [];
  }

  if (eventIds && eventIds.length === 0) {
    return [];
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    const filtered = eventIds
      ? store.visitAssignments.filter((v) => eventIds.includes(v.event_id))
      : store.visitAssignments;
    return sortVisitAssignments(filtered.map(hydrateDemoVisitAssignment));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  let query = supabase
    .from('event_visit_assignments')
    .select(VISIT_ASSIGNMENT_SELECT)
    .order('created_at', { ascending: true });

  if (eventIds && eventIds.length > 0) {
    const validIds = eventIds.filter((id) => UUID_REGEX.test(id));
    if (validIds.length === 0) return [];
    query = query.in('event_id', validIds);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return sortVisitAssignments((data ?? []) as EventVisitAssignmentWithEvent[]);
}

export async function listMyVisitAssignments(
  profileId: string,
): Promise<EventVisitAssignmentWithEvent[]> {
  const session = await getCurrentSession();
  if (!session || !isActiveTeamRole(session.profile.role, session.profile.is_active)) {
    return [];
  }
  if (session.id !== profileId && !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    return [];
  }

  if (isDemoMode()) {
    const store = getDemoStore();
    const mine = store.visitAssignments.filter(
      (v) => v.assignee_profile_id === profileId,
    );
    return sortVisitAssignments(mine.map(hydrateDemoVisitAssignment));
  }

  if (!UUID_REGEX.test(profileId)) return [];

  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('event_visit_assignments')
    .select(VISIT_ASSIGNMENT_SELECT)
    .eq('assignee_profile_id', profileId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return sortVisitAssignments((data ?? []) as EventVisitAssignmentWithEvent[]);
}

export async function getVisitAssignmentById(
  id: string,
): Promise<EventVisitAssignmentWithEvent | null> {
  const session = await getCurrentSession();
  if (!session || !isActiveTeamRole(session.profile.role, session.profile.is_active)) {
    return null;
  }

  if (!UUID_REGEX.test(id)) return null;

  if (isDemoMode()) {
    const store = getDemoStore();
    const found = store.visitAssignments.find((v) => v.id === id);
    return found ? hydrateDemoVisitAssignment(found) : null;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('event_visit_assignments')
    .select(VISIT_ASSIGNMENT_SELECT)
    .eq('id', id)
    .maybeSingle();

  if (error || !data) return null;
  return data as EventVisitAssignmentWithEvent;
}

export async function createVisitAssignment(
  input: VisitAssignmentCreateInput,
): Promise<EventVisitAssignmentWithEvent> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    throw new Error('Forbidden: Admin access required');
  }

  const parsed = visitAssignmentCreateSchema.parse(input);
  const nowIso = new Date().toISOString();

  if (isDemoMode()) {
    const store = getDemoStore();
    const eventExists = store.events.some((e) => e.id === parsed.event_id);
    if (!eventExists) {
      throw new Error('Event not found');
    }
    if (
      parsed.assignee_profile_id &&
      store.visitAssignments.some(
        (v) =>
          v.event_id === parsed.event_id &&
          v.assignee_profile_id === parsed.assignee_profile_id,
      )
    ) {
      throw new Error('This team member is already assigned to visit this event.');
    }

    const created: EventVisitAssignment = {
      id: crypto.randomUUID(),
      event_id: parsed.event_id,
      assignee_profile_id: parsed.assignee_profile_id ?? null,
      assignee_name: parsed.assignee_name,
      assignee_phone: parsed.assignee_phone ?? null,
      status: 'assigned',
      notes: parsed.notes ?? null,
      assigned_by: session.id,
      reminder_sent_at: null,
      responded_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    };
    store.visitAssignments.push(created);
    recordDemoAudit(session, 'visit.assigned', 'event_visit_assignment', created.id, {
      event_id: created.event_id,
      assignee_name: created.assignee_name,
    });
    return hydrateDemoVisitAssignment(created);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { data, error } = await supabase
    .from('event_visit_assignments')
    .insert({
      event_id: parsed.event_id,
      assignee_profile_id: parsed.assignee_profile_id ?? null,
      assignee_name: parsed.assignee_name,
      assignee_phone: parsed.assignee_phone ?? null,
      notes: parsed.notes ?? null,
      assigned_by: session.id,
    })
    .select(VISIT_ASSIGNMENT_SELECT)
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('This team member is already assigned to visit this event.');
    }
    throw new Error(error.message);
  }

  return data as EventVisitAssignmentWithEvent;
}

export async function respondToVisitAssignment(
  id: string,
  status: 'confirmed' | 'declined' | 'completed',
  notes?: string | null,
): Promise<EventVisitAssignmentWithEvent> {
  const session = await getCurrentSession();
  if (!session || !isActiveTeamRole(session.profile.role, session.profile.is_active)) {
    throw new Error('Forbidden: Active team member access required');
  }

  const parsed = visitAssignmentRespondSchema.parse({ id, status, notes });
  const nowIso = new Date().toISOString();

  if (isDemoMode()) {
    const store = getDemoStore();
    const idx = store.visitAssignments.findIndex((v) => v.id === parsed.id);
    if (idx === -1) throw new Error('Visit assignment not found');
    const existing = store.visitAssignments[idx];

    if (
      !hasAdminAccess(session.profile.role, session.profile.is_active) &&
      existing.assignee_profile_id !== session.id
    ) {
      throw new Error('Forbidden: You can only respond to your own visit assignments');
    }

    const updated: EventVisitAssignment = {
      ...existing,
      status: parsed.status,
      ...(notes !== undefined ? { notes: parsed.notes ?? null } : {}),
      responded_at: nowIso,
      updated_at: nowIso,
    };
    store.visitAssignments[idx] = updated;
    recordDemoAudit(session, 'visit.updated', 'event_visit_assignment', updated.id, {
      status: updated.status,
    });
    return hydrateDemoVisitAssignment(updated);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const updatePayload: Record<string, unknown> = {
    status: parsed.status,
    responded_at: nowIso,
    updated_at: nowIso,
  };
  if (notes !== undefined) {
    updatePayload.notes = parsed.notes ?? null;
  }

  const { data, error } = await supabase
    .from('event_visit_assignments')
    .update(updatePayload)
    .eq('id', parsed.id)
    .select(VISIT_ASSIGNMENT_SELECT)
    .single();

  if (error) throw new Error(error.message);
  return data as EventVisitAssignmentWithEvent;
}

export async function markVisitReminderSent(
  id: string,
): Promise<EventVisitAssignmentWithEvent> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    throw new Error('Forbidden: Admin access required');
  }

  const parsed = visitAssignmentIdSchema.parse({ id });
  const nowIso = new Date().toISOString();

  if (isDemoMode()) {
    const store = getDemoStore();
    const idx = store.visitAssignments.findIndex((v) => v.id === parsed.id);
    if (idx === -1) throw new Error('Visit assignment not found');
    const updated: EventVisitAssignment = {
      ...store.visitAssignments[idx],
      reminder_sent_at: nowIso,
      updated_at: nowIso,
    };
    store.visitAssignments[idx] = updated;
    recordDemoAudit(session, 'visit.reminded', 'event_visit_assignment', updated.id, {
      assignee_name: updated.assignee_name,
    });
    return hydrateDemoVisitAssignment(updated);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { data, error } = await supabase
    .from('event_visit_assignments')
    .update({
      reminder_sent_at: nowIso,
      updated_at: nowIso,
    })
    .eq('id', parsed.id)
    .select(VISIT_ASSIGNMENT_SELECT)
    .single();

  if (error) throw new Error(error.message);
  return data as EventVisitAssignmentWithEvent;
}

export async function deleteVisitAssignment(id: string): Promise<void> {
  const session = await getCurrentSession();
  if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
    throw new Error('Forbidden: Admin access required');
  }

  const parsed = visitAssignmentIdSchema.parse({ id });

  if (isDemoMode()) {
    const store = getDemoStore();
    store.visitAssignments = store.visitAssignments.filter((v) => v.id !== parsed.id);
    recordDemoAudit(session, 'visit.unassigned', 'event_visit_assignment', parsed.id);
    return;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { error } = await supabase
    .from('event_visit_assignments')
    .delete()
    .eq('id', parsed.id);

  if (error) throw new Error(error.message);
}
