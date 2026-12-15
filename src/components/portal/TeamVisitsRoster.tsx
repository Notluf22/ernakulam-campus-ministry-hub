'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState, useTransition } from 'react';
import {
  markVisitReminderSentAction,
  respondToVisitAssignmentAction,
} from '@/app/actions';
import {
  CheckIcon,
  ClockIcon,
  DownloadIcon,
  MapPinIcon,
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
  type EventVisitAssignmentWithEvent,
  type EventWithCampus,
  type VisitAssignmentStatus,
} from '@/lib/types';

export interface TeamVisitsRosterProps {
  upcomingEvents: EventWithCampus[];
  visitAssignments: EventVisitAssignmentWithEvent[];
  currentUserId: string;
  isAdmin: boolean;
  siteUrl: string;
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

export function TeamVisitsRoster({
  upcomingEvents,
  visitAssignments,
  currentUserId,
  isAdmin,
  siteUrl,
}: TeamVisitsRosterProps) {
  const router = useRouter();
  const tVisits = useTranslations('visits');
  const tAdmin = useTranslations('admin');

  const todayIst = useMemo(() => getTodayIST(), []);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  const assignmentsByEvent = useMemo(() => {
    const map = new Map<string, EventVisitAssignmentWithEvent[]>();
    for (const a of visitAssignments) {
      const list = map.get(a.event_id) ?? [];
      list.push(a);
      map.set(a.event_id, list);
    }
    return map;
  }, [visitAssignments]);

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

  function handleRespond(id: string, status: 'confirmed' | 'declined') {
    setFeedback(null);
    startTransition(async () => {
      const res = await respondToVisitAssignmentAction({ id, status });
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Failed to save response.' });
        return;
      }
      setFeedback({ type: 'ok', text: tVisits('responseSaved') });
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

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
              {tVisits('rosterTitle')} · {String(upcomingEvents.length).padStart(2, '0')}
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
              {tVisits('privateBadge')}
            </span>
          </div>
          <p className="text-xs text-[var(--muted)]">{tVisits('rosterSubtitle')}</p>
        </div>

        {isAdmin && (
          <Link
            href="/admin"
            className="inline-flex min-h-[38px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
          >
            {tVisits('assignVisitor')} · {tAdmin('tabVisits')} ↗
          </Link>
        )}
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

      {upcomingEvents.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-8 text-center text-sm text-[var(--muted)]">
          {tVisits('rosterEmpty')}
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          {upcomingEvents.map((ev) => {
            const list = assignmentsByEvent.get(ev.id) ?? [];
            const activeCount = list.filter((a) => a.status !== 'declined').length;
            const days = computeDaysUntil(ev.event_date, todayIst);

            return (
              <article key={ev.id} className="p-5 space-y-3.5">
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

                <div className="space-y-1">
                  <h3 className="text-base font-semibold tracking-tight text-[var(--ink)]">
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

                {list.length > 0 && (
                  <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]">
                    {list.map((assignment) => {
                      const badge = statusPillClasses(assignment.status);
                      const isMine = assignment.assignee_profile_id === currentUserId;

                      return (
                        <div key={assignment.id} className="p-3.5 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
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
                                <span className="text-[11px] text-[var(--muted)]">
                                  {tVisits('remindedAt', {
                                    time: formatTimestamp(
                                      assignment.reminder_sent_at,
                                      'en',
                                    ),
                                  })}
                                </span>
                              )}
                            </div>
                          </div>

                          {assignment.notes && (
                            <p className="text-xs leading-relaxed text-[var(--muted)]">
                              {assignment.notes}
                            </p>
                          )}

                          {(isMine || isAdmin) && (
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              {isMine && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() =>
                                      handleRespond(assignment.id, 'confirmed')
                                    }
                                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[var(--accent)] px-3.5 text-xs font-medium text-[var(--accent-ink)] hover:opacity-90 disabled:opacity-50"
                                  >
                                    <CheckIcon className="h-3.5 w-3.5" />
                                    {tVisits('confirmVisit')}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() =>
                                      handleRespond(assignment.id, 'declined')
                                    }
                                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-rose-500/30 px-3.5 text-xs font-medium text-rose-700 hover:bg-rose-500/10 disabled:opacity-50 dark:text-rose-300"
                                  >
                                    <XIcon className="h-3.5 w-3.5" />
                                    {tVisits('declineVisit')}
                                  </button>
                                  <a
                                    href={`/api/visits/${assignment.id}/ics`}
                                    download
                                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--accent)]"
                                  >
                                    <DownloadIcon className="h-3.5 w-3.5" />
                                    {tVisits('phoneAlarmIcs')}
                                  </a>
                                </>
                              )}

                              {isAdmin && (
                                <button
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => handleWhatsAppRemind(ev, assignment)}
                                  className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[var(--accent)] px-3.5 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] disabled:opacity-50"
                                >
                                  {tVisits('whatsAppReminder')} ↗
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
