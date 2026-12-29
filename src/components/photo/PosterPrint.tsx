// An uploaded event poster shown whole and in colour, as a print taped to the page.
import { Tape } from './Photo';
import s from './photo.module.css';

export function PosterPrint({ src, alt }: { src: string; alt: string }) {
  return (
    <figure className={`relative mx-auto w-fit max-w-full rotate-[-1.2deg] bg-[var(--print)] p-3 sm:p-4 ${s.lift} ${s.shadow}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        decoding="async"
        className="block max-h-[560px] w-auto max-w-full object-contain"
      />
      <Tape style={{ top: -14, left: '12%', transform: 'rotate(-5deg)' }} />
      <Tape style={{ top: -12, right: '10%', transform: 'rotate(4deg)' }} />
    </figure>
  );
}
