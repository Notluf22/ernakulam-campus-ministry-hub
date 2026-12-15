'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState, useTransition } from 'react';
import { createEventAction, updateEventAction } from '@/app/actions';
import {
  AlertIcon,
  CheckIcon,
  CopyIcon,
  LockIcon,
  PlusIcon,
  RepeatIcon,
} from '@/components/Icons';
import { PosterUploadField } from '@/components/portal/PosterUploadField';
import {
  addDaysToDateString,
  formatEventDate,
  generateRecurrenceDates,
  getTodayIST,
} from '@/lib/dates';
import {
  getLocalizedCampusName,
  getLocalizedTitle,
  type Campus,
  type EventStatus,
  type EventType,
  type EventWithCampus,
  type RecurrenceRule,
} from '@/lib/types';

export interface EventFormProps {
  mode: 'create' | 'edit';
  campuses: Campus[];
  defaultCampusId: string;
  userRole: 'coordinator' | 'admin';
  requireApprovalForCoreTeam: boolean;
  initialEvent?: EventWithCampus | null;
  duplicateEvent?: EventWithCampus | null;
  previousEvents?: EventWithCampus[];
  defaultEventType?: EventType;
}

const WEEKDAY_INDEX: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

function getNextWeekdayDate(dayName: string | null | undefined, todayIst: string): string {
  if (!dayName) return addDaysToDateString(todayIst, 1);
  const targetDay = WEEKDAY_INDEX[dayName.trim().toLowerCase()];
  if (targetDay === undefined) return addDaysToDateString(todayIst, 1);

  const [y, m, d] = todayIst.split('-').map(Number);
  const todayUtc = new Date(Date.UTC(y, m - 1, d));
  const currentDay = todayUtc.getUTCDay();
  const delta = (targetDay - currentDay + 7) % 7;
  return addDaysToDateString(todayIst, delta === 0 ? 7 : delta);
}

function getNextWeekDateFromEvent(originalDate: string, todayIst: string): string {
  if (originalDate >= todayIst) {
    return addDaysToDateString(originalDate, 7);
  }
  const [y, m, d] = originalDate.split('-').map(Number);
  const origDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const [ty, tm, td] = todayIst.split('-').map(Number);
  const todayDay = new Date(Date.UTC(ty, tm - 1, td)).getUTCDay();
  const delta = (origDay - todayDay + 7) % 7;
  return addDaysToDateString(todayIst, delta === 0 ? 7 : delta);
}

function normalizeTime(time: string | null | undefined, fallback = '16:30'): string {
  if (!time) return fallback;
  return time.slice(0, 5);
}

