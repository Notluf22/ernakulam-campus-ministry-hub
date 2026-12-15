'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState, useTransition } from 'react';
import {
  createVisitAssignmentAction,
  deleteVisitAssignmentAction,
  markVisitReminderSentAction,
} from '@/app/actions';
import {
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  DownloadIcon,
  MapPinIcon,
  PhoneIcon,
  PlusIcon,
  XIcon,
} from '@/components/Icons';
import {
  formatEventDate,
  formatTimeRange,
  formatTimestamp,
  getTodayIST,
} from '@/lib/dates';
import { buildWhatsAppVisitReminderUrl } from '@/lib/share';
import {
  getLocalizedCampusName,
  getLocalizedTitle,
  isActiveTeamRole,
  type EventVisitAssignmentWithEvent,
  type EventWithCampus,
  type ProfileWithCampuses,
  type VisitAssignmentStatus,
} from '@/lib/types';

export interface AdminVisitsTabProps {
  allEvents: EventWithCampus[];
  visitAssignments: EventVisitAssignmentWithEvent[];
  profiles: ProfileWithCampuses[];
  siteUrl: string;
}

type VisitFilter = 'all' | 'unassigned' | 'assigned';

function computeDaysUntil(eventDate: string, todayIst: string): number {
  const [y1, m1, d1] = todayIst.split('-').map(Number);
  const [y2, m2, d2] = eventDate.split('-').map(Number);
  const ms = Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1);
  return Math.round(ms / 86_400_000);
}

function statusPillClasses(status: VisitAssignmentStatus): { pill: string; dot: string } {
  switch (status) {
    case 'confirmed':
      return {
        pill: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        dot: 'bg-emerald-500',
      };
    case 'declined':
      return {
        pill: 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300',
        dot: 'bg-rose-500',
      };
    case 'completed':
      return {
        pill: 'border-indigo-500/25 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
        dot: 'bg-indigo-500',
      };
    default:
      return {
        pill: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300',
        dot: 'bg-amber-500',
      };
  }
}

