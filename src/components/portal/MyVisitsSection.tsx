'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState, useTransition } from 'react';
import { respondToVisitAssignmentAction } from '@/app/actions';
import {
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  DownloadIcon,
  MapPinIcon,
  XIcon,
} from '@/components/Icons';
import { formatEventDate, formatTimeRange, getTodayIST } from '@/lib/dates';
import { buildGoogleCalendarVisitUrl } from '@/lib/share';
import {
  getLocalizedCampusName,
  getLocalizedTitle,
  type EventVisitAssignmentWithEvent,
  type VisitAssignmentStatus,
} from '@/lib/types';

export interface MyVisitsSectionProps {
  assignments: EventVisitAssignmentWithEvent[];
}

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

export function MyVisitsSection({ assignments }: MyVisitsSectionProps) {
  const router = useRouter();
  const tVisits = useTranslations('visits');
  const tEvents = useTranslations('events');

  const todayIst = useMemo(() => getTodayIST(), []);
  const [notesById, setNotesById] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const a of assignments) {
      init[a.id] = a.notes ?? '';
    }
    return init;
  });
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  const upcomingAssignments = useMemo(
    () =>
      assignments.filter(
        (a) =>
          a.event &&
          a.event.status !== 'cancelled' &&
          a.event.event_date >= todayIst,
      ),
    [assignments, todayIst],
  );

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

  function handleRespond(
    id: string,
    status: 'confirmed' | 'declined' | 'completed',
  ) {
    setFeedback(null);
    const noteText = (notesById[id] ?? '').trim();
    startTransition(async () => {
      const res = await respondToVisitAssignmentAction({
        id,
        status,
        notes: noteText || null,
      });
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Failed to save response.' });
        return;
      }
      setFeedback({ type: 'ok', text: tVisits('responseSaved') });
      router.refresh();
    });
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[var(--border)] pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-[var(--ink)]" />
            <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
              {tVisits('myVisitsTitle')} ·{' '}
              {String(upcomingAssignments.length).padStart(2, '0')}
            </h2>
          </div>
          <p className="text-xs text-[var(--muted)]">{tVisits('myVisitsSubtitle')}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-indigo-700 dark:text-indigo-300">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
          {tVisits('privateBadge')}
        </span>
      </div>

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

      {upcomingAssignments.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-6 text-center text-sm text-[var(--muted)]">
          {tVisits('myVisitsEmpty')}
        </div>
      ) : (
        <div className="space-y-4">
          {upcomingAssignments.map((assignment) => {
            const ev = assignment.event!;
            const badge = statusPillClasses(assignment.status);
            const days = computeDaysUntil(ev.event_date, todayIst);
            const mapsUrl = ev.maps_url || ev.campus?.maps_url || null;
            const gcalUrl = buildGoogleCalendarVisitUrl(ev, assignment);

            return (
              <article
                key={assignment.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        days <= 1
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink)]'
                      }`}
                    >
                      {getCountdownLabel(ev.event_date)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.pill}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                      {statusLabels[assignment.status]}
                    </span>
                    {ev.campus && (
                      <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)]">
                        {ev.campus.code}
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

                {/* Optional Response Note */}
                <div className="space-y-1">
                  <label
                    htmlFor={`visit-note-${assignment.id}`}
                    className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--muted)]"
                  >
                    {tVisits('notesLabel')}
                  </label>
                  <input
                    id={`visit-note-${assignment.id}`}
                    type="text"
                    maxLength={400}
                    value={notesById[assignment.id] ?? ''}
                    onChange={(e) =>
                      setNotesById((prev) => ({
                        ...prev,
                        [assignment.id]: e.target.value,
                      }))
                    }
                    placeholder={tVisits('notesPlaceholder')}
                    className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/70 focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none"
                  />
                </div>

                {/* 1-Tap Response Pills */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleRespond(assignment.id, 'confirmed')}
                    className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-4 text-xs font-medium transition-opacity disabled:opacity-50 ${
                      assignment.status === 'confirmed'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] hover:opacity-90'
                    }`}
                  >
                    <CheckIcon className="h-3.5 w-3.5" />
                    {tVisits('confirmVisit')}
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleRespond(assignment.id, 'declined')}
                    className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-4 text-xs font-medium transition-colors disabled:opacity-50 ${
                      assignment.status === 'declined'
                        ? 'border-rose-600 bg-rose-600 text-white'
                        : 'border-rose-500/30 text-rose-700 hover:bg-rose-500/10 dark:text-rose-300'
                    }`}
                  >
                    <XIcon className="h-3.5 w-3.5" />
                    {tVisits('declineVisit')}
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleRespond(assignment.id, 'completed')}
                    className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-4 text-xs font-medium transition-colors disabled:opacity-50 ${
                      assignment.status === 'completed'
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {tVisits('markVisited')}
                  </button>
                </div>

                {/* Calendar Alarm, Google Calendar & Maps Footer */}
                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3.5">
                  <a
                    href={`/api/visits/${assignment.id}/ics`}
                    download
                    title={tVisits('phoneAlarmHint')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
                  >
                    <DownloadIcon className="h-3.5 w-3.5" />
                    {tVisits('phoneAlarmIcs')}
                  </a>

                  <a
                    href={gcalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
                  >
                    {tVisits('googleCalendar')} ↗
                  </a>

                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
                    >
                      {tEvents('getDirections')} ↗
                    </a>
                  )}

                  <span className="ml-auto text-[11px] text-[var(--muted)]">
                    {tVisits('phoneAlarmHint')}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
