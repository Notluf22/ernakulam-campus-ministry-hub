'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/locale';
import type { Campus, CampusCategory } from '@/lib/types';
import { LockIcon, SearchIcon, XIcon } from '@/components/Icons';
import { CampusCard, type CampusCardLabels } from './CampusCard';

type TierFilter = 'all' | CampusCategory;

interface CampusesDirectoryClientProps {
  campuses: Campus[];
  upcomingCounts: Record<string, number>;
  locale?: Locale;
  isTeamMember: boolean;
}

function splitCctNames(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[/,&]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function CampusesDirectoryClient({
  campuses,
  upcomingCounts,
  isTeamMember,
}: CampusesDirectoryClientProps) {
  const tCommon = useTranslations('common');
  const tCampuses = useTranslations('campuses');
  const tEvents = useTranslations('events');

  const [selectedTier, setSelectedTier] = useState<TierFilter>('all');
  const [selectedArea, setSelectedArea] = useState<string>('all');
  const [selectedCct, setSelectedCct] = useState<string>('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const tierCounts = useMemo(() => {
    let core = 0;
    let presence = 0;
    for (const c of campuses) {
      if (c.category === 'core_team_campus') core++;
      else presence++;
    }
    return { all: campuses.length, core, presence };
  }, [campuses]);

  const areas = useMemo(() => {
    const unique = new Set<string>();
    for (const c of campuses) {
      if (c.area.trim()) unique.add(c.area.trim());
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [campuses]);

  const cctOptions = useMemo(() => {
    if (!isTeamMember) return [];
    const unique = new Set<string>();
    for (const c of campuses) {
      for (const name of splitCctNames(c.cct_responsible)) {
        unique.add(name);
      }
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [campuses, isTeamMember]);

  const filteredCampuses = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return campuses
      .filter((c) => {
        if (selectedTier !== 'all' && c.category !== selectedTier) {
          return false;
        }
        if (selectedArea !== 'all' && c.area.trim() !== selectedArea) {
          return false;
        }
        if (isTeamMember && selectedCct !== 'all') {
          const tokens = splitCctNames(c.cct_responsible).map((t) => t.toLowerCase());
          if (!tokens.includes(selectedCct.toLowerCase())) {
            return false;
          }
        }
        if (q) {
          const fields = [
            c.name_en,
            c.short_name,
            c.code,
            c.area,
            c.contact_person,
            ...(isTeamMember ? [c.cct_responsible] : []),
          ];
          const hay = fields.filter(Boolean).join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.category !== b.category) {
          return a.category === 'core_team_campus' ? -1 : 1;
        }
        return a.name_en.localeCompare(b.name_en);
      });
  }, [campuses, selectedTier, selectedArea, selectedCct, deferredSearch, isTeamMember]);

  const coreCampuses = useMemo(
    () => filteredCampuses.filter((c) => c.category === 'core_team_campus'),
    [filteredCampuses],
  );
  const jyPresenceCampuses = useMemo(
    () => filteredCampuses.filter((c) => c.category === 'jy_presence'),
    [filteredCampuses],
  );

  const cardLabels: CampusCardLabels = useMemo(
    () => ({
      weeklyGathering: tCampuses('weeklyGathering'),
      coreMeetingSchedule: tCampuses('coreMeetingSchedule'),
      scheduleTbd: tCampuses('scheduleTbd'),
      viewOnMaps: tCampuses('viewOnMaps'),
      upcomingEventsLabel: tEvents('upcoming').toLowerCase(),
      tierCoreTeam: tCampuses('tierCoreTeam'),
      tierJyPresence: tCampuses('tierJyPresence'),
      contactPerson: tCampuses('contactPerson'),
      cctResponsible: tCampuses('cctResponsible'),
      callContact: tCampuses('callContact'),
      whatsappContact: tCampuses('whatsappContact'),
    }),
    [tCampuses, tEvents],
  );

  const hasActiveFilters =
    selectedTier !== 'all' ||
    selectedArea !== 'all' ||
    selectedCct !== 'all' ||
    search.trim().length > 0;

  function clearAllFilters() {
    setSelectedTier('all');
    setSelectedArea('all');
    setSelectedCct('all');
    setSearch('');
  }

  const showGroupedSections =
    selectedTier === 'all' && coreCampuses.length > 0 && jyPresenceCampuses.length > 0;

  return (
    <div className="space-y-8">
      {/* Control Bar */}
      <section className="space-y-4 border-b border-[var(--border)] pb-6">
        {/* Tier Filter Pills */}
        <div
          className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-0.5"
          role="tablist"
          aria-label={tCampuses('categoryLabel')}
        >
          {(
            [
              { id: 'all', label: tCampuses('tierAll'), count: tierCounts.all },
              {
                id: 'core_team_campus',
                label: tCampuses('tierCoreTeam'),
                count: tierCounts.core,
              },
              {
                id: 'jy_presence',
                label: tCampuses('tierJyPresence'),
                count: tierCounts.presence,
              },
            ] as const
          ).map((tab) => {
            const active = selectedTier === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedTier(tab.id)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-200 ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
                }`}
              >
                <span>{tab.label}</span>
                <span className={active ? 'text-[11px] opacity-80' : 'text-[11px] opacity-75'}>
                  ({tab.count})
                </span>
              </button>
            );
          })}
        </div>

        {/* Area Filter + Team-only CCT Filter + Search */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="min-w-[180px] flex-1 sm:flex-none">
              <label className="sr-only" htmlFor="campus-area-filter">
                {tCampuses('area')}
              </label>
              <select
                id="campus-area-filter"
                value={selectedArea}
                onChange={(e) => setSelectedArea(e.target.value)}
                className="min-h-[44px] w-full rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="all">{tCampuses('allAreas')}</option>
                {areas.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>

            {isTeamMember && cctOptions.length > 0 && (
              <div className="relative min-w-[190px] flex-1 sm:flex-none">
                <label className="sr-only" htmlFor="campus-cct-filter">
                  {tCampuses('filterByCct')}
                </label>
                <LockIcon className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-indigo-600 dark:text-indigo-400" />
                <select
                  id="campus-cct-filter"
                  value={selectedCct}
                  onChange={(e) => setSelectedCct(e.target.value)}
                  className="min-h-[44px] w-full rounded-full border border-indigo-200 bg-[var(--surface)] py-2 pr-4 pl-9 text-xs font-medium text-[var(--ink)] transition-colors hover:border-indigo-600 focus:border-indigo-600 focus:outline-none dark:border-indigo-900 dark:hover:border-indigo-400 dark:focus:border-indigo-400"
                >
                  <option value="all">
                    {tCampuses('filterByCct')}: {tCampuses('allCct')}
                  </option>
                  {cctOptions.map((cct) => (
                    <option key={cct} value={cct}>
                      CCT · {cct}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="relative w-full lg:max-w-xs">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tCampuses('searchPlaceholder')}
              aria-label={tCampuses('searchPlaceholder')}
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

        <div className="flex items-center justify-between text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
          <span>{tCampuses('campusCount', { count: filteredCampuses.length })}</span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="underline underline-offset-4 transition-colors hover:text-[var(--ink)]"
            >
              {tCommon('clearFilters')}
            </button>
          )}
        </div>
      </section>

      {/* Campus Directory */}
      {filteredCampuses.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-6 py-14 text-center">
          <p className="text-xs font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
            00
          </p>
          <p className="mt-2 text-sm font-semibold text-[var(--ink)]">
            {tEvents('noEventsTitle')}
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--accent)] px-6 py-2 text-xs font-semibold text-[var(--accent-ink)] transition-opacity hover:opacity-90"
          >
            {tCommon('clearFilters')}
          </button>
        </div>
      ) : showGroupedSections ? (
        <div className="space-y-12">
          <section className="space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="text-xs font-semibold tracking-[0.14em] text-[var(--ink)] uppercase">
                {tCampuses('tierCoreTeam')}
              </h2>
              <span className="text-xs font-semibold text-[var(--muted)]">
                {String(coreCampuses.length).padStart(2, '0')}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {coreCampuses.map((campus) => (
                <CampusCard
                  key={campus.id}
                  campus={campus}
                  upcomingCount={upcomingCounts[campus.id] ?? 0}
                  showTeamDetails={isTeamMember}
                  labels={cardLabels}
                />
              ))}
            </div>
          </section>

          <section className="space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="text-xs font-semibold tracking-[0.14em] text-[var(--ink)] uppercase">
                {tCampuses('tierJyPresence')}
              </h2>
              <span className="text-xs font-semibold text-[var(--muted)]">
                {String(jyPresenceCampuses.length).padStart(2, '0')}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {jyPresenceCampuses.map((campus) => (
                <CampusCard
                  key={campus.id}
                  campus={campus}
                  upcomingCount={upcomingCounts[campus.id] ?? 0}
                  showTeamDetails={isTeamMember}
                  labels={cardLabels}
                />
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredCampuses.map((campus) => (
            <CampusCard
              key={campus.id}
              campus={campus}
              upcomingCount={upcomingCounts[campus.id] ?? 0}
              showTeamDetails={isTeamMember}
              labels={cardLabels}
            />
          ))}
        </div>
      )}
    </div>
  );
}
