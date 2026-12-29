'use client';
// Error boundary: plain explanation, a retry and a way back to the events.

import Link from 'next/link';
import { useTranslations } from 'next-intl';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const tErrors = useTranslations('errors');
  const tCommon = useTranslations('common');
  const tNav = useTranslations('nav');

  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center px-4 py-16 text-center">
      <p aria-hidden="true" className="display text-[96px] text-[var(--red)]">{'//'}</p>
      <h1 className="slab mt-3 max-w-md text-3xl leading-snug sm:text-4xl">
        {tErrors('generic')}
      </h1>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="btn"
        >
          {tCommon('retry')}
        </button>
        <Link
          href="/events"
          className="btn btn-ghost"
        >
          {tNav('events')}
        </Link>
      </div>
    </div>
  );
}
