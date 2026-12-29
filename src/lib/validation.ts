import { z } from 'zod';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;

const optionalUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => val === '' || /^https?:\/\/.+/i.test(val),
    'Please enter a valid http(s) URL',
  )
  .transform((val) => (val === '' ? null : val))
  .nullable()
  .optional();

const optionalText = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional();

export const eventTypeSchema = z.enum(['gathering', 'celebration', 'core_team_meeting']);
export const eventVisibilitySchema = z.enum(['public', 'core_team']);
export const eventStatusSchema = z.enum(['pending', 'approved', 'rejected', 'cancelled']);
export const recurrenceRuleSchema = z.enum(['none', 'weekly', 'monthly']);
export const posterBucketSchema = z.enum(['event-posters-public', 'event-posters-private']);

export const eventCreateSchema = z
  .object({
    title_en: optionalText(140),
    title_ml: optionalText(160),
    description_en: optionalText(2000),
    description_ml: optionalText(2400),
    event_type: eventTypeSchema,
    visibility: eventVisibilitySchema.optional(),
    campus_id: z.string().trim().min(1, 'Campus is required'),
    event_date: z.string().regex(DATE_REGEX, 'Use YYYY-MM-DD format'),
    start_time: z.string().regex(TIME_REGEX, 'Use HH:MM (24-hour) format'),
    end_time: z
      .string()
      .trim()
      .refine((v) => v === '' || TIME_REGEX.test(v), 'Use HH:MM (24-hour) format')
      .transform((v) => (v === '' ? null : v))
      .nullable()
      .optional(),
    venue: z.string().trim().min(2, 'Venue is required').max(200),
    maps_url: optionalUrlSchema,
    contact_name: optionalText(100),
    contact_phone: z
      .string()
      .trim()
      .max(25)
      .refine(
        (val) => val === '' || /^[+\d\s()-]{7,25}$/.test(val),
        'Enter a valid phone number',
      )
      .transform((val) => (val === '' ? null : val))
      .nullable()
      .optional(),
    poster_path: optionalText(300),
    poster_bucket: posterBucketSchema.nullable().optional(),
    recurrence_rule: recurrenceRuleSchema.default('none'),
    recurrence_count: z.coerce.number().int().min(1).max(12).default(1),
  })
  .superRefine((data, ctx) => {
    if (!data.title_en && !data.title_ml) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['title_en'],
        message: 'Provide at least an English or Malayalam title',
      });
    }
    if (data.end_time && data.end_time.slice(0, 5) <= data.start_time.slice(0, 5)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['end_time'],
        message: 'End time must be after start time',
      });
    }
    const effectiveVisibility =
      data.event_type === 'core_team_meeting' ? 'core_team' : (data.visibility ?? 'public');
    if (
      effectiveVisibility === 'core_team' &&
      data.poster_bucket &&
      data.poster_bucket !== 'event-posters-private'
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['poster_bucket'],
        message: 'Core Team posters must be stored in the private bucket',
      });
    }
  });

export type EventCreateInput = z.infer<typeof eventCreateSchema>;

export const eventUpdateSchema = z
  .object({
    title_en: optionalText(140),
    title_ml: optionalText(160),
    description_en: optionalText(2000),
    description_ml: optionalText(2400),
    event_type: eventTypeSchema.optional(),
    visibility: eventVisibilitySchema.optional(),
    campus_id: z.string().trim().min(1).optional(),
    event_date: z.string().regex(DATE_REGEX, 'Use YYYY-MM-DD format').optional(),
    start_time: z.string().regex(TIME_REGEX, 'Use HH:MM format').optional(),
    end_time: z
      .string()
      .trim()
      .refine((v) => v === '' || TIME_REGEX.test(v), 'Use HH:MM format')
      .transform((v) => (v === '' ? null : v))
      .nullable()
      .optional(),
    venue: z.string().trim().min(2).max(200).optional(),
    maps_url: optionalUrlSchema,
    contact_name: optionalText(100),
    contact_phone: optionalText(25),
    poster_path: optionalText(300),
    poster_bucket: posterBucketSchema.nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.title_en !== undefined &&
      data.title_ml !== undefined &&
      !data.title_en &&
      !data.title_ml
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['title_en'],
        message: 'Provide at least an English or Malayalam title',
      });
    }
  });

export type EventUpdateInput = z.infer<typeof eventUpdateSchema>;

export const eventRejectSchema = z.object({
  reason: z.string().trim().min(3, 'Please provide a brief rejection reason').max(500),
});

const WHATSAPP_URL_REGEX =
  /^https:\/\/(wa\.me\/[0-9]{8,15}(\?.*)?|chat\.whatsapp\.com\/[A-Za-z0-9_-]+\/?(\?.*)?)$/;

const optionalWhatsappUrlSchema = z
  .string()
  .trim()
  .max(300)
  .refine(
    (val) => val === '' || WHATSAPP_URL_REGEX.test(val),
    'Enter a valid WhatsApp link (https://wa.me/91... or https://chat.whatsapp.com/...)',
  )
  .transform((val) => (val === '' ? null : val))
  .nullable()
  .optional();

export const campusCategorySchema = z.enum(['core_team_campus', 'jy_presence']);

