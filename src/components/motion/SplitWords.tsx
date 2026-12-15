// Splits a headline into words that rise out of a mask one after another; the motion lives in motion.css (.split-word).
import { Fragment, type CSSProperties } from 'react';

export function SplitWords({ text, start = 0, step = 45 }: { text: string; start?: number; step?: number }) {
  const words = text.split(' ');
  return (
    <>
      {words.map((word, i) => (
        <Fragment key={i}>
          <span className="split-word">
            <span style={{ '--d': `${start + i * step}ms` } as CSSProperties}>{word}</span>
          </span>
          {i < words.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </>
  );
}

/** Delay after the last word of `text`, for whatever should land next. */
export function afterWords(text: string, start = 0, step = 45): number {
  return start + text.split(' ').length * step;
}
