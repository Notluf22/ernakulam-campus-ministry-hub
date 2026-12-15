'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState, useTransition } from 'react';
import {
  approveEventAction,
  cancelEventAction,
  deleteEventAction,
} from '@/app/actions';
import {
  CheckIcon,
  ClockIcon,
  MapPinIcon,
  PlusIcon,
  SearchIcon,
} from '@/components/Icons';
import { formatEventDate, formatTimeRange } from '@/lib/dates';
import {
  getLocalizedCampusName,
  getLocalizedTitle,
  type Campus,
  type EventStatus,
  type EventType,
  type EventWithCampus,
} from '@/lib/types';

export interface AdminEventsTabProps {
  events: EventWithCampus[];
  campuses: Campus[];
}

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

export function AdminEventsTab({ events, campuses }: AdminEventsTabProps) {
  const router = useRouter();
  const tAdmin = useTranslations('admin');
  const tEvents = useTranslations('events');
  const tCoord = useTranslations('coordinator');
  const tCommon = useTranslations('common');

  const [statusFilter, setStatusFilter] = useState<'all' | EventStatus>('all');
  const [campusFilter, setCampusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | EventType>('all');
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
      if (campusFilter !== 'all' && ev.campus_id !== campusFilter) return false;
      if (typeFilter !== 'all' && ev.event_type !== typeFilter) return false;
      if (q) {
        const hay = [
          ev.title_en,
          ev.venue,
          ev.campus?.name_en,
          ev.campus?.short_name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, statusFilter, campusFilter, typeFilter, search]);

  function runAction(fn: () => Promise<{ ok: boolean; error?: string }>, okText: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await fn();
      setConfirmDeleteId(null);
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Action failed.' });
        return;
      }
      setFeedback({ type: 'ok', text: okText });
      router.refresh();
    });
  }

  const selectClass =
    'min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)] tabular-nums">
          {tEvents('title')} · {String(filtered.length).padStart(2, '0')} /{' '}
          {String(events.length).padStart(2, '0')}
        </p>
        <Link
          href="/coordinator/new"
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-xs font-medium text-[var(--accent-ink)] shadow-xs transition-opacity hover:opacity-90"
        >
          <PlusIcon className="h-4 w-4" />
          Post Event &amp; Poster
        </Link>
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

      {/* Filters */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-3">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tCommon('search')}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2 pr-3.5 pl-10 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/70 focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <select
            aria-label={tCoord('statusFilter')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | EventStatus)}
            className={selectClass}
          >
            <option value="all">
              {tCoord('statusFilter')}: {tCommon('viewAll')}
            </option>
            <option value="pending">{tEvents('statusPending')}</option>
            <option value="approved">{tEvents('statusApproved')}</option>
            <option value="rejected">{tEvents('statusRejected')}</option>
            <option value="cancelled">{tEvents('statusCancelled')}</option>
          </select>

          <select
            aria-label={tCoord('formCampus')}
            value={campusFilter}
            onChange={(e) => setCampusFilter(e.target.value)}
            className={selectClass}
          >
            <option value="all">{tEvents('allCampuses')}</option>
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>
                {getLocalizedCampusName(c, 'en')}
              </option>
            ))}
          </select>

          <select
            aria-label={tCoord('formType')}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | EventType)}
            className={selectClass}
          >
            <option value="all">{tEvents('allTypes')}</option>
            <option value="gathering">{tEvents('typeGathering')}</option>
            <option value="celebration">{tEvents('typeCelebration')}</option>
            <option value="core_team_meeting">{tEvents('typeCoreTeamMeeting')}</option>
          </select>
        </div>
      </div>

      {/* Event List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-8 text-center text-sm text-[var(--muted)]">
          {tEvents('noEventsTitle')}
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          {filtered.map((ev) => {
            const badge = statusPillClasses(ev.status);
            return (
              <article key={ev.id} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-2">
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
                    </div>

                    <h3
                      className={`text-base font-semibold tracking-tight text-[var(--ink)] ${
                        ev.status === 'cancelled' ? 'line-through opacity-60' : ''
                      }`}
                    >
                      {getLocalizedTitle(ev, 'en')}
                    </h3>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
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

                  {/* Poster Thumbnail */}
                  {ev.poster_url && (
                    <div className="h-18 w-18 shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ev.poster_url}
                        alt={tEvents('posterAlt')}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                </div>

                {confirmDeleteId === ev.id ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/5 p-3">
                    <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                      {tCommon('delete')}?
                    </span>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        runAction(
                          () => deleteEventAction(ev.id),
                          `${tCommon('delete')} ✓`,
                        )
                      }
                      className="min-h-[38px] rounded-full bg-rose-600 px-4 text-xs font-medium text-white hover:bg-rose-700"
                    >
                      {tCommon('confirm')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[38px] rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)]"
                    >
                      {tCommon('cancel')}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {(ev.status === 'pending' || ev.status === 'rejected') && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          runAction(
                            () => approveEventAction(ev.id),
                            `${tEvents('statusApproved')} ✓`,
                          )
                        }
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-xs font-medium text-[var(--accent-ink)] hover:opacity-90"
                      >
                        <CheckIcon className="h-3.5 w-3.5" />
                        {tAdmin('approve')}
                      </button>
                    )}

                    <Link
                      href={`/coordinator/edit/${ev.id}`}
                      className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)]"
                    >
                      {tCommon('edit')}
                    </Link>

                    {ev.status !== 'cancelled' && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          runAction(
                            () => cancelEventAction(ev.id),
                            tCoord('cancelSuccess'),
                          )
                        }
                        className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
                      >
                        {tCoord('cancelEvent')}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => setConfirmDeleteId(ev.id)}
                      className="ml-auto inline-flex min-h-[40px] items-center rounded-full px-3.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-500/10 dark:text-rose-300"
                    >
                      {tCommon('delete')}
                    </button>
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
