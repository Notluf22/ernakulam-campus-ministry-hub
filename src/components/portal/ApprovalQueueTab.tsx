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
      <h2 className="display text-[clamp(36px,4.4vw,56px)]">
        {tAdmin('pendingQueue')}{' '}<span className="text-[var(--red)]">{String(pendingEvents.length).padStart(2, '0')}</span>
      </h2>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 text-sm font-medium border-t border-[var(--ink)] ${
            feedback.type === 'ok'
              ? 'border-[var(--ink)] text-[var(--ink)]'
              : 'border-[var(--red)] text-[var(--red)]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {pendingEvents.length === 0 ? (
        <div className="bg-[var(--surface-muted)] p-10 text-center space-y-3">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[var(--ink)] text-[var(--ink)]">
            <CheckIcon className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-[var(--ink)]">
            {tAdmin('noPendingEvents')}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)] border-y border-[var(--ink)]">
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
              <article key={ev.id} className="py-5 space-y-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[var(--red)] text-[13px] font-semibold">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--red)]" />
                    {typeLabel}
                  </span>
                  {ev.visibility === 'core_team' && (
                    <span className="inline-flex items-center gap-1.5 text-[var(--ink)] text-[13px] font-semibold">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink)]" />
                      {tEvents('privateBadge')}
                    </span>
                  )}
                  {ev.campus && (
                    <span className="inline-flex text-[var(--ink)] items-center text-[13px] font-semibold">
                      {getLocalizedCampusName(ev.campus, 'en')}
                    </span>
                  )}
                  {ev.recurrence_group_id && seriesCount > 1 && (
                    <span className="inline-flex items-center gap-1 text-[var(--ink)] text-[13px] font-semibold">
                      <RepeatIcon className="h-3 w-3" />
                      {seriesCount}×{' '}
                      {ev.recurrence_rule === 'weekly'
                        ? tEvents('recurrenceWeekly')
                        : tEvents('recurrenceMonthly')}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <h3 className="display text-[26px] leading-[0.95] sm:text-[30px]">
                    {getLocalizedTitle(ev, 'en')}
                  </h3>
                  {desc && (
                    <p className="text-sm leading-relaxed text-[var(--muted)] line-clamp-3">
                      {desc}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-[var(--muted)]">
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
                  <p className="text-[13px] text-[var(--muted)]">
                    {tAdmin('auditActor')}:{' '}
                    <span className="font-medium text-[var(--ink)]">
                      {submitter.full_name}
                    </span>{' '}
                    ({submitter.email})
                  </p>
                )}

                {ev.poster_url && (
                  <div className="overflow-hidden bg-[var(--surface-muted)]">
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
                  <div className="space-y-3 border-[var(--red)] py-4 border-t">
                    <label
                      htmlFor={`reject-reason-${ev.id}`}
                      className="block text-sm font-medium text-[var(--red)]"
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
                      className="w-full px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--red)] focus:outline-none border-t border-[var(--ink)]"
                    />
                    {reasonError && (
                      <p className="text-sm font-medium text-[var(--red)]">
                        {reasonError}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRejectSubmit(ev.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--red)] px-4 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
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
                        className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--ink)] bg-transparent px-4 text-sm font-medium text-[var(--ink)]"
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
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      <CheckIcon className="h-3.5 w-3.5" />
                      {tAdmin('approve')}
                    </button>

                    {ev.recurrence_group_id && seriesCount > 1 && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleApproveSeries(ev.recurrence_group_id!)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[var(--accent)] px-4 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] disabled:opacity-50"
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
                      className="inline-flex min-h-[42px] items-center gap-1 rounded-full border border-[var(--red)] px-4 text-sm font-medium text-[var(--red)] transition-colors hover:bg-[var(--surface-muted)]"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                      {tAdmin('reject')}
                    </button>

                    <Link
                      href={`/coordinator/edit/${ev.id}`}
                      className="ml-auto inline-flex min-h-[42px] items-center rounded-full border border-[var(--ink)] px-3.5 text-sm font-medium text-[var(--muted)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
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
