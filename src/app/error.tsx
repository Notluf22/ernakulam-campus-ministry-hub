'use client';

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
      <p className="text-[11px] font-semibold tracking-[0.18em] text-[var(--muted)] uppercase">
        ERROR
      </p>
      <h1 className="mt-3 max-w-md text-2xl font-semibold tracking-[-0.025em] text-[var(--ink)] sm:text-3xl">
        {tErrors('generic')}
      </h1>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[var(--accent)] px-6 py-2.5 text-sm font-semibold text-[var(--accent-ink)] transition-opacity hover:opacity-90"
        >
          {tCommon('retry')}
        </button>
        <Link
          href="/"
          className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 py-2.5 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
        >
          {tNav('events')}
        </Link>
      </div>
    </div>
  );
}
