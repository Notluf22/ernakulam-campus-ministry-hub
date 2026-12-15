'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState, useTransition } from 'react';
import {
  approveEventAction,
  approveSeriesAction,
  rejectEventAction,
} from '@/app/actions';
import {
  CheckIcon,
  ClockIcon,
  MapPinIcon,
  RepeatIcon,
  XIcon,
} from '@/components/Icons';
import { formatEventDate, formatTimeRange } from '@/lib/dates';
import {
  getLocalizedCampusName,
  getLocalizedDescription,
  getLocalizedTitle,
  type EventWithCampus,
  type ProfileWithCampuses,
} from '@/lib/types';

export interface ApprovalQueueTabProps {
  pendingEvents: EventWithCampus[];
  profiles: ProfileWithCampuses[];
}

export function ApprovalQueueTab({
  pendingEvents,
  profiles,
}: ApprovalQueueTabProps) {
  const router = useRouter();
  const tAdmin = useTranslations('admin');
  const tEvents = useTranslations('events');
  const tCommon = useTranslations('common');

  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  const submitterMap = useMemo(() => {
    const map = new Map<string, ProfileWithCampuses>();
    for (const p of profiles) map.set(p.id, p);
    return map;
  }, [profiles]);

  const seriesCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of pendingEvents) {
      if (ev.recurrence_group_id) {
        counts.set(
          ev.recurrence_group_id,
          (counts.get(ev.recurrence_group_id) ?? 0) + 1,
        );
      }
    }
    return counts;
  }, [pendingEvents]);

  function handleApprove(eventId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await approveEventAction(eventId);
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Approval failed.' });
        return;
      }
      setFeedback({ type: 'ok', text: `${tEvents('statusApproved')} ✓` });
      router.refresh();
    });
  }

  function handleApproveSeries(groupId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await approveSeriesAction(groupId);
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Series approval failed.' });
        return;
      }
      const n = res.data?.approvedCount ?? 0;
      setFeedback({
        type: 'ok',
        text: `${tAdmin('approveSeries')} (${n}) ✓`,
      });
      router.refresh();
    });
  }

  function handleRejectSubmit(eventId: string) {
    const trimmed = rejectReason.trim();
    if (trimmed.length < 3) {
      setReasonError(tAdmin('rejectReasonRequired'));
      return;
    }
    setReasonError(null);
    setFeedback(null);

    startTransition(async () => {
      const res = await rejectEventAction(eventId, trimmed);
      if (!res.ok) {
        setReasonError(res.error || tAdmin('rejectReasonRequired'));
        return;
      }
      setRejectingId(null);
      setRejectReason('');
      setFeedback({ type: 'ok', text: `${tEvents('statusRejected')} ✓` });
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
        {tAdmin('pendingQueue')} · {String(pendingEvents.length).padStart(2, '0')}
      </h2>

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

      {pendingEvents.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-10 text-center space-y-3">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <CheckIcon className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-[var(--ink)]">
            {tAdmin('noPendingEvents')}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          {pendingEvents.map((ev) => {
            const seriesCount = ev.recurrence_group_id
              ? seriesCounts.get(ev.recurrence_group_id) ?? 1
              : 0;
            const submitter = ev.created_by ? submitterMap.get(ev.created_by) : null;
            const desc = getLocalizedDescription(ev, 'en');
            const isRejectOpen = rejectingId === ev.id;

            const typeLabel =
              ev.event_type === 'core_team_meeting'
                ? tEvents('typeCoreTeamMeeting')
                : ev.event_type === 'celebration'
                  ? tEvents('typeCelebration')
                  : tEvents('typeGathering');

            return (
              <article key={ev.id} className="p-5 space-y-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    {typeLabel}
                  </span>
                  {ev.visibility === 'core_team' && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                      {tEvents('privateBadge')}
                    </span>
                  )}
                  {ev.campus && (
                    <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink)]">
                      {getLocalizedCampusName(ev.campus, 'en')}
                    </span>
                  )}
                  {ev.recurrence_group_id && seriesCount > 1 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink)]">
                      <RepeatIcon className="h-3 w-3" />
                      {seriesCount}×{' '}
                      {ev.recurrence_rule === 'weekly'
                        ? tEvents('recurrenceWeekly')
                        : tEvents('recurrenceMonthly')}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <h3 className="text-lg font-semibold tracking-tight text-[var(--ink)]">
                    {getLocalizedTitle(ev, 'en')}
                  </h3>
                  {desc && (
                    <p className="text-xs leading-relaxed text-[var(--muted)] line-clamp-3">
                      {desc}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--muted)]">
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
                  </span>
                </div>

                {submitter && (
                  <p className="text-[11px] text-[var(--muted)]">
                    {tAdmin('auditActor')}:{' '}
                    <span className="font-medium text-[var(--ink)]">
                      {submitter.full_name}
                    </span>{' '}
                    ({submitter.email})
                  </p>
                )}

                {ev.poster_url && (
                  <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ev.poster_url}
                      alt={tEvents('posterAlt')}
                      className="max-h-48 w-full object-contain"
                    />
                  </div>
                )}

                {/* Inline Rejection Drawer */}
                {isRejectOpen ? (
                  <div className="space-y-3 rounded-xl border border-rose-500/25 bg-rose-500/5 p-4">
                    <label
                      htmlFor={`reject-reason-${ev.id}`}
                      className="block text-xs font-medium text-rose-700 dark:text-rose-300"
                    >
                      {tAdmin('reject')} ({tCommon('required')})
                    </label>
                    <textarea
                      id={`reject-reason-${ev.id}`}
                      rows={2}
                      value={rejectReason}
                      onChange={(e) => {
                        setRejectReason(e.target.value);
                        if (reasonError) setReasonError(null);
                      }}
                      placeholder={tAdmin('rejectReasonPlaceholder')}
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                    />
                    {reasonError && (
                      <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
                        {reasonError}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRejectSubmit(ev.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-rose-600 px-4 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        <XIcon className="h-3.5 w-3.5" />
                        {tAdmin('reject')}
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          setRejectingId(null);
                          setRejectReason('');
                          setReasonError(null);
                        }}
                        className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)]"
                      >
                        {tCommon('cancel')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleApprove(ev.id)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-xs font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      <CheckIcon className="h-3.5 w-3.5" />
                      {tAdmin('approve')}
                    </button>

                    {ev.recurrence_group_id && seriesCount > 1 && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleApproveSeries(ev.recurrence_group_id!)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[var(--accent)] px-4 text-xs font-medium text-[var(--ink)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] disabled:opacity-50"
                      >
                        <RepeatIcon className="h-3.5 w-3.5" />
                        {tAdmin('approveSeries')} ({seriesCount})
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        setRejectingId(ev.id);
                        setRejectReason('');
                        setReasonError(null);
                      }}
                      className="inline-flex min-h-[42px] items-center gap-1 rounded-full border border-rose-500/30 px-4 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-500/10 dark:text-rose-300"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                      {tAdmin('reject')}
                    </button>

                    <Link
                      href={`/coordinator/edit/${ev.id}`}
                      className="ml-auto inline-flex min-h-[42px] items-center rounded-full border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
                    >
                      {tCommon('edit')}
                    </Link>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
