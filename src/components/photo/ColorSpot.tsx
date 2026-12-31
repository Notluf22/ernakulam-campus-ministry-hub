'use client';
// Desktop (mouse hover): black-and-white photo that blooms into rich colour under the cursor.
// Mobile (touch): full-colour by default with the overlay hidden via CSS (display: none).
// Pointer coordinates are written directly to the overlay's CSS vars so mouse movement never re-renders React.
import { useRef, type PointerEvent } from 'react';
import s from './photo.module.css';

export function ColorSpot({
  src,
  alt,
  loading,
  fetchPriority,
  sizes,
}: {
  src: string;
  alt: string;
  loading: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  sizes?: string;
}) {
  const layer = useRef<HTMLImageElement>(null);

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const el = layer.current;
    if (!el || e.pointerType !== 'mouse') return;
    // offsetX/Y are in the photo's own space, so tilted photos stay lined up with the pointer.
    el.style.setProperty('--x', `${e.nativeEvent.offsetX}px`);
    el.style.setProperty('--y', `${e.nativeEvent.offsetY}px`);
  };

  return (
    <div className={s.spot} onPointerEnter={follow} onPointerMove={follow}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={s.img}
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        fetchPriority={fetchPriority}
        sizes={sizes}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={layer}
        className={`${s.imgColor} ${s.spotColor}`}
        src={src}
        alt=""
        aria-hidden="true"
        loading={loading}
        decoding="async"
        sizes={sizes}
      />
    </div>
  );
}
