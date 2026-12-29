'use client';
// Public events: view toggle, campus/date filters, search, then the list of stops or the month calendar.

import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/locale';
import { matchesDateRange } from '@/lib/dates';
import {
  getLocalizedCampusName,
  type Campus,
  type EventWithCampus,
} from '@/lib/types';
import {
  CalendarIcon,
  ChevronRightIcon,
  LockIcon,
  SearchIcon,
  XIcon,
} from '@/components/Icons';
import { EventCard, type EventCardLabels } from './EventCard';
import { MonthCalendar } from './MonthCalendar';
import { getPinnedCampusCode, subscribePinnedCampus } from './pinned-campus';

export type ViewMode = 'list' | 'calendar';
type DateRangeFilter = 'upcoming' | 'today' | 'week' | 'month' | 'past';

interface EventsFeedClientProps {
  events: EventWithCampus[];
  campuses: Campus[];
  locale?: Locale;
  todayIst: string;
  isTeamMember: boolean;
  coreTeamCount: number;
  initialView?: ViewMode;
}

export function EventsFeedClient({
  events,
  campuses,
  todayIst,
  isTeamMember,
  coreTeamCount,
  initialView = 'list',
}: EventsFeedClientProps) {
  const tCommon = useTranslations('common');
  const tEvents = useTranslations('events');
  const tCampuses = useTranslations('campuses');
  const tMe = useTranslations('me');

  const [viewMode, setViewMode] = useState<ViewMode>(initialView);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [selectedCampusId, setSelectedCampusId] = useState<string>('all');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('upcoming');
  const [pinnedCode, setPinnedCode] = useState<string | null>(null);

  // Sync pinned campus from localStorage & apply optional ?campus=CODE query param on mount
  useEffect(() => {
    setPinnedCode(getPinnedCampusCode());
    const params = new URLSearchParams(window.location.search);
    const campusParam = params.get('campus')?.trim().toLowerCase();
    if (campusParam) {
      const matched = campuses.find(
        (c) => c.code.toLowerCase() === campusParam || c.id.toLowerCase() === campusParam,
      );
      if (matched) {
        setSelectedCampusId(matched.id);
      }
    }
    return subscribePinnedCampus((next) => setPinnedCode(next));
  }, [campuses]);

  const pinnedCampus = useMemo(() => {
    if (!pinnedCode) return null;
    const lowered = pinnedCode.toLowerCase();
    return campuses.find((c) => c.code.toLowerCase() === lowered) ?? null;
  }, [campuses, pinnedCode]);

  const cardLabels: EventCardLabels = useMemo(
    () => ({
      typeGathering: tEvents('typeGathering'),
      typeCelebration: tEvents('typeCelebration'),
      typeCoreTeamMeeting: tEvents('typeCoreTeamMeeting'),
      cancelledBadge: tEvents('cancelledBadge'),
      privateBadge: tEvents('privateBadge'),
      recurrenceWeekly: tEvents('recurrenceWeekly'),
      recurrenceMonthly: tEvents('recurrenceMonthly'),
      posterAlt: tEvents('posterAlt'),
      viewDetails: tEvents('viewDetails'),
    }),
    [tEvents],
  );

  const baseFilteredEvents = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return events.filter((ev) => {
      if (selectedCampusId !== 'all' && ev.campus_id !== selectedCampusId) {
        return false;
      }
      if (q) {
        const haystack = [
          ev.title_en,
          ev.title_ml,
          ev.description_en,
          ev.description_ml,
          ev.venue,
          ev.campus?.name_en,
          ev.campus?.short_name,
          ev.campus?.area,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [events, selectedCampusId, deferredSearch]);

  const listEvents = useMemo(() => {
    const filtered = baseFilteredEvents.filter((ev) =>
      matchesDateRange(ev.event_date, dateRange, todayIst),
    );
    if (dateRange === 'past') {
      return [...filtered].reverse();
    }
    return filtered;
  }, [baseFilteredEvents, dateRange, todayIst]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    selectedCampusId !== 'all' ||
    (viewMode === 'list' && dateRange !== 'upcoming');

  function resetFilters() {
    setSearch('');
    setSelectedCampusId('all');
    setDateRange('upcoming');
  }

  const dateRangeOptions: Array<{ id: DateRangeFilter; label: string }> = [
    { id: 'upcoming', label: tEvents('upcoming') },
    { id: 'today', label: tEvents('today') },
    { id: 'week', label: tEvents('thisWeek') },
    { id: 'month', label: tEvents('thisMonth') },
    { id: 'past', label: tEvents('past') },
  ];

  return (
    <div>
      {/* Team members get one quiet line to their private meetings. */}
      {isTeamMember && (
        <Link
          href="/core-team"
          className="group mb-8 inline-flex min-h-[44px] items-center gap-2.5 text-[15px] font-semibold"
        >
          <LockIcon className="h-4 w-4" />
          <span>{tMe('coreTeamMeetingsTitle')}</span>
          {coreTeamCount > 0 && (
            <span className="display text-xl text-[var(--red)]">{String(coreTeamCount).padStart(2, '0')}</span>
          )}
          <span
            aria-hidden="true"
            className="transition-transform duration-200 ease-[var(--ease-editorial)] group-hover:translate-x-1"
          >
            →
          </span>
        </Link>
      )}

      {/* Toolbar: search, campus and view on one ruled line; date chips beneath. */}
      <section aria-label={tCommon('filter')}>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2 border-b border-[var(--ink)]">
          <label className="-mb-px flex min-w-0 flex-[1_1_320px] items-center gap-3 border-b-2 border-transparent transition-colors focus-within:border-[var(--red)]">
            <SearchIcon className="h-5 w-5 shrink-0 text-[var(--muted)]" />
            <span className="sr-only">{tCommon('search')}</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tEvents('searchPlaceholder')}
              className="min-h-[60px] w-full min-w-0 border-0 bg-transparent text-xl font-medium text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={tCommon('close')}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
              >
                <XIcon className="h-4 w-4" />
              </button>
            )}
          </label>

          <div className="relative flex items-center">
            <label className="sr-only" htmlFor="campus-filter">
              {tEvents('organizedBy')}
            </label>
            <select
              id="campus-filter"
              value={selectedCampusId}
              onChange={(e) => setSelectedCampusId(e.target.value)}
              className="min-h-[60px] max-w-[260px] cursor-pointer appearance-none truncate border-0 bg-transparent pr-7 text-[15px] font-bold text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--red)]"
            >
              <option value="all">{tEvents('allCampuses')}</option>
              {campuses.map((campus) => (
                <option key={campus.id} value={campus.id}>
                  {campus.short_name} — {getLocalizedCampusName(campus, 'en')}
                </option>
              ))}
            </select>
            <ChevronRightIcon
              aria-hidden="true"
              className="pointer-events-none absolute right-0 h-4 w-4 rotate-90 text-[var(--red)]"
            />
          </div>

          <div className="flex items-center gap-4" role="tablist" aria-label={tEvents('viewMode')}>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className="chip"
            >
              {tEvents('listView')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'calendar'}
              onClick={() => setViewMode('calendar')}
              className="chip"
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              <span>{tEvents('calendarView')}</span>
            </button>
          </div>
        </div>

        {(viewMode === 'list' || hasActiveFilters || pinnedCampus) && (
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 border-b border-[var(--border)] py-2">
            <div className="-mx-1 flex items-center gap-x-5 overflow-x-auto px-1">
              {pinnedCampus && (
                <button
                  type="button"
                  aria-pressed={selectedCampusId === pinnedCampus.id}
                  onClick={() =>
                    setSelectedCampusId((cur) =>
                      cur === pinnedCampus.id ? 'all' : pinnedCampus.id,
                    )
                  }
                  className="chip shrink-0"
                >
                  <span className="text-[var(--red)]">{'//'}</span>
                  <span>
                    {tCampuses('myCampusFilter')} ({pinnedCampus.short_name})
                  </span>
                </button>
              )}

              {viewMode === 'list' && (
                <div
                  className="flex items-center gap-x-5"
                  role="group"
                  aria-label={tEvents('when')}
                >
                  {dateRangeOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={dateRange === opt.id}
                      onClick={() => setDateRange(opt.id)}
                      className="chip shrink-0"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[40px] items-center gap-1 text-sm font-semibold text-[var(--red)]"
              >
                <XIcon className="h-3 w-3" />
                <span>{tCommon('clearFilters')}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Main Gallery Grid or Month Calendar */}
      {viewMode === 'calendar' ? (
        <div className="pt-8">
        <MonthCalendar
          events={baseFilteredEvents}
          todayIst={todayIst}
          labels={cardLabels}
          emptyTitle={tEvents('noEventsTitle')}
          emptyBody={tEvents('noEventsBody')}
          todayLabel={tEvents('today')}
        />
        </div>
      ) : listEvents.length === 0 ? (
        <div className="py-14">
          <h2 className="slab text-3xl text-[var(--ink)] sm:text-4xl">
            {tEvents('noEventsTitle')}
          </h2>
          <p className="mt-3 max-w-md text-[17px] leading-relaxed text-[var(--muted)]">
            {tEvents('noEventsBody')}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="btn mt-6"
            >
              {tEvents('resetFilters')}
            </button>
          )}
        </div>
      ) : (
        <div aria-live="polite">
          {listEvents.map((event) => (
            <EventCard key={event.id} event={event} labels={cardLabels} />
          ))}
        </div>
      )}
    </div>
  );
}
