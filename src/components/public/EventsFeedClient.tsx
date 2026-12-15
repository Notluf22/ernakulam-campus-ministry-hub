'use client';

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
          className="group flex min-h-[58px] items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-5 py-3.5 transition-all duration-200 hover:border-[var(--accent)]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300">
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
              <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-full bg-indigo-600 px-2.5 text-xs font-semibold text-white dark:bg-indigo-400 dark:text-[#14171A]">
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
        className="space-y-4 border-b border-[var(--border)] pb-6"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {/* List / Calendar Toggle */}
            <div
              className="inline-flex items-center gap-1.5"
              role="tablist"
              aria-label="View mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`min-h-[44px] rounded-full px-4 text-xs font-semibold tracking-[0.04em] transition-all duration-200 ${
                  viewMode === 'list'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
                }`}
              >
                {tEvents('upcoming')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'calendar'}
                onClick={() => setViewMode('calendar')}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold tracking-[0.04em] transition-all duration-200 ${
                  viewMode === 'calendar'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
                }`}
              >
                <CalendarIcon className="h-3.5 w-3.5" />
                <span>Calendar</span>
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
                className="min-h-[44px] w-full rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] focus:border-[var(--accent)] focus:outline-none"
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
              placeholder={`${tCommon('search')} events...`}
              aria-label={tCommon('search')}
              className="min-h-[44px] w-full rounded-full border border-[var(--border)] bg-[var(--surface)] py-2 pr-10 pl-10 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] transition-colors focus:border-[var(--accent)] focus:outline-none"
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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="flex flex-wrap items-center gap-1.5"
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
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span>{opt.label}</span>
                </button>
              );
            })}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[38px] items-center gap-1 px-2.5 text-xs font-medium text-[var(--muted)] underline underline-offset-4 transition-colors hover:text-[var(--ink)]"
              >
                <XIcon className="h-3 w-3" />
                <span>{tCommon('clearFilters')}</span>
              </button>
            )}
          </div>

          {viewMode === 'list' && (
            <div
              className="-mx-1 flex items-center gap-1 overflow-x-auto px-1 pb-0.5"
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
                    className={`min-h-[36px] shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[var(--surface-muted)] font-semibold text-[var(--ink)] ring-1 ring-[var(--border)]'
                        : 'text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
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
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-6 py-14 text-center">
          <p className="text-xs font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
            00
          </p>
          <h2 className="mt-2 text-lg font-semibold text-[var(--ink)]">
            {tEvents('noEventsTitle')}
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-[15px] leading-relaxed text-[var(--muted)]">
            {tEvents('noEventsBody')}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--accent)] px-6 py-2.5 text-xs font-semibold text-[var(--accent-ink)] transition-opacity hover:opacity-90"
            >
              {tEvents('resetFilters')}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2" aria-live="polite">
          {listEvents.map((event) => (
            <EventCard key={event.id} event={event} labels={cardLabels} />
          ))}
        </div>
      )}
    </div>
  );
}
