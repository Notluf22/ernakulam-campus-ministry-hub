'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState, useTransition } from 'react';
import { upsertCampusAction } from '@/app/actions';
import {
  CheckIcon,
  LockIcon,
  PhoneIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from '@/components/Icons';
import { formatEventTime, formatWeekdayName } from '@/lib/dates';
import {
  getLocalizedCampusName,
  type Campus,
  type CampusCategory,
} from '@/lib/types';

export interface AdminCampusesTabProps {
  campuses: Campus[];
  cctMembers?: string[];
}

interface CampusFormState {
  id?: string;
  code: string;
  name_en: string;
  short_name: string;
  area: string;
  maps_url: string;
  category: CampusCategory;
  contact_person: string;
  contact_phone: string;
  gathering_day: string;
  gathering_time: string;
  welcome_note: string;
  whatsapp_group_url: string;
  core_meeting_day: string;
  core_meeting_time: string;
  cct_responsible: string;
  is_active: boolean;
}

const EMPTY_FORM: CampusFormState = {
  code: '',
  name_en: '',
  short_name: '',
  area: '',
  maps_url: '',
  category: 'core_team_campus',
  contact_person: '',
  contact_phone: '',
  gathering_day: '',
  gathering_time: '',
  welcome_note: '',
  whatsapp_group_url: '',
  core_meeting_day: '',
  core_meeting_time: '',
  cct_responsible: '',
  is_active: true,
};

const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function buildWhatsAppDirectUrl(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = `91${digits.slice(1)}`;
  } else if (digits.length === 10) {
    digits = `91${digits}`;
  }
  return `https://wa.me/${digits}`;
}

