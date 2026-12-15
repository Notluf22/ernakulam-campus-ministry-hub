'use client';
// Public events: view toggle, campus/type/date filters, search, then the list of stops or the month calendar.

import Link from 'next/link';
import { useDeferredValue, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/locale';
import { matchesDateRange } from '@/lib/dates';
import {
  getLocalizedCampusName,
  type Campus,
  type EventType,
  type EventWithCampus,
} from '@/lib/types';
import {
  CalendarIcon,
  LockIcon,
  SearchIcon,
  XIcon,
} from '@/components/Icons';
import { EventCard, type EventCardLabels } from './EventCard';
import { MonthCalendar } from './MonthCalendar';

type ViewMode = 'list' | 'calendar';
type DateRangeFilter = 'upcoming' | 'today' | 'week' | 'month' | 'past';
type TypeFilter = 'all' | Extract<EventType, 'gathering' | 'celebration'>;

interface EventsFeedClientProps {
  events: EventWithCampus[];
  campuses: Campus[];
  locale?: Locale;
  todayIst: string;
  isTeamMember: boolean;
  coreTeamCount: number;
}

export function EventsFeedClient({
  events,
  campuses,
  todayIst,
  isTeamMember,
  coreTeamCount,
}: EventsFeedClientProps) {
  const tCommon = useTranslations('common');
  const tEvents = useTranslations('events');
  const tMe = useTranslations('me');

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [selectedCampusId, setSelectedCampusId] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<TypeFilter>('all');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('upcoming');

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
      if (selectedType !== 'all' && ev.event_type !== selectedType) {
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
  }, [events, selectedCampusId, selectedType, deferredSearch]);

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
    selectedType !== 'all' ||
    (viewMode === 'list' && dateRange !== 'upcoming');

  function resetFilters() {
    setSearch('');
    setSelectedCampusId('all');
    setSelectedType('all');
    setDateRange('upcoming');
  }

  const typeOptions: Array<{ id: TypeFilter; label: string }> = [
    { id: 'all', label: tEvents('allTypes') },
    { id: 'celebration', label: tEvents('typeCelebration') },
    { id: 'gathering', label: tEvents('typeGathering') },
  ];

  const dateRangeOptions: Array<{ id: DateRangeFilter; label: string }> = [
    { id: 'upcoming', label: tEvents('upcoming') },
    { id: 'today', label: tEvents('today') },
    { id: 'week', label: tEvents('thisWeek') },
    { id: 'month', label: tEvents('thisMonth') },
    { id: 'past', label: tEvents('past') },
  ];

  return (
    <div className="space-y-8">
      {/* Active Team Member Private Space Link Banner */}
      {isTeamMember && (
        <Link
          href="/core-team"
          className="group flex min-h-[58px] items-center justify-between gap-4 border border-[var(--ink)] bg-[var(--surface)] px-5 py-3.5 transition-colors hover:bg-[var(--surface-muted)]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-[var(--bg)]">
              <LockIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--ink)]">
                {tMe('coreTeamMeetingsTitle')}
              </p>
              <p className="truncate text-xs text-[var(--muted)]">
                {tEvents('coreTeamOnlyNotice')}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {coreTeamCount > 0 && (
              <span className="display inline-flex h-7 min-w-[28px] items-center justify-center rounded-full bg-[var(--red)] px-2.5 text-base text-white">
                {String(coreTeamCount).padStart(2, '0')}
              </span>
            )}
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--ink)] transition-colors group-hover:border-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-ink)]"
              aria-hidden="true"
            >
              ↗
            </span>
          </div>
        </Link>
      )}

      {/* Clean Filter & Control Bar */}
      <section
        aria-label={tCommon('filter')}
        className="space-y-4"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {/* List / Calendar Toggle */}
            <div
              className="inline-flex items-center gap-4 pr-3"
              role="tablist"
              aria-label={tEvents('viewMode')}
            >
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

            {/* Campus Select */}
            <div className="min-w-[200px] flex-1 sm:flex-none">
              <label className="sr-only" htmlFor="campus-filter">
                {tEvents('organizedBy')}
              </label>
              <select
                id="campus-filter"
                value={selectedCampusId}
                onChange={(e) => setSelectedCampusId(e.target.value)}
                className="min-h-[44px] w-full rounded-full border border-[var(--ink)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] focus:outline-none"
              >
                <option value="all">{tEvents('allCampuses')}</option>
                {campuses.map((campus) => (
                  <option key={campus.id} value={campus.id}>
                    {campus.short_name} — {getLocalizedCampusName(campus, 'en')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:max-w-xs">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tEvents('searchPlaceholder')}
              aria-label={tCommon('search')}
              className="min-h-[44px] w-full rounded-full border border-[var(--ink)] bg-[var(--surface)] py-2 pr-10 pl-10 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={tCommon('close')}
                className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
              >
                <XIcon className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Type Pills + Date Range Tabs */}
        <div className="flex flex-col gap-3 border-y border-[var(--ink)] py-2 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="flex flex-wrap items-center gap-x-5"
            role="group"
            aria-label={tEvents('allTypes')}
          >
            {typeOptions.map((opt) => {
              const active = selectedType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedType(opt.id)}
                  className="chip"
                >
                  <span>{opt.label}</span>
                </button>
              );
            })}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[40px] items-center gap-1 text-sm font-medium text-[var(--red)] underline underline-offset-4"
              >
                <XIcon className="h-3 w-3" />
                <span>{tCommon('clearFilters')}</span>
              </button>
            )}
          </div>

          {viewMode === 'list' && (
            <div
              className="-mx-1 flex items-center gap-x-4 overflow-x-auto px-1"
              role="group"
              aria-label={tEvents('when')}
            >
              {dateRangeOptions.map((opt) => {
                const active = dateRange === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDateRange(opt.id)}
                    className="chip shrink-0"
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Main Gallery Grid or Month Calendar */}
      {viewMode === 'calendar' ? (
        <MonthCalendar
          events={baseFilteredEvents}
          todayIst={todayIst}
          labels={cardLabels}
          emptyTitle={tEvents('noEventsTitle')}
          emptyBody={tEvents('noEventsBody')}
          todayLabel={tEvents('today')}
        />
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
        <div className="border-t border-[var(--ink)]" aria-live="polite">
          {listEvents.map((event) => (
            <EventCard key={event.id} event={event} labels={cardLabels} />
          ))}
        </div>
      )}
    </div>
  );
}
