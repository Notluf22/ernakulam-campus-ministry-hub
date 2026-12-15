'use client';

import { useMemo, useState } from 'react';
import type { Locale } from '@/i18n/locale';
import { formatEventDate } from '@/lib/dates';
import type { EventWithCampus } from '@/lib/types';
import { ChevronRightIcon } from '@/components/Icons';
import { EventCard, type EventCardLabels } from './EventCard';

interface MonthCalendarProps {
  events: EventWithCampus[];
  locale?: Locale;
  todayIst: string;
  labels: EventCardLabels;
  emptyTitle: string;
  emptyBody: string;
  todayLabel: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export function MonthCalendar({
  events,
  todayIst,
  labels,
  emptyTitle,
  emptyBody,
  todayLabel,
}: MonthCalendarProps) {
  const [initY, initM] = todayIst.split('-').map(Number);
  const [viewYear, setViewYear] = useState(initY || 2026);
  const [viewMonth, setViewMonth] = useState((initM || 1) - 1);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, EventWithCampus[]>();
    for (const ev of events) {
      const list = map.get(ev.event_date);
      if (list) {
        list.push(ev);
      } else {
        map.set(ev.event_date, [ev]);
      }
    }
    return map;
  }, [events]);

  const weekdayHeaders = useMemo(() => {
    const fmt = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
    });
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(Date.UTC(2026, 0, 4 + i, 6, 30, 0));
      return fmt.format(dt);
    });
  }, []);

  const monthHeading = useMemo(() => {
    const dt = new Date(Date.UTC(viewYear, viewMonth, 15, 6, 30, 0));
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      month: 'long',
      year: 'numeric',
    }).format(dt);
  }, [viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const cells: Array<{ key: string; day: number | null; dateStr: string | null }> = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ key: `empty-start-${i}`, day: null, dateStr: null });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = toDateKey(viewYear, viewMonth, day);
      cells.push({ key: dateStr, day, dateStr });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ key: `empty-end-${cells.length}`, day: null, dateStr: null });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthPrefix = `${viewYear}-${pad2(viewMonth + 1)}-`;

  const displayedEvents = useMemo(() => {
    if (selectedDate) {
      return eventsByDate.get(selectedDate) ?? [];
    }
    return events.filter((e) => e.event_date.startsWith(monthPrefix));
  }, [selectedDate, eventsByDate, events, monthPrefix]);

  function goPrevMonth() {
    setSelectedDate(null);
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function goNextMonth() {
    setSelectedDate(null);
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function goToday() {
    setViewYear(initY || 2026);
    setViewMonth((initM || 1) - 1);
    setSelectedDate(todayIst);
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Previous month"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
          >
            <ChevronRightIcon className="h-4 w-4 rotate-180" />
          </button>

          <div className="flex flex-col items-center">
            <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-xl">
              {monthHeading}
            </h2>
            <button
              type="button"
              onClick={goToday}
              className="mt-0.5 text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase underline underline-offset-4 transition-colors hover:text-[var(--ink)]"
            >
              {todayLabel}
            </button>
          </div>

          <button
            type="button"
            onClick={goNextMonth}
            aria-label="Next month"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
          >
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-2 grid grid-cols-7 gap-1 text-center">
          {weekdayHeaders.map((wd, idx) => (
            <div
              key={idx}
              className="py-1.5 text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase"
            >
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell) => {
            if (!cell.dateStr || cell.day === null) {
              return <div key={cell.key} className="min-h-[46px]" />;
            }

            const dayEvents = eventsByDate.get(cell.dateStr) ?? [];
            const isToday = cell.dateStr === todayIst;
            const isSelected = cell.dateStr === selectedDate;
            const hasEvents = dayEvents.length > 0;

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() =>
                  setSelectedDate((prev) => (prev === cell.dateStr ? null : cell.dateStr))
                }
                aria-pressed={isSelected}
                aria-label={`${formatEventDate(cell.dateStr, 'en')}${
                  hasEvents ? `, ${dayEvents.length}` : ''
                }`}
                className="group flex min-h-[48px] flex-col items-center justify-center rounded-xl transition-colors hover:bg-[var(--surface-muted)]"
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-medium transition-colors ${
                    isSelected
                      ? 'bg-[var(--accent)] font-semibold text-[var(--accent-ink)]'
                      : isToday
                        ? 'ring-1 ring-[var(--accent)] font-semibold text-[var(--ink)]'
                        : hasEvents
                          ? 'font-semibold text-[var(--ink)]'
                          : 'text-[var(--muted)]'
                  }`}
                >
                  {cell.day}
                </span>
                <span className="mt-1 flex h-1.5 items-center justify-center gap-1">
                  {dayEvents.slice(0, 3).map((ev) => {
                    const dotColor =
                      ev.status === 'cancelled'
                        ? 'bg-rose-500'
                        : ev.event_type === 'core_team_meeting'
                          ? 'bg-indigo-500'
                          : ev.event_type === 'celebration'
                            ? 'bg-emerald-600 dark:bg-emerald-400'
                            : 'bg-[var(--accent)]';
                    return (
                      <span
                        key={ev.id}
                        className={`h-1.5 w-1.5 rounded-full ${dotColor}`}
                      />
                    );
                  })}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
          <h3 className="text-xs font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
            {selectedDate
              ? formatEventDate(selectedDate, 'en', { weekday: 'long', includeYear: true })
              : monthHeading}
          </h3>
          {selectedDate && (
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="min-h-[36px] rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
            >
              Whole month
            </button>
          )}
        </div>

        {displayedEvents.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-6 py-10 text-center">
            <p className="text-sm font-semibold text-[var(--ink)]">{emptyTitle}</p>
            <p className="mt-1 text-sm text-[var(--muted)]">{emptyBody}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {displayedEvents.map((event) => (
              <EventCard key={event.id} event={event} labels={labels} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
