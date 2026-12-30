'use client';

import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { PhoneIcon, SearchIcon } from '@/components/Icons';
import { formatEventTime, formatWeekdayName } from '@/lib/dates';
import {
  getLocalizedCampusName,
  type Campus,
  type CampusCategory,
} from '@/lib/types';

export interface TeamCampusDirectoryProps {
  campuses: Campus[];
  cctMembers?: string[];
}

function buildWhatsAppDirectUrl(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = `91${digits.slice(1)}`;
  } else if (digits.length === 10) {
    digits = `91${digits}`;
  }
  return `https://wa.me/${digits}`;
}

export function TeamCampusDirectory({
  campuses,
  cctMembers = [],
}: TeamCampusDirectoryProps) {
  const tCampuses = useTranslations('campuses');

  const [tierFilter, setTierFilter] = useState<'all' | CampusCategory>('all');
  const [cctFilter, setCctFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const { cctOptions, cctCounts } = useMemo(() => {
    const countsMap = new Map<string, number>();
    const set = new Set<string>();
    for (const member of cctMembers) {
      const trimmed = member.trim();
      if (trimmed) set.add(trimmed);
    }
    for (const c of campuses) {
      const trimmed = c.cct_responsible?.trim();
      if (trimmed) {
        set.add(trimmed);
        countsMap.set(trimmed, (countsMap.get(trimmed) ?? 0) + 1);
      }
    }
    return {
      cctOptions: Array.from(set).sort((a, b) => a.localeCompare(b)),
      cctCounts: countsMap,
    };
  }, [campuses, cctMembers]);

  const counts = useMemo(() => {
    let core = 0;
    let presence = 0;
    for (const c of campuses) {
      if (c.category === 'jy_presence') presence += 1;
      else core += 1;
    }
    return { all: campuses.length, core, presence };
  }, [campuses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...campuses]
      .filter((c) => {
        if (tierFilter !== 'all' && c.category !== tierFilter) return false;
        if (cctFilter !== 'all' && (c.cct_responsible?.trim() || '') !== cctFilter) {
          return false;
        }
        if (q) {
          const hay = [
            c.code,
            c.name_en,
            c.short_name,
            c.area,
            c.contact_person,
            c.cct_responsible,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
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
  }, [campuses, tierFilter, cctFilter, search]);

  return (
    <section className="space-y-4">
      <div className="space-y-1 border-b border-[var(--border)] pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="display text-[clamp(36px,4.4vw,56px)]">
            {tCampuses('teamDirectoryTitle')}{' '}<span className="text-[var(--red)]">{String(campuses.length).padStart(2, '0')}</span>
          </h2>
        </div>
        <p className="text-sm text-[var(--muted)]">
          {tCampuses('teamDirectorySubtitle')}
        </p>
      </div>

      {/* Controls */}
      <div className="bg-[var(--surface-muted)] p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: tCampuses('tierAll'), count: counts.all },
              {
                id: 'core_team_campus',
                label: tCampuses('tierCoreTeam'),
                count: counts.core,
              },
              {
                id: 'jy_presence',
                label: tCampuses('tierJyPresence'),
                count: counts.presence,
              },
            ] as const
          ).map((pill) => {
            const active = tierFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setTierFilter(pill.id)}
                className="chip" aria-pressed={active}
              >
                <span>{pill.label}</span>
                <span className={`text-[13px] tabular-nums ${active ? 'opacity-80' : ''}`}>
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-0 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tCampuses('searchPlaceholder')}
              className="min-h-[44px] w-full py-2 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/70 focus:border-[var(--red)] focus:outline-none border-0 border-b border-[var(--ink)] bg-transparent rounded-none pl-7 pr-2"
            />
          </div>

          <select
            aria-label={tCampuses('filterByCct')}
            value={cctFilter}
            onChange={(e) => setCctFilter(e.target.value)}
            className="min-h-[44px] text-sm font-medium text-[var(--ink)] focus:border-[var(--red)] focus:outline-none border-0 border-b border-[var(--ink)] bg-transparent rounded-none px-0"
          >
            <option value="all">{tCampuses('allCct')}</option>
            {cctOptions.map((cct) => (
              <option key={cct} value={cct}>
                CCT · {cct} ({cctCounts.get(cct) ?? 0})
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-[13px] font-medium text-[var(--muted)] tabular-nums">
        {String(filtered.length).padStart(2, '0')} / {String(campuses.length).padStart(2, '0')}
      </p>

      {/* Directory Index */}
      {filtered.length === 0 ? (
        <div className="bg-[var(--surface-muted)] p-8 text-center space-y-1.5 border-y border-[var(--ink)]">
          <p className="text-sm font-medium text-[var(--ink)]">
            {cctFilter !== 'all' && !search.trim() && tierFilter === 'all'
              ? tCampuses('noCampusesForCct', { name: cctFilter })
              : tCampuses('emptyTitle')}
          </p>
          {(search.trim() || tierFilter !== 'all') && (
            <p className="text-xs text-[var(--muted)]">{tCampuses('emptyBody')}</p>
          )}
        </div>
      ) : (
      <div className="divide-y divide-[var(--border)] border-y border-[var(--ink)]">
        {filtered.map((campus) => (
          <article key={campus.id} className="py-4 sm:py-5 space-y-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[13px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    {campus.code}
                  </span>
                  <span
                    className={`inline-flex text-sm items-center text-[13px] font-semibold text-[var(--muted)] ${
                      campus.category === 'core_team_campus'
                        ? 'text-[var(--ink)]'
                        : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]'
                    }`}
                  >
                    {campus.category === 'core_team_campus'
                      ? tCampuses('tierCoreTeam')
                      : tCampuses('tierJyPresence')}
                  </span>
                  {campus.cct_responsible && (
                    <span className="inline-flex items-center gap-1 text-[var(--ink)] text-[13px] font-semibold">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink)]" />
                      {tCampuses('cctResponsible')}: {campus.cct_responsible}
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-semibold text-[var(--ink)]">
                  {getLocalizedCampusName(campus, 'en')}
                </h3>
                <p className="text-sm text-[var(--muted)]">{campus.area}</p>
              </div>
            </div>

            {/* Schedules */}
            {(campus.gathering_day || campus.core_meeting_day) && (
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-[var(--muted)]">
                {campus.gathering_day && (
                  <span>
                    {tCampuses('weeklyGathering')}:{' '}
                    <strong className="font-medium text-[var(--ink)]">
                      {formatWeekdayName(campus.gathering_day, 'en')}
                      {campus.gathering_time
                        ? ` · ${formatEventTime(campus.gathering_time, 'en')}`
                        : ''}
                    </strong>
                  </span>
                )}
                {campus.core_meeting_day && (
                  <span>
                    {tCampuses('coreMeetingSchedule')}:{' '}
                    <strong className="font-medium text-[var(--ink)]">
                      {formatWeekdayName(campus.core_meeting_day, 'en')}
                      {campus.core_meeting_time
                        ? ` · ${formatEventTime(campus.core_meeting_time, 'en')}`
                        : ''}
                    </strong>
                  </span>
                )}
              </div>
            )}

            {/* Contact Person & 1-Tap Call / WhatsApp */}
            {(campus.contact_person || campus.contact_phone) && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                <span className="text-sm text-[var(--muted)]">
                  {tCampuses('contactPerson')}:{' '}
                  <strong className="font-medium text-[var(--ink)]">
                    {campus.contact_person || '—'}
                  </strong>
                  {campus.contact_phone && (
                    <span className="ml-2 font-mono text-[13px] text-[var(--muted)]">
                      {campus.contact_phone}
                    </span>
                  )}
                </span>

                {campus.contact_phone && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={`tel:${campus.contact_phone.replace(/\s+/g, '')}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 text-sm font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90"
                    >
                      <PhoneIcon className="h-3.5 w-3.5" />
                      {tCampuses('callContact')}
                    </a>
                    <a
                      href={buildWhatsAppDirectUrl(campus.contact_phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center rounded-full border border-[var(--ink)] bg-transparent px-3.5 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
                    >
                      {tCampuses('whatsappContact')} ↗
                    </a>
                  </div>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
      )}
    </section>
  );
}
