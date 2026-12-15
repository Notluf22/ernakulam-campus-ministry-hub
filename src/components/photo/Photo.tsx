// One photo spot: the photo in black and white, or a labelled placeholder until one is added.
// Uses a plain <img> so Supabase poster URLs work without image-domain config.
import type { CSSProperties } from 'react';
import type { PhotoSpot } from '@/lib/photos';
import s from './photo.module.css';

type Props = { spot: PhotoSpot; dark?: boolean; priority?: boolean; color?: boolean };

export function Photo({ spot, dark = false, priority = false, color = false }: Props) {
  if (!spot.src) {
    return (
      <div className={`${s.empty} ${dark ? s.emptyDark : ''}`} role="img" aria-label={spot.alt}>
        {spot.label}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={color ? s.imgColor : s.img}
      src={spot.src}
      alt={spot.alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}

export function Tape({ style }: { style: CSSProperties }) {
  return <span aria-hidden="true" className={s.tape} style={style} />;
}

export function Dots({ opacity = 0.5 }: { opacity?: number }) {
  return <span aria-hidden="true" className={s.dots} style={{ opacity }} />;
}
