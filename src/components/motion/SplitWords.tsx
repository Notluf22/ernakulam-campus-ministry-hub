// Splits a headline into words that rise out of a mask one after another; the motion lives in motion.css (.split-word).
import { Fragment, type CSSProperties, type ReactNode } from 'react';

/** `tail` (e.g. a red full stop) rides inside the last word, so it can never wrap onto a line of its own. */
export function SplitWords({
  text,
  start = 0,
  step = 45,
  tail,
}: {
  text: string;
  start?: number;
  step?: number;
  tail?: ReactNode;
}) {
  const words = text.split(' ');
  return (
    <>
      {words.map((word, i) => (
        <Fragment key={i}>
          <span className="split-word">
            <span style={{ '--d': `${start + i * step}ms` } as CSSProperties}>
              {word}
              {i === words.length - 1 ? tail : null}
            </span>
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