export function EventForm({
  mode,
  campuses,
  defaultCampusId,
  userRole,
  requireApprovalForCoreTeam,
  initialEvent = null,
  duplicateEvent = null,
  previousEvents = [],
  defaultEventType = 'gathering',
}: EventFormProps) {
  const router = useRouter();
  const tCoord = useTranslations('coordinator');
  const tEvents = useTranslations('events');
  const tCommon = useTranslations('common');
  const tErrors = useTranslations('errors');

  const todayIst = useMemo(() => getTodayIST(), []);

  const seed = mode === 'edit' ? initialEvent : duplicateEvent;
  const initialCampusId =
    seed && campuses.some((c) => c.id === seed.campus_id)
      ? seed.campus_id
      : defaultCampusId || campuses[0]?.id || '';
  const initialCampus = campuses.find((c) => c.id === initialCampusId) ?? campuses[0];

  const [campusId, setCampusId] = useState(initialCampusId);
  const [eventType, setEventType] = useState<EventType>(
    seed?.event_type ?? defaultEventType,
  );
  const [titleEn, setTitleEn] = useState(seed?.title_en ?? seed?.title_ml ?? '');
  const [descEn, setDescEn] = useState(seed?.description_en ?? seed?.description_ml ?? '');

  const [eventDate, setEventDate] = useState<string>(() => {
    if (mode === 'edit' && initialEvent) return initialEvent.event_date;
    if (duplicateEvent) return getNextWeekDateFromEvent(duplicateEvent.event_date, todayIst);
    return getNextWeekdayDate(initialCampus?.gathering_day, todayIst);
  });

  const [startTime, setStartTime] = useState<string>(() => {
    if (seed) return normalizeTime(seed.start_time, '16:30');
    return normalizeTime(initialCampus?.gathering_time, '16:30');
  });
  const [endTime, setEndTime] = useState<string>(() =>
    seed?.end_time ? normalizeTime(seed.end_time, '') : '',
  );
  const [venue, setVenue] = useState(seed?.venue ?? '');
  const [mapsUrl, setMapsUrl] = useState(seed?.maps_url ?? initialCampus?.maps_url ?? '');
  const [contactName, setContactName] = useState(seed?.contact_name ?? '');
  const [contactPhone, setContactPhone] = useState(seed?.contact_phone ?? '');

  const [recurrenceRule, setRecurrenceRule] = useState<RecurrenceRule>('none');
  const [recurrenceCount, setRecurrenceCount] = useState<number>(4);
  const [selectedDuplicateId, setSelectedDuplicateId] = useState(duplicateEvent?.id ?? '');

  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [removePoster, setRemovePoster] = useState(false);

  const [dateTouched, setDateTouched] = useState(Boolean(seed));
  const [timeTouched, setTimeTouched] = useState(Boolean(seed));

  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [createdBanner, setCreatedBanner] = useState<{
    status: EventStatus;
    count: number;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const isCoreTeamMeeting = eventType === 'core_team_meeting';
  const effectiveVisibility = isCoreTeamMeeting ? 'core_team' : 'public';

  const recurrencePreviewDates = useMemo(() => {
    if (mode !== 'create' || recurrenceRule === 'none' || !eventDate) return [];
    const maxCount = recurrenceRule === 'weekly' ? 8 : 6;
    const safeCount = Math.max(2, Math.min(maxCount, recurrenceCount));
    return generateRecurrenceDates(eventDate, recurrenceRule, safeCount);
  }, [mode, recurrenceRule, recurrenceCount, eventDate]);

  function handleCampusChange(nextCampusId: string) {
    setCampusId(nextCampusId);
    const found = campuses.find((c) => c.id === nextCampusId);
    if (!found || mode !== 'create') return;

    if (!dateTouched) {
      const targetDay =
        eventType === 'core_team_meeting'
          ? found.core_meeting_day || found.gathering_day
          : found.gathering_day;
      setEventDate(getNextWeekdayDate(targetDay, todayIst));
    }
    if (!timeTouched && found.gathering_time) {
      setStartTime(normalizeTime(found.gathering_time, startTime));
    }
    if (!mapsUrl && found.maps_url) {
      setMapsUrl(found.maps_url);
    }
  }

  function handleDuplicatePick(prevId: string) {
    setSelectedDuplicateId(prevId);
    const chosen = previousEvents.find((ev) => ev.id === prevId);
    if (!chosen) return;

    setTitleEn(chosen.title_en ?? chosen.title_ml ?? '');
    setDescEn(chosen.description_en ?? chosen.description_ml ?? '');
    setEventType(chosen.event_type);
    if (campuses.some((c) => c.id === chosen.campus_id)) {
      setCampusId(chosen.campus_id);
    }
    setEventDate(getNextWeekDateFromEvent(chosen.event_date, todayIst));
    setStartTime(normalizeTime(chosen.start_time, '16:30'));
    setEndTime(chosen.end_time ? normalizeTime(chosen.end_time, '') : '');
    setVenue(chosen.venue);
    setMapsUrl(chosen.maps_url ?? '');
    setContactName(chosen.contact_name ?? '');
    setContactPhone(chosen.contact_phone ?? '');
    setDateTouched(true);
    setTimeTouched(true);
  }

  function handleRecurrenceRuleChange(nextRule: RecurrenceRule) {
    setRecurrenceRule(nextRule);
    if (nextRule === 'weekly') {
      setRecurrenceCount((prev) => (prev >= 2 && prev <= 8 ? prev : 4));
    } else if (nextRule === 'monthly') {
      setRecurrenceCount((prev) => (prev >= 2 && prev <= 6 ? prev : 3));
    } else {
      setRecurrenceCount(1);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    if (!titleEn.trim()) {
      setFormError('Please enter an event title.');
      setFieldErrors({ title_en: ['Event title is required'] });
      return;
    }

    const fd = new FormData();
    fd.set('title_en', titleEn.trim());
    fd.set('description_en', descEn.trim());
    fd.set('event_type', eventType);
    fd.set('visibility', effectiveVisibility);
    fd.set('campus_id', campusId);
    fd.set('event_date', eventDate);
    fd.set('start_time', startTime);
    fd.set('end_time', endTime);
    fd.set('venue', venue.trim());
    fd.set('maps_url', mapsUrl.trim());
    fd.set('contact_name', contactName.trim());
    fd.set('contact_phone', contactPhone.trim());

    if (mode === 'create') {
      fd.set('recurrence_rule', recurrenceRule);
      fd.set(
        'recurrence_count',
        String(recurrenceRule === 'none' ? 1 : recurrenceCount),
      );
    }

    if (posterFile) {
      fd.set('poster', posterFile);
    }
    if (removePoster) {
      fd.set('remove_poster', 'true');
    }

    startTransition(async () => {
      if (mode === 'create') {
        const res = await createEventAction(fd);
        if (!res.ok) {
          setFormError(res.error || tErrors('validationFailed'));
          if (res.fieldErrors) setFieldErrors(res.fieldErrors);
          return;
        }
        setCreatedBanner({
          status: res.data?.status ?? 'pending',
          count: res.data?.count ?? 1,
        });
        router.refresh();
      } else if (initialEvent) {
        const res = await updateEventAction(initialEvent.id, fd);
        if (!res.ok) {
          setFormError(res.error || tErrors('validationFailed'));
          if (res.fieldErrors) setFieldErrors(res.fieldErrors);
          return;
        }
        router.push('/coordinator?updated=1');
        router.refresh();
      }
    });
  }

  function resetForAnotherEvent() {
    setCreatedBanner(null);
    setTitleEn('');
    setDescEn('');
    setVenue('');
    setPosterFile(null);
    setRemovePoster(false);
    setRecurrenceRule('none');
    setSelectedDuplicateId('');
    setFormError(null);
    setFieldErrors({});
  }

  // Encouraging post-submission confirmation banner (create mode)
  if (createdBanner) {
    const isApproved = createdBanner.status === 'approved';
    return (
      <section className="mx-auto max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-sm space-y-5">
        <div
          className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full border ${
            isApproved
              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400'
          }`}
        >
          <CheckIcon className="h-5 w-5" />
        </div>
        <div className="space-y-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
            {isApproved ? tEvents('statusApproved') : tEvents('statusPending')}
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
            {tCoord('createSuccess')}
          </h2>
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            {isApproved
              ? `${createdBanner.count > 1 ? `${createdBanner.count} events` : 'Your event'} ${tEvents('statusApproved').toLowerCase()} & live now.`
              : `${createdBanner.count > 1 ? `${createdBanner.count} occurrences` : 'Your event'} sent to Admin for quick approval (${tEvents('statusPending')}).`}
          </p>
        </div>
        <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:justify-center">
          <Link
            href="/coordinator"
            className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[var(--accent)] px-6 text-sm font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90"
          >
            {tCoord('myEvents')}
          </Link>
          <button
            type="button"
            onClick={resetForAnotherEvent}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)]"
          >
            <PlusIcon className="h-4 w-4" />
            {tCoord('createEvent')}
          </button>
        </div>
      </section>
    );
  }

  const showResubmissionNotice =
    mode === 'edit' &&
    userRole === 'coordinator' &&
    initialEvent?.status === 'approved' &&
    effectiveVisibility === 'public';

  const inputBase =
    'w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/70 transition-colors focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none';

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* Resubmission Notice when editing an approved public event */}
      {showResubmissionNotice && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm text-[var(--ink)]">
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <p className="leading-relaxed">{tCoord('resubmissionNote')}</p>
        </div>
      )}

      {/* Quick Duplicate Previous Event Bar (Create Mode) */}
      {mode === 'create' && previousEvents.length > 0 && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-5 space-y-2.5">
          <label
            htmlFor="duplicate-select"
            className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]"
          >
            <CopyIcon className="h-3.5 w-3.5" />
            {tCoord('duplicatePrevious')}
          </label>
          <select
            id="duplicate-select"
            value={selectedDuplicateId}
            onChange={(e) => handleDuplicatePick(e.target.value)}
            className={inputBase}
          >
            <option value="">{tCoord('duplicateSelect')}</option>
            {previousEvents.slice(0, 20).map((ev) => (
              <option key={ev.id} value={ev.id}>
                {getLocalizedTitle(ev, 'en')} — {formatEventDate(ev.event_date, 'en')}
                {ev.campus ? ` (${ev.campus.short_name})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Error Summary */}
      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4 text-sm font-medium text-rose-700 dark:text-rose-300"
        >
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* Event Type, Visibility Clarity & Campus */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-5">
        <div className="space-y-3">
          <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
            {tCoord('formType')}
          </span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(
              [
                { value: 'gathering', label: tEvents('typeGathering') },
                { value: 'celebration', label: tEvents('typeCelebration') },
                { value: 'core_team_meeting', label: tEvents('typeCoreTeamMeeting') },
              ] as const
            ).map((opt) => {
              const active = eventType === opt.value;
              const isPrivateOption = opt.value === 'core_team_meeting';
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setEventType(opt.value)}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                    active
                      ? isPrivateOption
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'border-[var(--border)] bg-transparent text-[var(--ink)] hover:border-[var(--accent)]'
                  }`}
                >
                  {isPrivateOption && <LockIcon className="h-3.5 w-3.5" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {isCoreTeamMeeting ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-4 py-3 text-xs text-[var(--ink)]">
              <LockIcon className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <div className="space-y-0.5">
                <p className="font-semibold text-indigo-700 dark:text-indigo-300">
                  Private — visible only to Ernakulam Campus Team &amp; Ministry Admins.
                </p>
                <p className="text-[var(--muted)]">
                  {requireApprovalForCoreTeam
                    ? tCoord('coreMeetingRequiresApprovalNote')
                    : tCoord('coreMeetingAutoApproveNote')}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs text-[var(--muted)]">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
              <span>
                <strong className="font-medium text-[var(--ink)]">Public event</strong> —
                Gatherings &amp; Celebrations are visible to everyone once approved.
              </span>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="campus-select"
            className="block text-xs font-semibold text-[var(--ink)]"
          >
            {tCoord('formCampus')}
          </label>
          <select
            id="campus-select"
            value={campusId}
            onChange={(e) => handleCampusChange(e.target.value)}
            required
            className={inputBase}
          >
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>
                {getLocalizedCampusName(c, 'en')} ({c.short_name})
              </option>
            ))}
          </select>
          {fieldErrors.campus_id?.[0] && (
            <p className="text-xs text-rose-600 dark:text-rose-400">
              {fieldErrors.campus_id[0]}
            </p>
          )}
        </div>
      </section>

      {/* Event Title, Description & Prominent Poster Upload */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-5">
        <div className="space-y-1.5">
          <label
            htmlFor="title-en"
            className="block text-xs font-semibold text-[var(--ink)]"
          >
            Event Title
          </label>
          <input
            id="title-en"
            type="text"
            required
            maxLength={140}
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            placeholder="e.g. Weekly Prayer Gathering & Worship"
            className={inputBase}
          />
          {fieldErrors.title_en?.[0] && (
            <p className="text-xs text-rose-600 dark:text-rose-400">
              {fieldErrors.title_en[0]}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="desc-en"
            className="block text-xs font-semibold text-[var(--ink)]"
          >
            Description{' '}
            <span className="font-normal text-[var(--muted)]">
              ({tCommon('optional')})
            </span>
          </label>
          <textarea
            id="desc-en"
            rows={3}
            maxLength={2000}
            value={descEn}
            onChange={(e) => setDescEn(e.target.value)}
            placeholder="Praise & worship, Scripture sharing, and fellowship..."
            className={`${inputBase} min-h-[92px] resize-y`}
          />
        </div>

        <div className="border-t border-[var(--border)] pt-5">
          <PosterUploadField
            existingPosterUrl={mode === 'edit' ? initialEvent?.poster_url ?? null : null}
            onFileChange={(file, removed) => {
              setPosterFile(file);
              setRemovePoster(removed);
            }}
          />
        </div>
      </section>

      {/* Date, Time & Venue */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4">
        <div className="grid gap-3.5 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="event-date"
              className="block text-xs font-semibold text-[var(--ink)]"
            >
              {tCoord('formDate')}
            </label>
            <input
              id="event-date"
              type="date"
              required
              value={eventDate}
              onChange={(e) => {
                setEventDate(e.target.value);
                setDateTouched(true);
              }}
              className={inputBase}
            />
            {fieldErrors.event_date?.[0] && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.event_date[0]}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="start-time"
              className="block text-xs font-semibold text-[var(--ink)]"
            >
              {tCoord('formStartTime')}
            </label>
            <input
              id="start-time"
              type="time"
              required
              value={startTime}
              onChange={(e) => {
                setStartTime(e.target.value);
                setTimeTouched(true);
              }}
              className={inputBase}
            />
            {fieldErrors.start_time?.[0] && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.start_time[0]}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="end-time"
              className="block text-xs font-semibold text-[var(--ink)]"
            >
              {tCoord('formEndTime')}{' '}
              <span className="font-normal text-[var(--muted)]">
                ({tCommon('optional')})
              </span>
            </label>
            <input
              id="end-time"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className={inputBase}
            />
            {fieldErrors.end_time?.[0] && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.end_time[0]}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="venue"
            className="block text-xs font-semibold text-[var(--ink)]"
          >
            {tCoord('formVenue')}
          </label>
          <input
            id="venue"
            type="text"
            required
            maxLength={200}
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="e.g. College Chapel / Seminar Hall 2"
            className={inputBase}
          />
          {fieldErrors.venue?.[0] && (
            <p className="text-xs text-rose-600 dark:text-rose-400">
              {fieldErrors.venue[0]}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="maps-url"
            className="block text-xs font-semibold text-[var(--ink)]"
          >
            {tCoord('formMapsUrl')}{' '}
            <span className="font-normal text-[var(--muted)]">
              ({tCommon('optional')})
            </span>
          </label>
          <input
            id="maps-url"
            type="url"
            maxLength={500}
            value={mapsUrl}
            onChange={(e) => setMapsUrl(e.target.value)}
            placeholder="https://maps.google.com/..."
            className={inputBase}
          />
          {fieldErrors.maps_url?.[0] && (
            <p className="text-xs text-rose-600 dark:text-rose-400">
              {fieldErrors.maps_url[0]}
            </p>
          )}
        </div>
      </section>

      {/* Recurrence (Create mode only) */}
      {mode === 'create' && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-3.5">
          <span className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
            <RepeatIcon className="h-3.5 w-3.5" />
            {tCoord('formRecurrence')}
          </span>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { value: 'none', label: tCoord('recurrenceNone') },
                { value: 'weekly', label: tCoord('recurrenceWeekly') },
                { value: 'monthly', label: tCoord('recurrenceMonthly') },
              ] as const
            ).map((opt) => {
              const active = recurrenceRule === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleRecurrenceRuleChange(opt.value)}
                  className={`min-h-[44px] rounded-full border px-3 py-2 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'border-[var(--border)] bg-transparent text-[var(--ink)] hover:border-[var(--accent)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {recurrenceRule !== 'none' && (
            <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="recurrence-count"
                  className="text-xs font-medium text-[var(--ink)]"
                >
                  {tCoord('recurrenceCount')} (
                  {recurrenceRule === 'weekly' ? '2–8' : '2–6'})
                </label>
                <input
                  id="recurrence-count"
                  type="number"
                  min={2}
                  max={recurrenceRule === 'weekly' ? 8 : 6}
                  value={recurrenceCount}
                  onChange={(e) =>
                    setRecurrenceCount(
                      Math.max(
                        2,
                        Math.min(
                          recurrenceRule === 'weekly' ? 8 : 6,
                          Number(e.target.value) || 2,
                        ),
                      ),
                    )
                  }
                  className="min-h-[40px] w-20 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-center text-sm font-semibold text-[var(--ink)]"
                />
              </div>
              {recurrencePreviewDates.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {recurrencePreviewDates.map((d) => (
                    <span
                      key={d}
                      className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--muted)]"
                    >
                      {formatEventDate(d, 'en')}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Contact Details */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="contact-name"
              className="block text-xs font-semibold text-[var(--ink)]"
            >
              {tCoord('formContactName')}{' '}
              <span className="font-normal text-[var(--muted)]">
                ({tCommon('optional')})
              </span>
            </label>
            <input
              id="contact-name"
              type="text"
              maxLength={100}
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="e.g. Joel Thomas"
              className={inputBase}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="contact-phone"
              className="block text-xs font-semibold text-[var(--ink)]"
            >
              {tCoord('formContactPhone')}{' '}
              <span className="font-normal text-[var(--muted)]">
                ({tCommon('optional')})
              </span>
            </label>
            <input
              id="contact-phone"
              type="tel"
              maxLength={25}
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+91 98470 00000"
              className={inputBase}
            />
            {fieldErrors.contact_phone?.[0] && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.contact_phone[0]}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Submit Bar */}
      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        <Link
          href="/coordinator"
          className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)]"
        >
          {tCommon('cancel')}
        </Link>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-[var(--accent)] px-7 text-sm font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {isPending
            ? tCommon('saving')
            : mode === 'edit'
              ? tCoord('saveChanges')
              : userRole === 'admin' ||
                  (isCoreTeamMeeting && !requireApprovalForCoreTeam)
                ? tCommon('submit')
                : tCoord('submitForApproval')}
        </button>
      </div>
    </form>
  );
}
