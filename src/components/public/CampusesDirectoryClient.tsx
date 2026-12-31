'use client';
// Campus directory: tier tabs, area/CCT filters, search, then campuses grouped by tier.

import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/locale';
import type { Campus, CampusCategory } from '@/lib/types';
import { LockIcon, SearchIcon, XIcon } from '@/components/Icons';
import { CampusCard, type CampusCardLabels } from './CampusCard';
import {
  getPinnedCampusCode,
  setPinnedCampusCode,
  subscribePinnedCampus,
} from './pinned-campus';

type TierFilter = 'all' | CampusCategory;

interface CampusesDirectoryClientProps {
  campuses: Campus[];
  upcomingCounts: Record<string, number>;
  locale?: Locale;
  isTeamMember: boolean;
  cctMembers?: string[];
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
  cctMembers = [],
}: CampusesDirectoryClientProps) {
  const tCommon = useTranslations('common');
  const tCampuses = useTranslations('campuses');
  const tEvents = useTranslations('events');

  const [selectedTier, setSelectedTier] = useState<TierFilter>('all');
  const [selectedArea, setSelectedArea] = useState<string>('all');
  const [selectedCct, setSelectedCct] = useState<string>('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [pinnedCode, setPinnedCode] = useState<string | null>(null);

  useEffect(() => {
    setPinnedCode(getPinnedCampusCode());
    return subscribePinnedCampus((next) => setPinnedCode(next));
  }, []);

  const pinnedCampus = useMemo(() => {
    if (!pinnedCode) return null;
    const lowered = pinnedCode.toLowerCase();
    return campuses.find((c) => c.code.toLowerCase() === lowered) ?? null;
  }, [campuses, pinnedCode]);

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
    if (!isTeamMember) return [] as Array<{ name: string; count: number }>;
    const byLower = new Map<string, string>();
    const counts = new Map<string, number>();

    for (const member of cctMembers) {
      const trimmed = member.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!byLower.has(key)) byLower.set(key, trimmed);
    }

    for (const c of campuses) {
      const seenOnCampus = new Set<string>();
      for (const name of splitCctNames(c.cct_responsible)) {
        const key = name.toLowerCase();
        if (!byLower.has(key)) byLower.set(key, name);
        if (!seenOnCampus.has(key)) {
          seenOnCampus.add(key);
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      }
    }

    return Array.from(byLower.entries())
      .map(([key, name]) => ({ name, count: counts.get(key) ?? 0 }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [campuses, cctMembers, isTeamMember]);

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

  const pinnedTagLabel = tCampuses('pinnedTag');

  return (
    <div className="space-y-8">
      {/* Pinned Campus Quick-Jump Strip */}
      {pinnedCampus && (
        <div className="flex flex-wrap items-center justify-between gap-4 border border-[var(--gold)]/45 border-t-4 border-t-[var(--gold)] bg-[var(--gold-soft)]/45 px-5 py-4">
          <div className="min-w-0 space-y-1">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-[var(--red)]/25 bg-[var(--red-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--red)]">
              <span>{'//'}</span>
              <span>{pinnedTagLabel}</span>
            </p>
            <p className="truncate text-base font-semibold text-[var(--ink)]">
              {pinnedCampus.short_name} — {pinnedCampus.name_en}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href={`/campuses/${encodeURIComponent(pinnedCampus.code.toLowerCase())}`}
              className="btn-brand"
            >
              {pinnedCampus.short_name} <span aria-hidden="true">→</span>
            </Link>
            <button
              type="button"
              onClick={() => setPinnedCampusCode(null)}
              className="min-h-[40px] text-xs font-semibold text-[var(--muted)] hover:text-[var(--red)]"
            >
              {tCampuses('unpinCampus')}
            </button>
          </div>
        </div>
      )}

      {/* Control Bar */}
      <section className="space-y-4">
        {/* Tier Filter Pills */}
        <div
          className="-mx-1 flex items-center gap-x-6 overflow-x-auto border-y border-[var(--ink)] px-1 py-1.5"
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
                className="chip shrink-0"
              >
                <span>{tab.label}</span>
                <span className="text-[13px] opacity-70">({tab.count})</span>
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
                className="min-h-[44px] w-full rounded-full border border-[var(--ink)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] focus:outline-none"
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
                    <option key={cct.name} value={cct.name}>
                      CCT · {cct.name} ({cct.count})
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

        <div aria-live="polite" className="flex items-center justify-between text-sm font-semibold text-[var(--muted)]">
          <span>{tCampuses('campusCount', { count: filteredCampuses.length })}</span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="min-h-[40px] text-[var(--red)] underline underline-offset-4"
            >
              {tCommon('clearFilters')}
            </button>
          )}
        </div>
      </section>

      {/* Campus Directory */}
      {filteredCampuses.length === 0 ? (
        <div className="py-14">
          {isTeamMember &&
          selectedCct !== 'all' &&
          (cctOptions.find((o) => o.name.toLowerCase() === selectedCct.toLowerCase())?.count ?? 0) ===
            0 ? (
            <p className="slab text-3xl text-[var(--ink)] sm:text-4xl">
              {tCampuses('noCampusesForCct', { name: selectedCct })}
            </p>
          ) : (
            <>
              <p className="slab text-3xl text-[var(--ink)] sm:text-4xl">
                {tCampuses('emptyTitle')}
              </p>
              <p className="mt-3 max-w-md text-[17px] leading-relaxed text-[var(--muted)]">
                {tCampuses('emptyBody')}
              </p>
            </>
          )}
          <button type="button" onClick={clearAllFilters} className="btn mt-6">
            {tCommon('clearFilters')}
          </button>
        </div>
      ) : showGroupedSections ? (
        <div className="space-y-12">
          <section className="space-y-5">
            <div className="flex items-end justify-between border-b border-[var(--ink)] pb-3">
              <h2 className="display text-[clamp(34px,4vw,52px)]">
                {tCampuses('tierCoreTeam')}
              </h2>
              <span className="display text-[34px] text-[var(--red)]">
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
                  isPinned={pinnedCampus?.id === campus.id}
                  pinnedTagLabel={pinnedTagLabel}
                />
              ))}
            </div>
          </section>

          <section className="space-y-5">
            <div className="flex items-end justify-between border-b border-[var(--ink)] pb-3">
              <h2 className="display text-[clamp(34px,4vw,52px)]">
                {tCampuses('tierJyPresence')}
              </h2>
              <span className="display text-[34px] text-[var(--red)]">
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
                  isPinned={pinnedCampus?.id === campus.id}
                  pinnedTagLabel={pinnedTagLabel}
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
              isPinned={pinnedCampus?.id === campus.id}
              pinnedTagLabel={pinnedTagLabel}
            />
          ))}
        </div>
      )}
    </div>
  );
}
