'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/locale';
import { buildWhatsAppShareUrl } from '@/lib/share';
import type { EventWithCampus } from '@/lib/types';
import {
  CalendarIcon,
  CheckIcon,
  CopyIcon,
  MapPinIcon,
  PhoneIcon,
  ShareIcon,
} from '@/components/Icons';

interface ShareActionsProps {
  event: EventWithCampus;
  locale?: Locale;
  siteUrl?: string;
}

export function ShareActions({ event, siteUrl }: ShareActionsProps) {
  const tCommon = useTranslations('common');
  const tEvents = useTranslations('events');
  const [copied, setCopied] = useState(false);

  const mapsUrl = event.maps_url || event.campus?.maps_url || null;
  const whatsappUrl = buildWhatsAppShareUrl(event, 'en', siteUrl);
  const icsUrl = `/api/events/${event.id}/ics`;
  const cleanPhone = event.contact_phone?.replace(/[^+\d]/g, '') || null;

  async function handleCopyLink() {
    const url =
      typeof window !== 'undefined'
        ? window.location.href
        : siteUrl
          ? `${siteUrl.replace(/\/$/, '')}/events/${event.id}`
          : `/events/${event.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard API unavailable in insecure context
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      {/* Primary CTA: Open in Google Maps (external link-out ONLY) */}
      {mapsUrl && (
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group inline-flex min-h-[50px] w-full items-center justify-between gap-3 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-[var(--accent-ink)] transition-opacity hover:opacity-90"
        >
          <span className="inline-flex items-center gap-2.5">
            <MapPinIcon className="h-4 w-4 shrink-0" />
            <span>{tCommon('openMaps')}</span>
          </span>
          <span
            className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          >
            ↗
          </span>
        </a>
      )}

      {/* Share on WhatsApp */}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-[48px] w-full items-center justify-between gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 py-3 text-sm font-medium text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
      >
        <span className="inline-flex items-center gap-2.5">
          <ShareIcon className="h-4 w-4 shrink-0" />
          <span>{tEvents('shareWhatsApp')}</span>
        </span>
        <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
      </a>

      {/* Add to Calendar (.ics download) */}
      <a
        href={icsUrl}
        download
        className="inline-flex min-h-[48px] w-full items-center justify-between gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 py-3 text-sm font-medium text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
      >
        <span className="inline-flex items-center gap-2.5">
          <CalendarIcon className="h-4 w-4 shrink-0" />
          <span>{tEvents('addToCalendar')} (.ics)</span>
        </span>
        <span className="text-xs text-[var(--muted)]" aria-hidden="true">
          ↓
        </span>
      </a>

      {/* Call Contact (if phone present) */}
      {cleanPhone && (
        <a
          href={`tel:${cleanPhone}`}
          className="inline-flex min-h-[48px] w-full items-center justify-between gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 py-3 text-sm font-medium text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
        >
          <span className="inline-flex min-w-0 items-center gap-2.5">
            <PhoneIcon className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {event.contact_name
                ? `${tEvents('contact')}: ${event.contact_name}`
                : event.contact_phone}
            </span>
          </span>
          <span className="shrink-0 text-xs text-[var(--muted)]" aria-hidden="true">
            ↗
          </span>
        </a>
      )}

      {/* Copy Link utility */}
      <button
        type="button"
        onClick={handleCopyLink}
        className="inline-flex min-h-[48px] w-full items-center justify-between gap-3 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-6 py-3 text-sm font-medium text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)]"
      >
        <span className="inline-flex items-center gap-2.5">
          {copied ? (
            <>
              <CheckIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-700 dark:text-emerald-300">
                {tCommon('copied')}
              </span>
            </>
          ) : (
            <>
              <CopyIcon className="h-4 w-4 text-[var(--muted)]" />
              <span>{tCommon('copyLink')}</span>
            </>
          )}
        </span>
      </button>
    </div>
  );
}
