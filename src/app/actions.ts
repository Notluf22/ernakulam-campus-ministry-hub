'use server';

import { revalidatePath } from 'next/cache';
import {
  approveEvent,
  approveRecurrenceSeries,
  cancelEvent,
  createEvents,
  createInvite,
  createVisitAssignment,
  deleteEvent,
  deleteVisitAssignment,
  getCurrentSession,
  getEventById,
  getVisitAssignmentById,
  isDemoMode,
  markVisitReminderSent,
  rejectEvent,
  respondToVisitAssignment,
  revokeInvite,
  updateAppSettings,
  updateEvent,
  updateOwnProfile,
  updateProfileAsAdmin,
  upsertCampus,
} from '@/lib/data';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  canManageEventsRole,
  hasAdminAccess,
  isActiveTeamRole,
  type AppSettings,
  type Campus,
  type EventStatus,
  type EventVisitAssignmentWithEvent,
  type EventVisibility,
  type EventWithCampus,
  type PosterBucket,
  type Profile,
  type ProfileWithCampuses,
  type UserInvite,
  type UserRole,
} from '@/lib/types';
import {
  appSettingsUpdateSchema,
  campusUpsertSchema,
  eventCreateSchema,
  eventRejectSchema,
  eventUpdateSchema,
  inviteCreateSchema,
  MAX_POSTER_UPLOAD_BYTES,
  profileAdminUpdateSchema,
  profileSelfUpdateSchema,
  validatePosterFileMeta,
  visitAssignmentCreateSchema,
  visitAssignmentIdSchema,
  visitAssignmentRespondSchema,
  type AppSettingsUpdateInput,
  type CampusUpsertInput,
  type VisitAssignmentCreateInput,
  type VisitAssignmentRespondInput,
} from '@/lib/validation';

export interface ActionResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string[]>;
}

const DEMO_POSTER_DATA_URL =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 320'%3E%3Crect fill='%23d97706' width='600' height='320'/%3E%3Ctext x='50%25' y='52%25' fill='white' font-size='26' font-family='sans-serif' text-anchor='middle'%3EEvent Poster (Demo)%3C/text%3E%3C/svg%3E";

function revalidateAllEventViews(eventId?: string) {
  revalidatePath('/', 'layout');
  revalidatePath('/');
  revalidatePath('/campuses');
  revalidatePath('/core-team');
  revalidatePath('/coordinator');
  revalidatePath('/admin');
  if (eventId) {
    revalidatePath(`/events/${eventId}`);
    revalidatePath(`/coordinator/edit/${eventId}`);
  }
}

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value : '';
}

function getOptionalStringField(formData: FormData, key: string): string | null {
  const raw = getStringField(formData, key).trim();
  return raw === '' ? null : raw;
}

