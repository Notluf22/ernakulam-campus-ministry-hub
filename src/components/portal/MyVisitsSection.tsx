'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { getDateParts } from '@/components/public/EventCard';
import { useMemo, useState, useTransition } from 'react';
import { respondToVisitAssignmentAction } from '@/app/actions';
import {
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
    <section aria-labelledby="my-visits-title">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 id="my-visits-title" className="display text-[clamp(36px,4.4vw,60px)]">
          {tVisits('myVisitsTitle')}{' '}
          <span className="text-[var(--red)]">{String(upcomingAssignments.length).padStart(2, '0')}</span>
        </h2>
        <p className="pb-2 text-[15px] font-semibold text-[var(--muted)]">
          <span className="text-[var(--red)]">{'//'}</span> {tVisits('privateBadge')}
        </p>
      </div>
      <p className="mt-1 max-w-[56ch] text-[15px] text-[var(--muted)]">{tVisits('myVisitsSubtitle')}</p>

      <p role="status" aria-live="polite" className="text-[15px] font-semibold empty:hidden">
        {feedback ? (
          <span className={feedback.type === 'err' ? 'mt-3 block text-[var(--red)]' : 'mt-3 block'}>
            {feedback.type === 'ok' && <span className="text-[var(--red)]">{'// '}</span>}
            {feedback.text}
          </span>
        ) : null}
      </p>

      {upcomingAssignments.length === 0 ? (
        <p className="mt-4 border-t border-[var(--ink)] pt-5 text-[15px] text-[var(--muted)]">
          {tVisits('myVisitsEmpty')}
        </p>
      ) : (
        <ul className="m-0 mt-4 list-none border-t border-[var(--ink)] p-0">
          {upcomingAssignments.map((assignment) => {
            const ev = assignment.event!;
            const days = computeDaysUntil(ev.event_date, todayIst);
            const mapsUrl = ev.maps_url || ev.campus?.maps_url || null;
            const gcalUrl = buildGoogleCalendarVisitUrl(ev, assignment);
            const d = getDateParts(ev.event_date);
            const answered = assignment.status !== 'assigned';

            return (
              <li key={assignment.id} className="grid grid-cols-[64px_1fr] gap-x-4 border-b border-[var(--border)] py-6 sm:grid-cols-[88px_1fr]">
                <div className="flex flex-col">
                  <span className="display text-[48px] leading-[0.9] sm:text-[60px]">{d.day}</span>
                  <span className="text-xs font-semibold text-[var(--muted)]">
                    {d.weekday} {d.month}
                  </span>
                </div>

                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    <span className={days <= 1 ? 'text-[var(--red)]' : 'text-[var(--muted)]'}>
                      {getCountdownLabel(ev.event_date)}
                    </span>
                    <span className="text-[var(--red)]">{' // '}</span>
                    <span className={answered ? '' : 'text-[var(--red)]'}>{statusLabels[assignment.status]}</span>
                  </p>
                  <h3 className="display mt-1 text-[26px] leading-[0.95] sm:text-[32px]">
                    {getLocalizedTitle(ev, 'en')}
                  </h3>
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-[var(--muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <ClockIcon className="h-3.5 w-3.5" />
                      {formatEventDate(ev.event_date, 'en')}, {formatTimeRange(ev.start_time, ev.end_time, 'en')}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPinIcon className="h-3.5 w-3.5" />
                      {ev.venue}
                      {ev.campus ? `, ${getLocalizedCampusName(ev.campus, 'en')}` : ''}
                    </span>
                  </p>

                  <label htmlFor={`visit-note-${assignment.id}`} className="mt-5 block text-sm font-bold">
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
                    className="mt-1 min-h-[44px] w-full border-0 border-b border-[var(--ink)] bg-transparent text-[15px] placeholder:text-[var(--muted)] focus:border-[var(--red)] focus:outline-none"
                  />

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={isPending}
                      aria-pressed={assignment.status === 'confirmed'}
                      onClick={() => handleRespond(assignment.id, 'confirmed')}
                      className={assignment.status === 'confirmed' ? 'btn' : 'btn btn-ghost'}
                    >
                      <CheckIcon className="h-4 w-4" />
                      {tVisits('confirmVisit')}
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      aria-pressed={assignment.status === 'declined'}
                      onClick={() => handleRespond(assignment.id, 'declined')}
                      className={assignment.status === 'declined' ? 'btn' : 'btn btn-ghost'}
                    >
                      <XIcon className="h-4 w-4" />
                      {tVisits('declineVisit')}
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      aria-pressed={assignment.status === 'completed'}
                      onClick={() => handleRespond(assignment.id, 'completed')}
                      className="link"
                    >
                      {tVisits('markVisited')}
                    </button>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                    <a href={`/api/visits/${assignment.id}/ics`} download title={tVisits('phoneAlarmHint')} className="link">
                      <DownloadIcon className="h-3.5 w-3.5" />
                      {tVisits('phoneAlarmIcs')}
                    </a>
                    <a href={gcalUrl} target="_blank" rel="noopener noreferrer" className="link">
                      {tVisits('googleCalendar')} <span aria-hidden="true">↗</span>
                    </a>
                    {mapsUrl && (
                      <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="link">
                        {tEvents('getDirections')} <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