export const campusUpsertSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(20)
    .regex(/^[A-Z0-9_-]+$/i, 'Use letters and numbers only')
    .transform((v) => v.toUpperCase()),
  name_en: z.string().trim().min(2).max(160),
  name_ml: optionalText(200),
  short_name: z.string().trim().min(2).max(40),
  area: z.string().trim().min(2).max(100),
  maps_url: optionalUrlSchema,
  category: campusCategorySchema.default('core_team_campus'),
  contact_person: optionalText(120),
  welcome_note: optionalText(500),
  whatsapp_group_url: optionalWhatsappUrlSchema,
  gathering_day: optionalText(30),
  gathering_time: z
    .string()
    .trim()
    .refine((v) => v === '' || TIME_REGEX.test(v), 'Use HH:MM format')
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
  core_meeting_day: optionalText(30),
  core_meeting_time: z
    .string()
    .trim()
    .refine((v) => v === '' || TIME_REGEX.test(v), 'Use HH:MM format')
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
  contact_phone: z
    .string()
    .trim()
    .max(25)
    .refine(
      (val) => val === '' || /^[+\d\s()-]{7,25}$/.test(val),
      'Enter a valid phone number',
    )
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  cct_responsible: optionalText(100),
  is_active: z.boolean().default(true),
});

export type CampusUpsertInput = z.input<typeof campusUpsertSchema>;

export const inviteCreateSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .transform((v) => v.toLowerCase()),
  role: z.enum(['core_team', 'coordinator', 'admin']),
  campus_id: optionalText(80),
});

export type InviteCreateInput = z.infer<typeof inviteCreateSchema>;

export const profileAdminUpdateSchema = z.object({
  role: z.enum(['unassigned', 'core_team', 'coordinator', 'admin']),
  campus_id: optionalText(80),
  is_active: z.boolean(),
  managed_campus_ids: z.array(z.string().trim().min(1)).optional(),
});

export type ProfileAdminUpdateInput = z.infer<typeof profileAdminUpdateSchema>;

/** What a person may change on their own profile. Role, campus, status and email are admin-only. */
export const profileSelfUpdateSchema = z.object({
  full_name: z.string().trim().min(2, 'Name is too short').max(80),
  phone: optionalText(24).refine(
    (v) => v == null || /^\+?[0-9][0-9 ]{6,18}$/.test(v),
    'Use digits, spaces and an optional + (e.g. +91 98470 12345)',
  ),
  phone_is_whatsapp: z.boolean(),
  bio: optionalText(280),
  remove_photo: z.boolean(),
});

export type ProfileSelfUpdateInput = z.infer<typeof profileSelfUpdateSchema>;

export const appSettingsUpdateSchema = z.object({
  require_approval_for_core_team_meetings: z.boolean().optional(),
  welcome_whatsapp_url: optionalWhatsappUrlSchema,
});

export type AppSettingsUpdateInput = z.input<typeof appSettingsUpdateSchema>;

export const visitAssignmentStatusSchema = z.enum([
  'assigned',
  'confirmed',
  'declined',
  'completed',
]);

export const visitAssignmentCreateSchema = z.object({
  event_id: z.string().trim().uuid('Valid event ID is required'),
  assignee_profile_id: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .refine(
      (v) => v === null || z.string().uuid().safeParse(v).success,
      'Invalid team member profile ID',
    )
    .nullable()
    .optional(),
  assignee_name: z
    .string()
    .trim()
    .min(1, 'Assignee name is required')
    .max(120, 'Name must be 120 characters or fewer'),
  assignee_phone: z
    .string()
    .trim()
    .max(25)
    .refine(
      (val) => val === '' || /^[+\d\s()-]{7,25}$/.test(val),
      'Enter a valid phone number',
    )
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional(),
  notes: optionalText(400),
});

export type VisitAssignmentCreateInput = z.infer<typeof visitAssignmentCreateSchema>;

export const visitAssignmentRespondSchema = z.object({
  id: z.string().trim().uuid('Valid assignment ID is required'),
  status: z.enum(['confirmed', 'declined', 'completed']),
  notes: optionalText(400),
});

export type VisitAssignmentRespondInput = z.infer<typeof visitAssignmentRespondSchema>;

export const visitAssignmentIdSchema = z.object({
  id: z.string().trim().uuid('Valid assignment ID is required'),
});

export const ALLOWED_POSTER_MIME_TYPES = [
  'image/webp',
  'image/jpeg',
  'image/png',
] as const;

export const MAX_POSTER_INPUT_BYTES = 5 * 1024 * 1024; // 5 MB pre-compression limit
export const MAX_POSTER_UPLOAD_BYTES = 262_144; // 256 KB bucket limit (compress target <= 200 KB)

export function validatePosterFileMeta(file: { type: string; size: number }): {
  ok: boolean;
  errorKey?: 'invalidImageType' | 'imageTooLarge';
} {
  if (!ALLOWED_POSTER_MIME_TYPES.includes(file.type as (typeof ALLOWED_POSTER_MIME_TYPES)[number])) {
    return { ok: false, errorKey: 'invalidImageType' };
  }
  if (file.size > MAX_POSTER_INPUT_BYTES) {
    return { ok: false, errorKey: 'imageTooLarge' };
  }
  return { ok: true };
}