async function uploadPosterFile(
  file: File,
  visibility: EventVisibility,
  campusId: string,
): Promise<{ poster_path: string; poster_bucket: PosterBucket }> {
  const meta = validatePosterFileMeta({ type: file.type, size: file.size });
  if (!meta.ok) {
    throw new Error(
      meta.errorKey === 'invalidImageType'
        ? 'Only JPG, PNG, or WebP images are supported.'
        : 'Image is too large. Please pick a file under 5 MB.',
    );
  }
  if (file.size > MAX_POSTER_UPLOAD_BYTES) {
    throw new Error('Compressed poster exceeds 256 KB limit. Please choose a smaller image.');
  }

  const bucket: PosterBucket =
    visibility === 'core_team' ? 'event-posters-private' : 'event-posters-public';

  if (isDemoMode()) {
    return {
      poster_path: DEMO_POSTER_DATA_URL,
      poster_bucket: bucket,
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    throw new Error('Storage client unavailable');
  }

  const ext =
    file.type === 'image/webp' ? 'webp' : file.type === 'image/png' ? 'png' : 'jpg';
  const safeCampus = campusId.replace(/[^a-zA-Z0-9_-]/g, '');
  const storagePath = `${safeCampus || 'campus'}/${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error } = await supabase.storage.from(bucket).upload(storagePath, buffer, {
    contentType: file.type,
    cacheControl: visibility === 'public' ? '31536000' : '3600',
    upsert: false,
  });

  if (error) {
    throw new Error(`Poster upload failed: ${error.message}`);
  }

  return {
    poster_path: storagePath,
    poster_bucket: bucket,
  };
}

/**
 * Copies an existing Supabase Storage poster into the target visibility bucket
 * whenever an event is duplicated or switched between public and core_team.
 */
async function copyPosterToBucket(
  sourceBucket: PosterBucket,
  sourcePath: string,
  targetBucket: PosterBucket,
  campusId: string,
): Promise<{ poster_path: string; poster_bucket: PosterBucket }> {
  if (isDemoMode() || sourceBucket === targetBucket || /^https?:|^data:/.test(sourcePath)) {
    return { poster_path: sourcePath, poster_bucket: targetBucket };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    throw new Error('Storage client unavailable');
  }

  const { data: blob, error: downloadError } = await supabase.storage
    .from(sourceBucket)
    .download(sourcePath);

  if (downloadError || !blob) {
    throw new Error(
      `Failed to move event poster across buckets: ${downloadError?.message ?? 'missing object'}`,
    );
  }

  const contentType = blob.type || 'image/webp';
  const ext =
    contentType === 'image/png' ? 'png' : contentType === 'image/jpeg' ? 'jpg' : 'webp';
  const safeCampus = campusId.replace(/[^a-zA-Z0-9_-]/g, '');
  const targetPath = `${safeCampus || 'campus'}/${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await blob.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from(targetBucket)
    .upload(targetPath, buffer, {
      contentType,
      cacheControl: targetBucket === 'event-posters-public' ? '31536000' : '3600',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Failed to store migrated poster: ${uploadError.message}`);
  }

  return { poster_path: targetPath, poster_bucket: targetBucket };
}

// ============================================================================
// EVENT ACTIONS (COORDINATOR + ADMIN)
// ============================================================================

export async function createEventAction(
  formData: FormData,
): Promise<ActionResult<{ events: EventWithCampus[]; status: EventStatus; count: number }>> {
  try {
    const session = await getCurrentSession();
    if (
      !session ||
      !session.profile.is_active ||
      !canManageEventsRole(session.profile.role, session.profile.is_active)
    ) {
      return { ok: false, error: 'You do not have permission to create events.' };
    }

    const eventType = getStringField(formData, 'event_type') || 'gathering';
    const campusId = getStringField(formData, 'campus_id');
    const requestedVisibility = getStringField(formData, 'visibility') || 'public';
    const effectiveVisibility: EventVisibility =
      eventType === 'core_team_meeting'
        ? 'core_team'
        : requestedVisibility === 'core_team'
          ? 'core_team'
          : 'public';

    if (
      session.profile.role === 'coordinator' &&
      !session.managedCampusIds.includes(campusId)
    ) {
      return {
        ok: false,
        error: 'You can only create events for your assigned campus.',
      };
    }

    const recurrenceRule = getStringField(formData, 'recurrence_rule') || 'none';
    const rawCount = Number(getStringField(formData, 'recurrence_count') || '1');
    let clampedCount = 1;
    if (recurrenceRule === 'weekly') {
      clampedCount = Math.max(2, Math.min(8, Number.isFinite(rawCount) ? rawCount : 4));
    } else if (recurrenceRule === 'monthly') {
      clampedCount = Math.max(2, Math.min(6, Number.isFinite(rawCount) ? rawCount : 3));
    }

    let posterPath: string | null = getOptionalStringField(formData, 'existing_poster_path');
    let posterBucket: PosterBucket | null =
      (getOptionalStringField(formData, 'existing_poster_bucket') as PosterBucket | null) ??
      null;

    const posterEntry = formData.get('poster');
    const targetBucket: PosterBucket =
      effectiveVisibility === 'core_team'
        ? 'event-posters-private'
        : 'event-posters-public';

    if (posterEntry instanceof File && posterEntry.size > 0) {
      const uploaded = await uploadPosterFile(posterEntry, effectiveVisibility, campusId);
      posterPath = uploaded.poster_path;
      posterBucket = uploaded.poster_bucket;
    } else if (posterPath) {
      const sourceBucket: PosterBucket = posterBucket ?? 'event-posters-public';
      if (sourceBucket !== targetBucket) {
        const copied = await copyPosterToBucket(
          sourceBucket,
          posterPath,
          targetBucket,
          campusId,
        );
        posterPath = copied.poster_path;
        posterBucket = copied.poster_bucket;
      } else {
        posterBucket = sourceBucket;
      }
    }

    const rawPayload = {
      title_en: getOptionalStringField(formData, 'title_en'),
      title_ml: getOptionalStringField(formData, 'title_ml'),
      description_en: getOptionalStringField(formData, 'description_en'),
      description_ml: getOptionalStringField(formData, 'description_ml'),
      event_type: eventType,
      visibility: effectiveVisibility,
      campus_id: campusId,
      event_date: getStringField(formData, 'event_date'),
      start_time: getStringField(formData, 'start_time'),
      end_time: getOptionalStringField(formData, 'end_time'),
      venue: getStringField(formData, 'venue'),
      maps_url: getOptionalStringField(formData, 'maps_url'),
      contact_name: getOptionalStringField(formData, 'contact_name'),
      contact_phone: getOptionalStringField(formData, 'contact_phone'),
      poster_path: posterPath,
      poster_bucket: posterBucket,
      recurrence_rule: recurrenceRule,
      recurrence_count: clampedCount,
    };

    const parsed = eventCreateSchema.safeParse(rawPayload);
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      return {
        ok: false,
        error: flat.formErrors[0] || 'Please check the highlighted fields and try again.',
        fieldErrors: flat.fieldErrors as Record<string, string[]>,
      };
    }

    const created = await createEvents(parsed.data);
    revalidateAllEventViews(created[0]?.id);

    return {
      ok: true,
      data: {
        events: created,
        status: created[0]?.status ?? 'pending',
        count: created.length,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to create event.',
    };
  }
}

export async function updateEventAction(
  eventId: string,
  formData: FormData,
): Promise<ActionResult<EventWithCampus>> {
  try {
    const session = await getCurrentSession();
    if (
      !session ||
      !session.profile.is_active ||
      !canManageEventsRole(session.profile.role, session.profile.is_active)
    ) {
      return { ok: false, error: 'You do not have permission to edit events.' };
    }

    const existing = await getEventById(eventId);
    if (!existing) {
      return { ok: false, error: 'Event not found.' };
    }

    if (
      session.profile.role === 'coordinator' &&
      !session.managedCampusIds.includes(existing.campus_id)
    ) {
      return { ok: false, error: 'You can only edit events for your assigned campus.' };
    }

    const eventType = getStringField(formData, 'event_type') || existing.event_type;
    const campusId = getStringField(formData, 'campus_id') || existing.campus_id;

    if (
      session.profile.role === 'coordinator' &&
      !session.managedCampusIds.includes(campusId)
    ) {
      return { ok: false, error: 'You can only assign events to your managed campus.' };
    }

    const requestedVisibility =
      getStringField(formData, 'visibility') || existing.visibility;
    const effectiveVisibility: EventVisibility =
      eventType === 'core_team_meeting'
        ? 'core_team'
        : requestedVisibility === 'core_team'
          ? 'core_team'
          : 'public';

    const removePoster = getStringField(formData, 'remove_poster') === 'true';
    let posterPath: string | null | undefined = undefined;
    let posterBucket: PosterBucket | null | undefined = undefined;

    const posterEntry = formData.get('poster');
    const targetBucket: PosterBucket =
      effectiveVisibility === 'core_team'
        ? 'event-posters-private'
        : 'event-posters-public';

    if (posterEntry instanceof File && posterEntry.size > 0) {
      const uploaded = await uploadPosterFile(posterEntry, effectiveVisibility, campusId);
      posterPath = uploaded.poster_path;
      posterBucket = uploaded.poster_bucket;
    } else if (removePoster) {
      posterPath = null;
      posterBucket = null;
    } else if (
      existing.poster_path &&
      existing.poster_bucket &&
      existing.poster_bucket !== targetBucket
    ) {
      const copied = await copyPosterToBucket(
        existing.poster_bucket,
        existing.poster_path,
        targetBucket,
        campusId,
      );
      posterPath = copied.poster_path;
      posterBucket = copied.poster_bucket;
    }

    const rawPayload = {
      title_en: getOptionalStringField(formData, 'title_en'),
      title_ml: getOptionalStringField(formData, 'title_ml'),
      description_en: getOptionalStringField(formData, 'description_en'),
      description_ml: getOptionalStringField(formData, 'description_ml'),
      event_type: eventType,
      visibility: effectiveVisibility,
      campus_id: campusId,
      event_date: getStringField(formData, 'event_date'),
      start_time: getStringField(formData, 'start_time'),
      end_time: getOptionalStringField(formData, 'end_time'),
      venue: getStringField(formData, 'venue'),
      maps_url: getOptionalStringField(formData, 'maps_url'),
      contact_name: getOptionalStringField(formData, 'contact_name'),
      contact_phone: getOptionalStringField(formData, 'contact_phone'),
      ...(posterPath !== undefined ? { poster_path: posterPath } : {}),
      ...(posterBucket !== undefined ? { poster_bucket: posterBucket } : {}),
    };

    const parsed = eventUpdateSchema.safeParse(rawPayload);
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      return {
        ok: false,
        error: flat.formErrors[0] || 'Please check the highlighted fields and try again.',
        fieldErrors: flat.fieldErrors as Record<string, string[]>,
      };
    }

    if (
      parsed.data.end_time &&
      parsed.data.start_time &&
      parsed.data.end_time.slice(0, 5) <= parsed.data.start_time.slice(0, 5)
    ) {
      return {
        ok: false,
        error: 'End time must be after start time.',
        fieldErrors: { end_time: ['End time must be after start time'] },
      };
    }

    const updated = await updateEvent(eventId, parsed.data);
    revalidateAllEventViews(eventId);

    return { ok: true, data: updated };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to update event.',
    };
  }
}

export async function cancelEventAction(
  eventId: string,
): Promise<ActionResult<EventWithCampus>> {
  try {
    const session = await getCurrentSession();
    if (
      !session ||
      !session.profile.is_active ||
      !canManageEventsRole(session.profile.role, session.profile.is_active)
    ) {
      return { ok: false, error: 'You do not have permission to cancel events.' };
    }

    const existing = await getEventById(eventId);
    if (!existing) {
      return { ok: false, error: 'Event not found.' };
    }

    if (
      session.profile.role === 'coordinator' &&
      !session.managedCampusIds.includes(existing.campus_id)
    ) {
      return { ok: false, error: 'You can only cancel events for your assigned campus.' };
    }

    const updated = await cancelEvent(eventId);
    revalidateAllEventViews(eventId);
    return { ok: true, data: updated };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to cancel event.',
    };
  }
}

// ============================================================================
// ADMIN EVENT MODERATION ACTIONS
// ============================================================================

export async function approveEventAction(
  eventId: string,
): Promise<ActionResult<EventWithCampus>> {
  try {
    const session = await getCurrentSession();
    if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
      return { ok: false, error: 'Admin access required.' };
    }
    if (!eventId.trim()) {
      return { ok: false, error: 'Invalid event ID.' };
    }

    const approved = await approveEvent(eventId);
    revalidateAllEventViews(eventId);
    return { ok: true, data: approved };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to approve event.',
    };
  }
}

export async function approveSeriesAction(
  recurrenceGroupId: string,
): Promise<ActionResult<{ approvedCount: number }>> {
  try {
    const session = await getCurrentSession();
    if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
      return { ok: false, error: 'Admin access required.' };
    }
    if (!recurrenceGroupId.trim()) {
      return { ok: false, error: 'Invalid recurrence series ID.' };
    }

    const approvedCount = await approveRecurrenceSeries(recurrenceGroupId);
    revalidateAllEventViews();
    return { ok: true, data: { approvedCount } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to approve series.',
    };
  }
}

export async function rejectEventAction(
  eventId: string,
  reason: string,
): Promise<ActionResult<EventWithCampus>> {
  try {
    const session = await getCurrentSession();
    if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
      return { ok: false, error: 'Admin access required.' };
    }

    const parsed = eventRejectSchema.safeParse({ reason });
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      return {
        ok: false,
        error: flat.fieldErrors.reason?.[0] || 'Please provide a brief rejection reason.',
        fieldErrors: flat.fieldErrors as Record<string, string[]>,
      };
    }

    const rejected = await rejectEvent(eventId, parsed.data.reason);
    revalidateAllEventViews(eventId);
    return { ok: true, data: rejected };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to reject event.',
    };
  }
}

export async function deleteEventAction(eventId: string): Promise<ActionResult> {
  try {
    const session = await getCurrentSession();
    if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
      return { ok: false, error: 'Admin access required.' };
    }
    if (!eventId.trim()) {
      return { ok: false, error: 'Invalid event ID.' };
    }

    await deleteEvent(eventId);
    revalidateAllEventViews(eventId);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to delete event.',
    };
  }
}

// ============================================================================
// ADMIN INVITES, USERS, CAMPUSES & SETTINGS ACTIONS
// ============================================================================

export async function createInviteAction(input: {
  email: string;
  role: 'core_team' | 'coordinator' | 'admin';
  campus_id?: string | null;
}): Promise<ActionResult<UserInvite>> {
  try {
    const session = await getCurrentSession();
    if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
      return { ok: false, error: 'Admin access required.' };
    }

    const parsed = inviteCreateSchema.safeParse(input);
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      return {
        ok: false,
        error:
          flat.fieldErrors.email?.[0] ||
          flat.fieldErrors.role?.[0] ||
          'Please check the invite details.',
        fieldErrors: flat.fieldErrors as Record<string, string[]>,
      };
    }

    const created = await createInvite(parsed.data);
    revalidatePath('/admin');
    return { ok: true, data: created };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to create invite.',
    };
  }
}

export async function revokeInviteAction(inviteId: string): Promise<ActionResult> {
  try {
    const session = await getCurrentSession();
    if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
      return { ok: false, error: 'Admin access required.' };
    }
    if (!inviteId.trim()) {
      return { ok: false, error: 'Invalid invite ID.' };
    }

    await revokeInvite(inviteId);
    revalidatePath('/admin');
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to revoke invite.',
    };
  }
}

export async function updateProfileAsAdminAction(
  userId: string,
  input: {
    role: UserRole;
    campus_id?: string | null;
    is_active: boolean;
    managed_campus_ids?: string[];
  },
): Promise<ActionResult<ProfileWithCampuses>> {
  try {
    const session = await getCurrentSession();
    if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
      return { ok: false, error: 'Admin access required.' };
    }

    const parsed = profileAdminUpdateSchema.safeParse(input);
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      return {
        ok: false,
        error: 'Please check the user profile fields.',
        fieldErrors: flat.fieldErrors as Record<string, string[]>,
      };
    }

    // Prevent admin from locking themselves out
    if (
      userId === session.id &&
      !hasAdminAccess(parsed.data.role, parsed.data.is_active)
    ) {
      return {
        ok: false,
        error: 'You cannot demote or deactivate your own admin account.',
      };
    }

    const updated = await updateProfileAsAdmin(userId, parsed.data);
    revalidatePath('/', 'layout');
    revalidatePath('/admin');
    revalidatePath('/me');
    revalidatePath('/coordinator');
    revalidatePath('/core-team');
    return { ok: true, data: updated };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to update user profile.',
    };
  }
}

export async function upsertCampusAction(
  input: CampusUpsertInput & { id?: string },
): Promise<ActionResult<Campus>> {
  try {
    const session = await getCurrentSession();
    if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
      return { ok: false, error: 'Admin access required.' };
    }

    const parsed = campusUpsertSchema.safeParse({
      code: input.code,
      name_en: input.name_en,
      name_ml: input.name_ml,
      short_name: input.short_name,
      area: input.area,
      maps_url: input.maps_url,
      category: input.category,
      contact_person: input.contact_person,
      gathering_day: input.gathering_day,
      gathering_time: input.gathering_time,
      welcome_note: input.welcome_note,
      whatsapp_group_url: input.whatsapp_group_url,
      core_meeting_day: input.core_meeting_day,
      core_meeting_time: input.core_meeting_time,
      contact_phone: input.contact_phone,
      cct_responsible: input.cct_responsible,
      is_active: input.is_active,
    });
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      const firstFieldError = Object.values(flat.fieldErrors).flat()[0];
      return {
        ok: false,
        error: firstFieldError || 'Please check the campus details and try again.',
        fieldErrors: flat.fieldErrors as Record<string, string[]>,
      };
    }

    const campus = await upsertCampus({
      ...parsed.data,
      id: input.id?.trim() ? input.id.trim() : undefined,
    });
    revalidatePath('/', 'layout');
    revalidatePath('/');
    revalidatePath('/campuses');
    revalidatePath(`/campuses/${campus.code}`);
    revalidatePath(`/campuses/${campus.code.toLowerCase()}`);
    revalidatePath('/admin');
    revalidatePath('/coordinator');
    revalidatePath('/core-team');
    return { ok: true, data: campus };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save campus.',
    };
  }
}

export async function updateAppSettingsAction(
  input: AppSettingsUpdateInput,
): Promise<ActionResult<AppSettings>> {
  try {
    const session = await getCurrentSession();
    if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
      return { ok: false, error: 'Admin access required.' };
    }

    const parsed = appSettingsUpdateSchema.safeParse(input);
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      const firstFieldError = Object.values(flat.fieldErrors).flat()[0];
      return {
        ok: false,
        error: firstFieldError || 'Invalid settings payload.',
        fieldErrors: flat.fieldErrors as Record<string, string[]>,
      };
    }

    const updated = await updateAppSettings(parsed.data);
    revalidatePath('/');
    revalidatePath('/campuses');
    revalidatePath('/campuses/[code]', 'page');
    revalidatePath('/admin');
    revalidatePath('/coordinator');
    revalidatePath('/coordinator/new');
    revalidatePath('/core-team');
    return { ok: true, data: updated };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to update settings.',
    };
  }
}

// ============================================================================
// CAMPUS GATHERING VISIT ASSIGNMENTS ACTIONS
// ============================================================================

function revalidateVisitViews() {
  revalidatePath('/admin');
  revalidatePath('/core-team');
  revalidatePath('/me');
}

export async function createVisitAssignmentAction(
  input: VisitAssignmentCreateInput,
): Promise<ActionResult<EventVisitAssignmentWithEvent>> {
  try {
    const session = await getCurrentSession();
    if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
      return { ok: false, error: 'Admin access required.' };
    }

    const parsed = visitAssignmentCreateSchema.safeParse(input);
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      return {
        ok: false,
        error:
          flat.fieldErrors.assignee_name?.[0] ||
          flat.fieldErrors.assignee_phone?.[0] ||
          flat.fieldErrors.event_id?.[0] ||
          'Please check the assignment details and try again.',
        fieldErrors: flat.fieldErrors as Record<string, string[]>,
      };
    }

    const created = await createVisitAssignment(parsed.data);
    revalidateVisitViews();
    return { ok: true, data: created };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to assign visitor.',
    };
  }
}

export async function respondToVisitAssignmentAction(
  input: VisitAssignmentRespondInput,
): Promise<ActionResult<EventVisitAssignmentWithEvent>> {
  try {
    const session = await getCurrentSession();
    if (!session || !isActiveTeamRole(session.profile.role, session.profile.is_active)) {
      return { ok: false, error: 'Active team member access required.' };
    }

    const parsed = visitAssignmentRespondSchema.safeParse(input);
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      return {
        ok: false,
        error: flat.formErrors[0] || 'Invalid response details.',
        fieldErrors: flat.fieldErrors as Record<string, string[]>,
      };
    }

    const existing = await getVisitAssignmentById(parsed.data.id);
    if (!existing) {
      return { ok: false, error: 'Visit assignment not found.' };
    }
    if (
      !hasAdminAccess(session.profile.role, session.profile.is_active) &&
      existing.assignee_profile_id !== session.id
    ) {
      return {
        ok: false,
        error: 'You can only respond to your own visit assignments.',
      };
    }

    const updated = await respondToVisitAssignment(
      parsed.data.id,
      parsed.data.status,
      parsed.data.notes,
    );
    revalidateVisitViews();
    return { ok: true, data: updated };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save visit response.',
    };
  }
}

export async function markVisitReminderSentAction(
  id: string,
): Promise<ActionResult<EventVisitAssignmentWithEvent>> {
  try {
    const session = await getCurrentSession();
    if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
      return { ok: false, error: 'Admin access required.' };
    }

    const parsed = visitAssignmentIdSchema.safeParse({ id });
    if (!parsed.success) {
      return { ok: false, error: 'Invalid visit assignment ID.' };
    }

    const updated = await markVisitReminderSent(parsed.data.id);
    revalidateVisitViews();
    return { ok: true, data: updated };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to log reminder.',
    };
  }
}

export async function deleteVisitAssignmentAction(id: string): Promise<ActionResult> {
  try {
    const session = await getCurrentSession();
    if (!session || !hasAdminAccess(session.profile.role, session.profile.is_active)) {
      return { ok: false, error: 'Admin access required.' };
    }

    const parsed = visitAssignmentIdSchema.safeParse({ id });
    if (!parsed.success) {
      return { ok: false, error: 'Invalid visit assignment ID.' };
    }

    await deleteVisitAssignment(parsed.data.id);
    revalidateVisitViews();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to remove visit assignment.',
    };
  }
}

// ============================================================================
// OWN PROFILE
// ============================================================================

/** Stores an already-compressed photo in the person's own folder; data URL in demo mode. */
async function storeProfilePhoto(file: File, userId: string): Promise<string> {
  const meta = validatePosterFileMeta({ type: file.type, size: file.size });
  if (!meta.ok) {
    throw new Error(
      meta.errorKey === 'invalidImageType'
        ? 'Only JPG, PNG, or WebP images are supported.'
        : 'Image is too large. Please pick a file under 5 MB.',
    );
  }
  if (file.size > MAX_POSTER_UPLOAD_BYTES) {
    throw new Error('That photo is still over 256 KB after compressing. Try a smaller one.');
  }
  const buffer = Buffer.from(await file.arrayBuffer());

  if (isDemoMode()) {
    return `data:${file.type};base64,${buffer.toString('base64')}`;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) throw new Error('Storage client unavailable');
  const ext = file.type === 'image/webp' ? 'webp' : file.type === 'image/png' ? 'png' : 'jpg';
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('profile-photos').upload(path, buffer, {
    contentType: file.type,
    cacheControl: '3600',
    upsert: false,
  });
  if (error) throw new Error(`Photo upload failed: ${error.message}`);
  return path;
}

export async function updateOwnProfileAction(formData: FormData): Promise<ActionResult<Profile>> {
  try {
    const session = await getCurrentSession();
    if (!session || !session.profile.is_active) {
      return { ok: false, error: 'Sign in to edit your profile.' };
    }

    const parsed = profileSelfUpdateSchema.safeParse({
      full_name: getStringField(formData, 'full_name'),
      phone: getStringField(formData, 'phone'),
      phone_is_whatsapp: formData.get('phone_is_whatsapp') === 'on',
      bio: getStringField(formData, 'bio'),
      remove_photo: formData.get('remove_photo') === 'on',
    });
    if (!parsed.success) {
      const flat = parsed.error.flatten();
      return {
        ok: false,
        error: 'Please check the highlighted fields.',
        fieldErrors: flat.fieldErrors as Record<string, string[]>,
      };
    }

    const photo = formData.get('photo');
    const photoPath =
      photo instanceof File && photo.size > 0 ? await storeProfilePhoto(photo, session.id) : undefined;

    const updated = await updateOwnProfile(parsed.data, photoPath);
    revalidatePath('/me');
    revalidatePath('/me/profile');
    return { ok: true, data: updated };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not save your profile.',
    };
  }
}
