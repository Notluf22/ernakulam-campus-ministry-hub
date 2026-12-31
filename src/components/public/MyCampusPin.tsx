'use client';
// Home "Pin My Campus" Paper & Ink card: zero-login localStorage campus pin with schedule & next event.

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { formatEventDate, formatEventTime, formatTimeRange, formatWeekdayName } from '@/lib/dates';
import { getLocalizedCampusName, getLocalizedTitle, type Campus, type EventWithCampus } from '@/lib/types';
import { CalendarIcon, ChevronRightIcon, ClockIcon } from '@/components/Icons';
import {
  getPinnedCampusCode,
  setPinnedCampusCode,
  subscribePinnedCampus,
} from './pinned-campus';

interface MyCampusPinProps {
  campuses: Campus[];
  upcoming: EventWithCampus[];
}

export function MyCampusPin({ campuses, upcoming }: MyCampusPinProps) {
  const tCampuses = useTranslations('campuses');

  const [pinnedCode, setPinnedCode] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftCode, setDraftCode] = useState('');

  useEffect(() => {
    setPinnedCode(getPinnedCampusCode());
    setHydrated(true);
    return subscribePinnedCampus((next) => {
      setPinnedCode(next);
    });
  }, []);

  const { coreCampuses, presenceCampuses } = useMemo(() => {
    const core: Campus[] = [];
    const presence: Campus[] = [];
    for (const c of campuses) {
      if (c.category === 'core_team_campus') core.push(c);
      else presence.push(c);
    }
    core.sort((a, b) => a.name_en.localeCompare(b.name_en));
    presence.sort((a, b) => a.name_en.localeCompare(b.name_en));
    return { coreCampuses: core, presenceCampuses: presence };
  }, [campuses]);

  const pinnedCampus = useMemo(() => {
    if (!pinnedCode) return null;
    const lowered = pinnedCode.toLowerCase();
    return campuses.find((c) => c.code.toLowerCase() === lowered) ?? null;
  }, [campuses, pinnedCode]);

  const nextCampusEvent = useMemo(() => {
    if (!pinnedCampus) return null;
    return upcoming.find((ev) => ev.campus_id === pinnedCampus.id) ?? null;
  }, [pinnedCampus, upcoming]);

  function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draftCode) return;
    setPinnedCampusCode(draftCode);
    setEditing(false);
  }

  function handleStartChange() {
    setDraftCode(pinnedCampus?.code ?? '');
    setEditing(true);
  }

  function handleUnpin() {
    setPinnedCampusCode(null);
    setDraftCode('');
    setEditing(false);
  }

  // Render the calm unpinned chooser bar while hydrating or when unpinned / editing
  if (!hydrated || !pinnedCampus || editing) {
    return (
      <section
        aria-label={tCampuses('pinPrompt')}
        className="mb-8 border-y border-[var(--ink)] py-4 sm:mb-16 sm:py-7"
      >
        <form
          onSubmit={handlePinSubmit}
          className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="min-w-0 space-y-1">
            <p className="text-[15px] font-bold text-[var(--ink)]">
              <span className="text-[var(--red)]">{'//'}</span> {tCampuses('pinPrompt')}
            </p>
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              {tCampuses('pinPromptSub')}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1 sm:w-[290px] sm:flex-none">
              <label className="sr-only" htmlFor="home-pin-campus">
                {tCampuses('pinPrompt')}
              </label>
              <select
                id="home-pin-campus"
                value={draftCode}
                onChange={(e) => setDraftCode(e.target.value)}
                className="min-h-[46px] w-full cursor-pointer appearance-none rounded-full border border-[var(--ink)] bg-[var(--surface)] py-2 pr-9 pl-4 text-sm font-medium text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--red)]"
              >
                <option value="">{tCampuses('pinSelectPlaceholder')}</option>
                {coreCampuses.length > 0 && (
                  <optgroup label={tCampuses('tierCoreTeam')}>
                    {coreCampuses.map((c) => (
                      <option key={c.id} value={c.code}>
                        {c.short_name} — {getLocalizedCampusName(c, 'en')}
                      </option>
                    ))}
                  </optgroup>
                )}
                {presenceCampuses.length > 0 && (
                  <optgroup label={tCampuses('tierJyPresence')}>
                    {presenceCampuses.map((c) => (
                      <option key={c.id} value={c.code}>
                        {c.short_name} — {getLocalizedCampusName(c, 'en')}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <ChevronRightIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 rotate-90 text-[var(--red)]"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={!draftCode}
                className="btn disabled:cursor-not-allowed disabled:opacity-45"
              >
                {tCampuses('pinButton')}
              </button>
              {editing && (
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="min-h-[44px] px-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </form>
      </section>
    );
  }

  const gatheringDay = formatWeekdayName(pinnedCampus.gathering_day, 'en');
  const gatheringTime = formatEventTime(pinnedCampus.gathering_time, 'en');
  const gatheringSchedule = gatheringDay
    ? gatheringTime
      ? `${gatheringDay} · ${gatheringTime}`
      : gatheringDay
    : null;

  const campusHref = `/campuses/${encodeURIComponent(pinnedCampus.code.toLowerCase())}`;
  const eventsHref = `/events?campus=${encodeURIComponent(pinnedCampus.code)}`;

  return (
    <section
      aria-label={tCampuses('pinnedTag')}
      className="mb-8 border border-[var(--gold)]/45 border-t-4 border-t-[var(--gold)] bg-[var(--gold-soft)]/45 p-5 sm:mb-16 sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gold)]/25 pb-4">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-[var(--red)]/25 bg-[var(--red-soft)] px-3 py-0.5 text-xs font-bold text-[var(--red)] sm:text-sm">
          <span>{'//'}</span>
          <span>{tCampuses('pinnedTag')}</span>
        </p>

        <div className="flex items-center gap-4 text-sm font-semibold">
          <button
            type="button"
            onClick={handleStartChange}
            className="min-h-[40px] text-[var(--ink)] underline decoration-[var(--border)] underline-offset-4 transition-colors hover:decoration-[var(--ink)]"
          >
            {tCampuses('changeCampus')}
          </button>
          <button
            type="button"
            onClick={handleUnpin}
            className="min-h-[40px] text-[var(--muted)] transition-colors hover:text-[var(--red)]"
          >
            {tCampuses('unpinCampus')}
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-end">
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="display text-[clamp(44px,6vw,68px)] leading-none">
              {pinnedCampus.short_name}
              <span className="text-[var(--red)]">.</span>
            </span>
            <span className="text-sm font-semibold text-[var(--muted)]">
              {pinnedCampus.area}
            </span>
          </div>

          <h2 className="slab text-xl leading-snug text-[var(--ink)] sm:text-2xl">
            {getLocalizedCampusName(pinnedCampus, 'en')}
          </h2>

          <div className="flex items-start gap-2 pt-1 text-[15px] leading-relaxed">
            <ClockIcon className="mt-1 h-4 w-4 shrink-0 text-[var(--red)]" />
            {gatheringSchedule ? (
              <p className="m-0 font-semibold text-[var(--ink)]">
                {tCampuses('weeklyGathering')}:{' '}
                <span className="font-medium text-[var(--muted)]">{gatheringSchedule}</span>
              </p>
            ) : (
              <p className="m-0 text-[var(--muted)]">{tCampuses('firstTimeNoSchedule')}</p>
            )}
          </div>
        </div>

        <div className="space-y-4">
          {nextCampusEvent && (
            <Link
              href={`/events/${nextCampusEvent.id}`}
              className="group block border-l-2 border-[var(--red)] bg-[var(--surface-muted)] px-4 py-3 transition-colors hover:bg-[var(--border)]/50"
            >
              <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--red)] uppercase">
                <CalendarIcon className="h-3.5 w-3.5" />
                <span>
                  {formatEventDate(nextCampusEvent.event_date, 'en')} ·{' '}
                  {formatTimeRange(nextCampusEvent.start_time, nextCampusEvent.end_time, 'en')}
                </span>
              </p>
              <p className="mt-1 text-base font-semibold text-[var(--ink)] group-hover:underline">
                {getLocalizedTitle(nextCampusEvent, 'en')}
              </p>
            </Link>
          )}

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href={eventsHref} className="btn-brand">
              {tCampuses('myCampusEvents')} <span aria-hidden="true">→</span>
            </Link>
            <Link href={campusHref} className="link">
              {pinnedCampus.short_name} details
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