export function AdminVisitsTab({
  allEvents,
  visitAssignments,
  profiles,
  siteUrl,
}: AdminVisitsTabProps) {
  const router = useRouter();
  const tVisits = useTranslations('visits');
  const tCommon = useTranslations('common');

  const todayIst = useMemo(() => getTodayIST(), []);

  const [filter, setFilter] = useState<VisitFilter>('all');
  const [openAssignEventId, setOpenAssignEventId] = useState<string | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [assigneeName, setAssigneeName] = useState('');
  const [assigneePhone, setAssigneePhone] = useState('');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  const activeTeamProfiles = useMemo(
    () =>
      profiles
        .filter((p) => isActiveTeamRole(p.role, p.is_active))
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [profiles],
  );

  const upcomingGatherings = useMemo(
    () =>
      allEvents
        .filter(
          (ev) =>
            ev.status === 'approved' &&
            ev.event_type !== 'core_team_meeting' &&
            ev.event_date >= todayIst,
        )
        .sort((a, b) => {
          const cmp = a.event_date.localeCompare(b.event_date);
          return cmp !== 0 ? cmp : a.start_time.localeCompare(b.start_time);
        }),
    [allEvents, todayIst],
  );

  const assignmentsByEvent = useMemo(() => {
    const map = new Map<string, EventVisitAssignmentWithEvent[]>();
    for (const a of visitAssignments) {
      const list = map.get(a.event_id) ?? [];
      list.push(a);
      map.set(a.event_id, list);
    }
    return map;
  }, [visitAssignments]);

  const summary = useMemo(() => {
    let needsVisitor = 0;
    let confirmed = 0;
    for (const ev of upcomingGatherings) {
      const list = assignmentsByEvent.get(ev.id) ?? [];
      const activeList = list.filter((a) => a.status !== 'declined');
      if (activeList.length === 0) needsVisitor += 1;
      confirmed += list.filter(
        (a) => a.status === 'confirmed' || a.status === 'completed',
      ).length;
    }
    return {
      upcoming: upcomingGatherings.length,
      needsVisitor,
      confirmed,
    };
  }, [upcomingGatherings, assignmentsByEvent]);

  const filteredEvents = useMemo(() => {
    return upcomingGatherings.filter((ev) => {
      const list = assignmentsByEvent.get(ev.id) ?? [];
      const activeCount = list.filter((a) => a.status !== 'declined').length;
      if (filter === 'unassigned') return activeCount === 0;
      if (filter === 'assigned') return activeCount > 0;
      return true;
    });
  }, [upcomingGatherings, assignmentsByEvent, filter]);

  const statusLabels: Record<VisitAssignmentStatus, string> = {
    assigned: tVisits('statusAssigned'),
    confirmed: tVisits('statusConfirmed'),
    declined: tVisits('statusDeclined'),
    completed: tVisits('statusCompleted'),
  };

  function getCountdownLabel(eventDate: string): string {
    const days = computeDaysUntil(eventDate, todayIst);
    if (days <= 0) return tVisits('countdownToday');
    if (days === 1) return tVisits('countdownTomorrow');
    return tVisits('countdownInDays', { days });
  }

  function openAssignForm(eventId: string) {
    setOpenAssignEventId(eventId);
    setSelectedProfileId('');
    setAssigneeName('');
    setAssigneePhone('');
    setNotes('');
    setFeedback(null);
  }

  function handleProfileSelect(profileId: string) {
    setSelectedProfileId(profileId);
    if (!profileId) {
      setAssigneeName('');
      return;
    }
    const found = activeTeamProfiles.find((p) => p.id === profileId);
    if (found) {
      setAssigneeName(found.full_name);
    }
  }

  function handleCreateAssignment(e: React.FormEvent, eventId: string) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createVisitAssignmentAction({
        event_id: eventId,
        assignee_profile_id: selectedProfileId || null,
        assignee_name: assigneeName.trim(),
        assignee_phone: assigneePhone.trim() || null,
        notes: notes.trim() || null,
      });
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Failed to assign visitor.' });
        return;
      }
      setOpenAssignEventId(null);
      setSelectedProfileId('');
      setAssigneeName('');
      setAssigneePhone('');
      setNotes('');
      setFeedback({ type: 'ok', text: tVisits('assignedSuccess') });
      router.refresh();
    });
  }

  function handleWhatsAppRemind(
    event: EventWithCampus,
    assignment: EventVisitAssignmentWithEvent,
  ) {
    const url = buildWhatsAppVisitReminderUrl(event, assignment, 'en', siteUrl);
    window.open(url, '_blank', 'noopener,noreferrer');

    setFeedback(null);
    startTransition(async () => {
      const res = await markVisitReminderSentAction(assignment.id);
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Failed to log reminder.' });
        return;
      }
      setFeedback({ type: 'ok', text: tVisits('reminderLogged') });
      router.refresh();
    });
  }

  function handleDelete(assignmentId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteVisitAssignmentAction(assignmentId);
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Failed to remove assignment.' });
        return;
      }
      setFeedback({ type: 'ok', text: tVisits('removedSuccess') });
      router.refresh();
    });
  }

  const inputBase =
    'min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/70 focus:border-[var(--accent)] focus:outline-none';

  return (
    <div className="space-y-6">
      {/* Header & Summary Strip */}
      <div className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
            {tVisits('title')}
          </h2>
          <p className="text-xs leading-relaxed text-[var(--muted)]">
            {tVisits('subtitle')}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3">
            <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--muted)]">
              {tVisits('summaryUpcoming')}
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink)] tabular-nums">
              {String(summary.upcoming).padStart(2, '0')}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  summary.needsVisitor > 0 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
              />
              <p className="truncate text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--muted)]">
                {tVisits('summaryNeedsVisitor')}
              </p>
            </div>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink)] tabular-nums">
              {String(summary.needsVisitor).padStart(2, '0')}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3">
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <p className="truncate text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--muted)]">
                {tVisits('summaryConfirmed')}
              </p>
            </div>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink)] tabular-nums">
              {String(summary.confirmed).padStart(2, '0')}
            </p>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'all', label: tVisits('filterAll'), count: summary.upcoming },
            {
              id: 'unassigned',
              label: tVisits('filterUnassigned'),
              count: summary.needsVisitor,
            },
            {
              id: 'assigned',
              label: tVisits('filterAssigned'),
              count: summary.upcoming - summary.needsVisitor,
            },
          ] as const
        ).map((pill) => {
          const active = filter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilter(pill.id)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
              }`}
            >
              <span>{pill.label}</span>
              <span className={`text-[11px] tabular-nums ${active ? 'opacity-80' : ''}`}>
                {pill.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Upcoming Gatherings List */}
      {filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-10 text-center space-y-2">
          <CalendarIcon className="mx-auto h-7 w-7 text-[var(--muted)]" />
          <p className="text-sm text-[var(--muted)]">{tVisits('noUpcomingEvents')}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEvents.map((ev) => {
            const list = assignmentsByEvent.get(ev.id) ?? [];
            const activeCount = list.filter((a) => a.status !== 'declined').length;
            const isFormOpen = openAssignEventId === ev.id;
            const days = computeDaysUntil(ev.event_date, todayIst);

            return (
              <article
                key={ev.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {ev.campus && (
                        <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)]">
                          {ev.campus.code}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                          days <= 1
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                            : 'border-[var(--border)] text-[var(--muted)]'
                        }`}
                      >
                        {getCountdownLabel(ev.event_date)}
                      </span>
                      {activeCount === 0 ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                          {tVisits('unassignedBadge')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          {tVisits('coveredBadge')} ({activeCount})
                        </span>
                      )}
                    </div>

                    <h3 className="text-lg font-semibold tracking-tight text-[var(--ink)]">
                      {getLocalizedTitle(ev, 'en')}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                      <span className="inline-flex items-center gap-1.5">
                        <ClockIcon className="h-3.5 w-3.5" />
                        <strong className="font-medium text-[var(--ink)]">
                          {formatEventDate(ev.event_date, 'en')}
                        </strong>{' '}
                        · {formatTimeRange(ev.start_time, ev.end_time, 'en')}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPinIcon className="h-3.5 w-3.5" />
                        {ev.venue}
                        {ev.campus ? ` · ${getLocalizedCampusName(ev.campus, 'en')}` : ''}
                      </span>
                    </div>
                  </div>

                  {!isFormOpen && (
                    <button
                      type="button"
                      onClick={() => openAssignForm(ev.id)}
                      className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--accent)] px-4 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
                    >
                      <PlusIcon className="h-3.5 w-3.5" />
                      {tVisits('assignVisitor')}
                    </button>
                  )}
                </div>

                {/* Assigned Visitors Rows */}
                {list.length > 0 && (
                  <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]">
                    {list.map((assignment) => {
                      const badge = statusPillClasses(assignment.status);
                      return (
                        <div key={assignment.id} className="p-3.5 space-y-2.5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-[var(--ink)]">
                                  {assignment.assignee_name}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.pill}`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                                  {statusLabels[assignment.status]}
                                </span>
                                {assignment.reminder_sent_at && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-medium text-[var(--muted)]">
                                    <CheckIcon className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                    {tVisits('remindedAt', {
                                      time: formatTimestamp(
                                        assignment.reminder_sent_at,
                                        'en',
                                      ),
                                    })}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--muted)]">
                                {assignment.assignee_phone && (
                                  <span className="inline-flex items-center gap-1">
                                    <PhoneIcon className="h-3 w-3" />
                                    {assignment.assignee_phone}
                                  </span>
                                )}
                                {assignment.assignee_profile?.email && (
                                  <span>{assignment.assignee_profile.email}</span>
                                )}
                              </div>

                              {assignment.notes && (
                                <p className="text-xs leading-relaxed text-[var(--muted)]">
                                  {assignment.notes}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleWhatsAppRemind(ev, assignment)}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[var(--accent)] px-3.5 text-xs font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90 disabled:opacity-50"
                            >
                              <span>{tVisits('whatsAppReminder')} ↗</span>
                            </button>

                            <a
                              href={`/api/visits/${assignment.id}/ics`}
                              download
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)]"
                            >
                              <DownloadIcon className="h-3.5 w-3.5" />
                              {tVisits('phoneAlarmIcs')}
                            </a>

                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleDelete(assignment.id)}
                              className="ml-auto inline-flex min-h-[38px] items-center rounded-full border border-rose-500/25 px-3.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-500/10 disabled:opacity-50 dark:text-rose-300"
                            >
                              {tVisits('removeAssignment')}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Inline Expandable Assign Visitor Form */}
                {isFormOpen && (
                  <form
                    onSubmit={(e) => handleCreateAssignment(e, ev.id)}
                    className="rounded-xl border border-[var(--accent)] bg-[var(--surface-muted)] p-4 space-y-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--ink)]">
                        {tVisits('assignVisitor')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setOpenAssignEventId(null)}
                        aria-label={tCommon('close')}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]"
                      >
                        <XIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1 sm:col-span-2">
                        <label
                          htmlFor={`select-member-${ev.id}`}
                          className="block text-xs font-medium text-[var(--ink)]"
                        >
                          {tVisits('selectTeamMember')}
                        </label>
                        <select
                          id={`select-member-${ev.id}`}
                          value={selectedProfileId}
                          onChange={(e) => handleProfileSelect(e.target.value)}
                          className={inputBase}
                        >
                          <option value="">{tVisits('guestVisitorOption')}</option>
                          {activeTeamProfiles.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.full_name} ({p.email})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`visitor-name-${ev.id}`}
                          className="block text-xs font-medium text-[var(--ink)]"
                        >
                          {tVisits('assigneeName')}
                        </label>
                        <input
                          id={`visitor-name-${ev.id}`}
                          type="text"
                          required
                          maxLength={120}
                          value={assigneeName}
                          onChange={(e) => setAssigneeName(e.target.value)}
                          placeholder={tVisits('assigneeNamePlaceholder')}
                          className={inputBase}
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`visitor-phone-${ev.id}`}
                          className="block text-xs font-medium text-[var(--ink)]"
                        >
                          {tVisits('assigneePhone')}{' '}
                          <span className="font-normal text-[var(--muted)]">
                            ({tCommon('optional')})
                          </span>
                        </label>
                        <input
                          id={`visitor-phone-${ev.id}`}
                          type="tel"
                          maxLength={25}
                          value={assigneePhone}
                          onChange={(e) => setAssigneePhone(e.target.value)}
                          placeholder={tVisits('assigneePhonePlaceholder')}
                          className={inputBase}
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <label
                          htmlFor={`visitor-notes-${ev.id}`}
                          className="block text-xs font-medium text-[var(--ink)]"
                        >
                          {tVisits('notesLabel')}{' '}
                          <span className="font-normal text-[var(--muted)]">
                            ({tCommon('optional')})
                          </span>
                        </label>
                        <input
                          id={`visitor-notes-${ev.id}`}
                          type="text"
                          maxLength={400}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder={tVisits('notesPlaceholder')}
                          className={inputBase}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setOpenAssignEventId(null)}
                        className="min-h-[40px] rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)]"
                      >
                        {tCommon('cancel')}
                      </button>
                      <button
                        type="submit"
                        disabled={isPending}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 text-xs font-medium text-[var(--accent-ink)] hover:opacity-90 disabled:opacity-50"
                      >
                        <CheckIcon className="h-3.5 w-3.5" />
                        {isPending ? tCommon('saving') : tVisits('addAssignment')}
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