export function AdminCampusesTab({
  campuses,
  cctMembers = [],
}: AdminCampusesTabProps) {
  const router = useRouter();
  const tAdmin = useTranslations('admin');
  const tCampuses = useTranslations('campuses');
  const tCommon = useTranslations('common');

  const [tierFilter, setTierFilter] = useState<'all' | CampusCategory>('all');
  const [cctFilter, setCctFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<CampusFormState | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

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

  const filteredCampuses = useMemo(() => {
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

  function openCreate() {
    setFeedback(null);
    setEditing({ ...EMPTY_FORM });
  }

  function openEdit(c: Campus) {
    setFeedback(null);
    setEditing({
      id: c.id,
      code: c.code,
      name_en: c.name_en,
      short_name: c.short_name,
      area: c.area,
      maps_url: c.maps_url ?? '',
      category: c.category ?? 'core_team_campus',
      contact_person: c.contact_person ?? '',
      contact_phone: c.contact_phone ?? '',
      gathering_day: c.gathering_day ?? '',
      gathering_time: c.gathering_time ? c.gathering_time.slice(0, 5) : '',
      welcome_note: c.welcome_note ?? '',
      whatsapp_group_url: c.whatsapp_group_url ?? '',
      core_meeting_day: c.core_meeting_day ?? '',
      core_meeting_time: c.core_meeting_time ? c.core_meeting_time.slice(0, 5) : '',
      cct_responsible: c.cct_responsible ?? '',
      is_active: c.is_active,
    });
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setFeedback(null);

    startTransition(async () => {
      const res = await upsertCampusAction({
        id: editing.id,
        code: editing.code.trim(),
        name_en: editing.name_en.trim(),
        short_name: editing.short_name.trim(),
        area: editing.area.trim(),
        maps_url: editing.maps_url.trim() || null,
        category: editing.category,
        contact_person: editing.contact_person.trim() || null,
        contact_phone: editing.contact_phone.trim() || null,
        gathering_day: editing.gathering_day.trim() || null,
        gathering_time: editing.gathering_time.trim() || null,
        welcome_note: editing.welcome_note.trim() || null,
        whatsapp_group_url: editing.whatsapp_group_url.trim() || null,
        core_meeting_day: editing.core_meeting_day.trim() || null,
        core_meeting_time: editing.core_meeting_time.trim() || null,
        cct_responsible: editing.cct_responsible.trim() || null,
        is_active: editing.is_active,
      });

      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Failed to save campus.' });
        return;
      }
      setEditing(null);
      setFeedback({ type: 'ok', text: `${tCommon('save')} ✓` });
      router.refresh();
    });
  }

  const inputBase =
    'min-h-[44px] w-full text-sm text-[var(--ink)] focus:border-[var(--red)] focus:outline-none border-0 border-b border-[var(--ink)] bg-transparent rounded-none px-0';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="display text-[clamp(36px,4.4vw,56px)]">
          {tAdmin('campusesTitle')}{' '}<span className="text-[var(--red)]">{String(campuses.length).padStart(2, '0')}</span>
        </h2>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90"
        >
          <PlusIcon className="h-4 w-4" />
          {tAdmin('addCampus')}
        </button>
      </div>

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

      {/* Tier Filter Pills + Search + CCT Filter */}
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

      {/* Add / Edit Campus Form (English-only) */}
      {editing && (
        <form
          onSubmit={handleSave}
          className="border-[var(--accent)] py-5 space-y-4 border-t border-[var(--ink)]"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              {editing.id ? tAdmin('editCampus') : tAdmin('addCampus')}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
              aria-label={tCommon('close')}
            >
              <XIcon className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="block text-sm font-medium text-[var(--ink)]">
                {tAdmin('campusCode')}
              </label>
              <input
                type="text"
                required
                maxLength={20}
                value={editing.code}
                onChange={(e) =>
                  setEditing({ ...editing, code: e.target.value.toUpperCase() })
                }
                placeholder="MEC"
                className={inputBase}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-medium text-[var(--ink)]">
                {tCampuses('categoryLabel')}
              </label>
              <select
                value={editing.category}
                onChange={(e) =>
                  setEditing({ ...editing, category: e.target.value as CampusCategory })
                }
                className={inputBase}
              >
                <option value="core_team_campus">{tCampuses('tierCoreTeam')}</option>
                <option value="jy_presence">{tCampuses('tierJyPresence')}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-medium text-[var(--ink)]">
                {tAdmin('campusShortName')}
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={editing.short_name}
                onChange={(e) => setEditing({ ...editing, short_name: e.target.value })}
                placeholder="Model Engg"
                className={inputBase}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-medium text-[var(--ink)]">
                {tAdmin('campusArea')}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={editing.area}
                onChange={(e) => setEditing({ ...editing, area: e.target.value })}
                placeholder="Thrikkakara"
                className={inputBase}
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-sm font-medium text-[var(--ink)]">
                Campus Full Name
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={editing.name_en}
                onChange={(e) => setEditing({ ...editing, name_en: e.target.value })}
                className={inputBase}
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-sm font-medium text-[var(--ink)]">
                {tAdmin('campusMapsUrl')}
              </label>
              <input
                type="url"
                maxLength={500}
                value={editing.maps_url}
                onChange={(e) => setEditing({ ...editing, maps_url: e.target.value })}
                placeholder="https://maps.google.com/..."
                className={inputBase}
              />
            </div>

            {/* Public Gathering Schedule */}
            <div className="space-y-1">
              <label className="block text-sm font-medium text-[var(--ink)]">
                {tAdmin('campusGatheringDay')}
              </label>
              <select
                value={editing.gathering_day}
                onChange={(e) => setEditing({ ...editing, gathering_day: e.target.value })}
                className={inputBase}
              >
                <option value="">—</option>
                {WEEKDAYS.map((d) => (
                  <option key={d} value={d}>
                    {formatWeekdayName(d, 'en')}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-medium text-[var(--ink)]">
                {tAdmin('campusGatheringTime')}
              </label>
              <input
                type="time"
                value={editing.gathering_time}
                onChange={(e) =>
                  setEditing({ ...editing, gathering_time: e.target.value })
                }
                className={inputBase}
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-sm font-medium text-[var(--ink)]">
                {tCampuses('contactPersonLabel')}
              </label>
              <input
                type="text"
                maxLength={120}
                value={editing.contact_person}
                onChange={(e) =>
                  setEditing({ ...editing, contact_person: e.target.value })
                }
                placeholder="e.g. Jacob"
                className={inputBase}
              />
            </div>

            {/* Public Fresher Welcome Fields */}
            <div className="space-y-1 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="campus-welcome-note"
                  className="block text-sm font-medium text-[var(--ink)]"
                >
                  {tCampuses('welcomeNoteLabel')}
                </label>
                <span className="text-[12px] text-[var(--muted)] tabular-nums">
                  {editing.welcome_note.length}/500
                </span>
              </div>
              <textarea
                id="campus-welcome-note"
                rows={2}
                maxLength={500}
                value={editing.welcome_note}
                onChange={(e) =>
                  setEditing({ ...editing, welcome_note: e.target.value })
                }
                placeholder={tCampuses('welcomeNotePlaceholder')}
                className="min-h-[72px] w-full resize-y border-0 border-b border-[var(--ink)] bg-transparent px-0 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/70 focus:border-[var(--red)] focus:outline-none rounded-none"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label
                htmlFor="campus-whatsapp-group-url"
                className="block text-sm font-medium text-[var(--ink)]"
              >
                {tCampuses('whatsappGroupUrlLabel')}
              </label>
              <input
                id="campus-whatsapp-group-url"
                type="url"
                maxLength={300}
                value={editing.whatsapp_group_url}
                onChange={(e) =>
                  setEditing({ ...editing, whatsapp_group_url: e.target.value })
                }
                placeholder={tCampuses('whatsappGroupUrlPlaceholder')}
                className={inputBase}
              />
            </div>

            {/* Private Team-Only Fields Box */}
            <div className="sm:col-span-2 border-[var(--ink)] py-4 space-y-3.5 border-t">
              <div className="flex items-center gap-1.5 text-[13px] font-medium text-[var(--ink)]">
                <LockIcon className="h-3.5 w-3.5" />
                <span>{tCampuses('teamDirectoryTitle')}</span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-[var(--ink)]">
                    {tCampuses('contactPhoneLabel')}
                  </label>
                  <input
                    type="tel"
                    maxLength={25}
                    value={editing.contact_phone}
                    onChange={(e) =>
                      setEditing({ ...editing, contact_phone: e.target.value })
                    }
                    placeholder="9847000000"
                    className={inputBase}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-sm font-medium text-[var(--ink)]">
                    {tCampuses('cctResponsibleLabel')}
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    list="cct-members-list"
                    value={editing.cct_responsible}
                    onChange={(e) =>
                      setEditing({ ...editing, cct_responsible: e.target.value })
                    }
                    placeholder="e.g. Fulton"
                    className={inputBase}
                  />
                  <datalist id="cct-members-list">
                    {cctOptions.map((member) => (
                      <option key={member} value={member} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1">
                  <label className="block text-sm font-medium text-[var(--ink)]">
                    {tAdmin('campusCoreDay')}
                  </label>
                  <select
                    value={editing.core_meeting_day}
                    onChange={(e) =>
                      setEditing({ ...editing, core_meeting_day: e.target.value })
                    }
                    className={inputBase}
                  >
                    <option value="">—</option>
                    {WEEKDAYS.map((d) => (
                      <option key={d} value={d}>
                        {formatWeekdayName(d, 'en')}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-sm font-medium text-[var(--ink)]">
                    {tCampuses('coreMeetingTimeLabel')}
                  </label>
                  <input
                    type="time"
                    value={editing.core_meeting_time}
                    onChange={(e) =>
                      setEditing({ ...editing, core_meeting_time: e.target.value })
                    }
                    className={inputBase}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-end">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 bg-[var(--surface-muted)] px-4 text-sm font-medium text-[var(--ink)]">
                <input
                  type="checkbox"
                  checked={editing.is_active}
                  onChange={(e) =>
                    setEditing({ ...editing, is_active: e.target.checked })
                  }
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span>{editing.is_active ? tAdmin('active') : tAdmin('inactive')}</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="min-h-[42px] rounded-full border border-[var(--ink)] px-5 text-sm font-medium text-[var(--ink)] hover:border-[var(--ink)]"
            >
              {tCommon('cancel')}
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-ink)] hover:opacity-90 disabled:opacity-50"
            >
              <CheckIcon className="h-3.5 w-3.5" />
              {isPending ? tCommon('saving') : tCommon('save')}
            </button>
          </div>
        </form>
      )}

      <p className="text-[13px] font-medium text-[var(--muted)] tabular-nums">
        {String(filteredCampuses.length).padStart(2, '0')} /{' '}
        {String(campuses.length).padStart(2, '0')}
      </p>

      {/* Campus Directory */}
      {filteredCampuses.length === 0 ? (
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
        {filteredCampuses.map((c) => (
          <div
            key={c.id}
            className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-semibold uppercase tracking-wider text-[var(--ink)]">
                  {c.code}
                </span>
                <span
                  className={`inline-flex items-center text-sm text-[13px] font-semibold text-[var(--muted)] ${
                    c.category === 'core_team_campus'
                      ? 'text-[var(--ink)]'
                      : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]'
                  }`}
                >
                  {c.category === 'core_team_campus'
                    ? tCampuses('tierCoreTeam')
                    : tCampuses('tierJyPresence')}
                </span>
                {c.cct_responsible && (
                  <span className="inline-flex items-center gap-1 text-[var(--ink)] text-[13px] font-semibold">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink)]" />
                    CCT · {c.cct_responsible}
                  </span>
                )}
                {c.welcome_note && (
                  <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink)]">
                    Welcome note
                  </span>
                )}
                {c.whatsapp_group_url && (
                  <span className="inline-flex items-center rounded-full border border-[var(--ink)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink)]">
                    WhatsApp
                  </span>
                )}
                {!c.is_active && (
                  <span className="inline-flex items-center text-sm text-[var(--muted)] text-[13px] font-semibold">
                    {tAdmin('inactive')}
                  </span>
                )}
              </div>

              <div>
                <p className="text-sm font-semibold text-[var(--ink)]">
                  {getLocalizedCampusName(c, 'en')}
                </p>
                <p className="text-sm text-[var(--muted)]">
                  {c.area}
                  {c.gathering_day
                    ? ` · ${tCampuses('weeklyGathering')}: ${formatWeekdayName(
                        c.gathering_day,
                        'en',
                      )}${c.gathering_time ? ` ${formatEventTime(c.gathering_time, 'en')}` : ''}`
                    : ''}
                  {c.core_meeting_day
                    ? ` · ${tCampuses('coreMeetingSchedule')}: ${formatWeekdayName(
                        c.core_meeting_day,
                        'en',
                      )}${c.core_meeting_time ? ` ${formatEventTime(c.core_meeting_time, 'en')}` : ''}`
                    : ''}
                </p>
              </div>

              {(c.contact_person || c.contact_phone) && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-sm">
                  {c.contact_person && (
                    <span className="text-[var(--muted)]">
                      {tCampuses('contactPerson')}:{' '}
                      <strong className="font-medium text-[var(--ink)]">
                        {c.contact_person}
                      </strong>
                    </span>
                  )}
                  {c.contact_phone && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={`tel:${c.contact_phone.replace(/\s+/g, '')}`}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--ink)] bg-[var(--surface-muted)] px-2.5 text-[13px] font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
                      >
                        <PhoneIcon className="h-3 w-3" />
                        {c.contact_phone}
                      </a>
                      <a
                        href={buildWhatsAppDirectUrl(c.contact_phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[32px] items-center rounded-full border border-[var(--ink)] px-2.5 text-[13px] font-medium text-[var(--ink)] transition-colors hover:bg-[var(--surface-muted)]"
                      >
                        {tCampuses('whatsappContact')} ↗
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openEdit(c)}
              className="inline-flex min-h-[40px] shrink-0 items-center self-start rounded-full border border-[var(--ink)] bg-transparent px-4 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
            >
              {tCommon('edit')}
            </button>
          </div>
        ))}
      </div>
      )}
    </div>
  );
}
