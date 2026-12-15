'use client';

import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { LockIcon, PhoneIcon, SearchIcon } from '@/components/Icons';
import { formatEventTime, formatWeekdayName } from '@/lib/dates';
import {
  getLocalizedCampusName,
  type Campus,
  type CampusCategory,
} from '@/lib/types';

export interface TeamCampusDirectoryProps {
  campuses: Campus[];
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

export function TeamCampusDirectory({ campuses }: TeamCampusDirectoryProps) {
  const tCampuses = useTranslations('campuses');

  const [tierFilter, setTierFilter] = useState<'all' | CampusCategory>('all');
  const [cctFilter, setCctFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const cctOptions = useMemo(() => {
    const set = new Set<string>();
    for (const c of campuses) {
      if (c.cct_responsible?.trim()) {
        set.add(c.cct_responsible.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [campuses]);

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
          <LockIcon className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
            {tCampuses('teamDirectoryTitle')} · {String(campuses.length).padStart(2, '0')}
          </h2>
        </div>
        <p className="text-xs text-[var(--muted)]">
          {tCampuses('teamDirectorySubtitle')}
        </p>
      </div>

      {/* Controls */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-3">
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
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
                }`}
              >
                <span>{pill.label}</span>
                <span className={`text-[11px] tabular-nums ${active ? 'opacity-80' : ''}`}>
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tCampuses('searchPlaceholder')}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2 pr-3.5 pl-10 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/70 focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <select
            aria-label={tCampuses('filterByCct')}
            value={cctFilter}
            onChange={(e) => setCctFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="all">{tCampuses('allCct')}</option>
            {cctOptions.map((cct) => (
              <option key={cct} value={cct}>
                CCT · {cct}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)] tabular-nums">
        {String(filtered.length).padStart(2, '0')} / {String(campuses.length).padStart(2, '0')}
      </p>

      {/* Directory Index */}
      <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
        {filtered.map((campus) => (
          <article key={campus.id} className="p-4 sm:p-5 space-y-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    {campus.code}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                      campus.category === 'core_team_campus'
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]'
                    }`}
                  >
                    {campus.category === 'core_team_campus'
                      ? tCampuses('tierCoreTeam')
                      : tCampuses('tierJyPresence')}
                  </span>
                  {campus.cct_responsible && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                      {tCampuses('cctResponsible')}: {campus.cct_responsible}
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-semibold text-[var(--ink)]">
                  {getLocalizedCampusName(campus, 'en')}
                </h3>
                <p className="text-xs text-[var(--muted)]">{campus.area}</p>
              </div>
            </div>

            {/* Schedules */}
            {(campus.gathering_day || campus.core_meeting_day) && (
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--muted)]">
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
                    <strong className="font-medium text-indigo-700 dark:text-indigo-300">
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
                <span className="text-xs text-[var(--muted)]">
                  {tCampuses('contactPerson')}:{' '}
                  <strong className="font-medium text-[var(--ink)]">
                    {campus.contact_person || '—'}
                  </strong>
                  {campus.contact_phone && (
                    <span className="ml-2 font-mono text-[11px] text-[var(--muted)]">
                      {campus.contact_phone}
                    </span>
                  )}
                </span>

                {campus.contact_phone && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={`tel:${campus.contact_phone.replace(/\s+/g, '')}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 text-xs font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90"
                    >
                      <PhoneIcon className="h-3.5 w-3.5" />
                      {tCampuses('callContact')}
                    </a>
                    <a
                      href={buildWhatsAppDirectUrl(campus.contact_phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)]"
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
    </section>
  );
}
