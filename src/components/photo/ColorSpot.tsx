// Single full-colour photo layer with a subtle warm brightness/saturation lift on hover or tap.
// Renders one <img> (zero client JS, half the DOM nodes and mobile decode memory).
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
  return (
    <div className={s.spot}>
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
    </div>
  );
}
