'use client';
// Interactive contact sheet grid with tap-to-colour Paper & Ink lightbox modal.

import { useCallback, useEffect, useState } from 'react';
import type { PhotoSpot } from '@/lib/photos';
import { XIcon } from '@/components/Icons';
import { Photo } from './Photo';
import s from './ContactSheet.module.css';

export interface ContactSheetLabels {
  tapHint: string;
  close: string;
  prev: string;
  next: string;
}

export function ContactSheetGrid({
  spots,
  circledIndex,
  labels,
}: {
  spots: readonly PhotoSpot[];
  circledIndex: number;
  labels: ContactSheetLabels;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const close = useCallback(() => setActiveIndex(null), []);

  const showPrev = useCallback(() => {
    setActiveIndex((cur) => (cur === null ? null : (cur - 1 + spots.length) % spots.length));
  }, [spots.length]);

  const showNext = useCallback(() => {
    setActiveIndex((cur) => (cur === null ? null : (cur + 1) % spots.length));
  }, [spots.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        showPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        showNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeIndex, close, showPrev, showNext]);

  const activeSpot = activeIndex !== null ? spots[activeIndex] : null;

  return (
    <>
      <p className={s.tapHint}>{labels.tapHint}</p>

      <div className={`${s.grid} reveal`}>
        {spots.map((spot, i) => (
          <figure key={spot.label} className={s.cell}>
            <button
              type="button"
              onClick={() => setActiveIndex(i)}
              aria-label={`${spot.label} — ${labels.tapHint}`}
              className={s.frameBtn}
            >
              {i === circledIndex ? <CircleMark /> : null}
              <div className={s.clip}>
                <Photo spot={spot} dark />
              </div>
            </button>
          </figure>
        ))}
      </div>

      {activeSpot && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeSpot.label}
          className={s.lightboxBackdrop}
          onClick={close}
        >
          <div className={s.lightboxPanel} onClick={(e) => e.stopPropagation()}>
            <div className={s.lightboxTop}>
              <span className={s.lightboxCounter}>
                {String(activeIndex + 1).padStart(2, '0')}{' '}
                <span className="text-[var(--red-on-film)]">/</span>{' '}
                {String(spots.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={close}
                aria-label={labels.close}
                className={s.lightboxIconBtn}
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>

            <div className={s.lightboxStage}>
              {activeSpot.src ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={activeSpot.src}
                  alt={activeSpot.alt}
                  decoding="async"
                  className={s.lightboxImg}
                />
              ) : (
                <div className={s.lightboxEmpty}>{activeSpot.label}</div>
              )}
            </div>

            <div className={s.lightboxFooter}>
              <div className="min-w-0">
                <p className={s.lightboxLabel}>{activeSpot.label}</p>
                <p className={s.lightboxAlt}>{activeSpot.alt}</p>
              </div>
              <div className={s.lightboxNav}>
                <button
                  type="button"
                  onClick={showPrev}
                  aria-label={labels.prev}
                  className={s.lightboxIconBtn}
                >
                  <span aria-hidden="true">←</span>
                </button>
                <button
                  type="button"
                  onClick={showNext}
                  aria-label={labels.next}
                  className={s.lightboxIconBtn}
                >
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function CircleMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 140"
      preserveAspectRatio="none"
      className={s.mark}
    >
      <path
        d="M30 20 C 90 -4, 190 8, 188 64 C 186 120, 80 138, 26 112 C -8 94, 4 40, 52 16"
        fill="none"
        stroke="var(--red-on-film)"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
