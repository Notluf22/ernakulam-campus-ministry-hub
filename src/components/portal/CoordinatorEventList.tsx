'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState, useTransition } from 'react';
import { cancelEventAction } from '@/app/actions';
import {
  AlertIcon,
  ClockIcon,
  CopyIcon,
  MapPinIcon,
  RepeatIcon,
} from '@/components/Icons';
import { formatEventDate, formatTimeRange } from '@/lib/dates';
import {
  getLocalizedCampusName,
  getLocalizedTitle,
  type Campus,
  type EventStatus,
  type EventWithCampus,
} from '@/lib/types';

export interface CoordinatorEventListProps {
  events: EventWithCampus[];
  managedCampuses: Campus[];
}

type StatusFilter = 'all' | EventStatus;

function statusPillClasses(status: EventStatus): { pill: string; dot: string } {
  switch (status) {
    case 'pending':
      return {
        pill: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300',
        dot: 'bg-amber-500',
      };
    case 'approved':
      return {
        pill: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        dot: 'bg-emerald-500',
      };
    case 'rejected':
      return {
        pill: 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300',
        dot: 'bg-rose-500',
      };
    case 'cancelled':
      return {
        pill: 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]',
        dot: 'bg-rose-500',
      };
  }
}

export function CoordinatorEventList({
  events,
  managedCampuses,
}: CoordinatorEventListProps) {
  const router = useRouter();
  const tCoord = useTranslations('coordinator');
  const tEvents = useTranslations('events');
  const tCommon = useTranslations('common');

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [campusFilter, setCampusFilter] = useState<string>('all');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  const statusLabels: Record<EventStatus, string> = {
    pending: tEvents('statusPending'),
    approved: tEvents('statusApproved'),
    rejected: tEvents('statusRejected'),
    cancelled: tEvents('statusCancelled'),
  };

  const campusFiltered = useMemo(() => {
    if (campusFilter === 'all') return events;
    return events.filter((ev) => ev.campus_id === campusFilter);
  }, [events, campusFilter]);

  const counts = useMemo(() => {
    const map: Record<StatusFilter, number> = {
      all: campusFiltered.length,
      pending: 0,
      approved: 0,
      rejected: 0,
      cancelled: 0,
    };
    for (const ev of campusFiltered) {
      map[ev.status] += 1;
    }
    return map;
  }, [campusFiltered]);

  const groupedSections = useMemo(() => {
    const order: EventStatus[] = ['pending', 'rejected', 'approved', 'cancelled'];
    const activeStatuses = statusFilter === 'all' ? order : [statusFilter];

    return activeStatuses
      .map((st) => ({
        status: st,
        items: campusFiltered.filter((ev) => ev.status === st),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [campusFiltered, statusFilter]);

  function handleCancel(eventId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await cancelEventAction(eventId);
      setConfirmCancelId(null);
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Failed to cancel event.' });
        return;
      }
      setFeedback({ type: 'ok', text: tCoord('cancelSuccess') });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Feedback Toast */}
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

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: tCommon('viewAll') },
              { id: 'pending', label: tEvents('statusPending') },
              { id: 'approved', label: tEvents('statusApproved') },
              { id: 'rejected', label: tEvents('statusRejected') },
              { id: 'cancelled', label: tEvents('statusCancelled') },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`text-[11px] tabular-nums ${active ? 'opacity-80' : ''}`}>
                  {counts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        {managedCampuses.length > 1 && (
          <select
            aria-label={tCoord('formCampus')}
            value={campusFilter}
            onChange={(e) => setCampusFilter(e.target.value)}
            className="min-h-[42px] w-full rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none sm:w-auto"
          >
            <option value="all">{tEvents('allCampuses')}</option>
            {managedCampuses.map((c) => (
              <option key={c.id} value={c.id}>
                {getLocalizedCampusName(c, 'en')}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Grouped Event Cards */}
      {groupedSections.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-10 text-center space-y-2">
          <p className="text-base font-semibold text-[var(--ink)]">
            {tEvents('noEventsTitle')}
          </p>
          <p className="text-sm text-[var(--muted)]">{tEvents('noEventsBody')}</p>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedSections.map((section) => (
            <section key={section.status} className="space-y-3">
              <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
                {statusLabels[section.status]} · {String(section.items.length).padStart(2, '0')}
              </h2>

              <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
                {section.items.map((ev) => {
                  const badge = statusPillClasses(ev.status);
                  return (
                    <article key={ev.id} className="p-5 space-y-3.5">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.pill}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                              {statusLabels[ev.status]}
                            </span>
                            {ev.visibility === 'core_team' && (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                                {tEvents('privateBadge')}
                              </span>
                            )}
                            {ev.campus && (
                              <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink)]">
                                {ev.campus.short_name}
                              </span>
                            )}
                            {ev.recurrence_rule !== 'none' && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)]">
                                <RepeatIcon className="h-3 w-3" />
                                {ev.recurrence_rule === 'weekly'
                                  ? tEvents('recurrenceWeekly')
                                  : tEvents('recurrenceMonthly')}
                              </span>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <h3
                              className={`text-lg font-semibold tracking-tight text-[var(--ink)] ${
                                ev.status === 'cancelled' ? 'line-through opacity-60' : ''
                              }`}
                            >
                              {getLocalizedTitle(ev, 'en')}
                            </h3>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                              <span className="inline-flex items-center gap-1.5">
                                <ClockIcon className="h-3.5 w-3.5" />
                                {formatEventDate(ev.event_date, 'en')} ·{' '}
                                {formatTimeRange(ev.start_time, ev.end_time, 'en')}
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <MapPinIcon className="h-3.5 w-3.5" />
                                {ev.venue}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Poster Thumbnail Preview */}
                        {ev.poster_url && (
                          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={ev.poster_url}
                              alt={tEvents('posterAlt')}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        )}
                      </div>

                      {/* Rejection Reason Banner */}
                      {ev.status === 'rejected' && ev.rejection_reason && (
                        <div className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                          <div>
                            <span className="font-semibold">
                              {tCoord('rejectionReasonLabel')}:{' '}
                            </span>
                            <span>{ev.rejection_reason}</span>
                          </div>
                        </div>
                      )}

                      {/* Inline Cancel Confirmation */}
                      {confirmCancelId === ev.id ? (
                        <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3.5 space-y-3">
                          <p className="text-xs font-medium text-[var(--ink)]">
                            {tCoord('cancelConfirm')}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleCancel(ev.id)}
                              className="inline-flex min-h-[40px] items-center rounded-full bg-rose-600 px-4 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              {tCommon('confirm')}
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => setConfirmCancelId(null)}
                              className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)]"
                            >
                              {tCommon('back')}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Link
                            href={`/coordinator/edit/${ev.id}`}
                            className="inline-flex min-h-[40px] items-center rounded-full bg-[var(--accent)] px-4 text-xs font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90"
                          >
                            {tCommon('edit')}
                          </Link>
                          <Link
                            href={`/coordinator/new?duplicate=${ev.id}`}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)]"
                          >
                            <CopyIcon className="h-3.5 w-3.5" />
                            {tCoord('duplicatePrevious')}
                          </Link>
                          <Link
                            href={`/events/${ev.id}`}
                            className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
                          >
                            {tEvents('viewDetails')} ↗
                          </Link>
                          {ev.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(ev.id)}
                              className="ml-auto inline-flex min-h-[40px] items-center rounded-full px-3.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-500/10 dark:text-rose-300"
                            >
                              {tCoord('cancelEvent')}
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
