// One photo spot: black and white with colour under the pointer, or a labelled placeholder until one is added.
// Uses a plain <img> so Supabase poster URLs work without image-domain config.
import type { CSSProperties } from 'react';
import type { PhotoSpot } from '@/lib/photos';
import { ColorSpot } from './ColorSpot';
import s from './photo.module.css';

type Props = {
  spot: PhotoSpot;
  dark?: boolean;
  priority?: boolean;
  /** Responsive sizes hint for mobile 4G bandwidth efficiency. */
  sizes?: string;
  /** Always in colour. */
  color?: boolean;
  /** Always black and white: for photos behind text or under a tint. */
  still?: boolean;
};

export function Photo({
  spot,
  dark = false,
  priority = false,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
  color = false,
  still = false,
}: Props) {
  if (!spot.src) {
    return (
      <div className={`${s.empty} ${dark ? s.emptyDark : ''}`} role="img" aria-label={spot.alt}>
        {spot.label}
      </div>
    );
  }
  const loading = priority ? 'eager' : 'lazy';
  const fetchPriority = priority ? 'high' : undefined;
  if (!color && !still) {
    return (
      <ColorSpot
        src={spot.src}
        alt={spot.alt}
        loading={loading}
        fetchPriority={fetchPriority}
        sizes={sizes}
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={color ? s.imgColor : s.img}
      src={spot.src}
      alt={spot.alt}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      sizes={sizes}
    />
  );
}

export function Tape({ style }: { style: CSSProperties }) {
  return <span aria-hidden="true" className={s.tape} style={style} />;
}

export function Dots({ opacity = 0.5 }: { opacity?: number }) {
  return <span aria-hidden="true" className={s.dots} style={{ opacity }} />;
}
