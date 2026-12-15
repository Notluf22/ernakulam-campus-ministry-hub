import type { Locale } from '@/i18n/locale';

interface EventBilingualContentProps {
  titleEn: string | null;
  titleMl: string | null;
  descriptionEn: string | null;
  descriptionMl: string | null;
  initialLocale?: Locale;
  isCancelled: boolean;
}

export function EventBilingualContent({
  titleEn,
  titleMl,
  descriptionEn,
  descriptionMl,
  isCancelled,
}: EventBilingualContentProps) {
  const activeTitle =
    titleEn?.trim() || titleMl?.trim() || 'Untitled Event';

  const activeDescription =
    descriptionEn?.trim() || descriptionMl?.trim() || null;

  return (
    <div className="space-y-5">
      <h1
        className={`text-3xl leading-[1.08] font-semibold tracking-[-0.03em] text-[var(--ink)] sm:text-5xl ${
          isCancelled ? 'line-through decoration-rose-500/80 decoration-2' : ''
        }`}
      >
        {activeTitle}
      </h1>

      {activeDescription && (
        <p className="whitespace-pre-line text-[15px] leading-relaxed text-[var(--muted)] sm:text-lg">
          {activeDescription}
        </p>
      )}
    </div>
  );
}
