// Event title and description; English first, Malayalam when English is missing.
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
        className={`display rise text-[clamp(48px,7vw,104px)] ${
          isCancelled ? 'line-through decoration-[var(--red)] decoration-4' : ''
        }`}
      >
        {activeTitle}
      </h1>

      {activeDescription && (
        <p className="whitespace-pre-line text-[17px] leading-relaxed text-[var(--ink)] sm:text-lg">
          {activeDescription}
        </p>
      )}
    </div>
  );
}
