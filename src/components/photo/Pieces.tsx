// Smaller photo pieces: the photo-booth strip, the instant-camera print and the halftone backdrop.
import type { PhotoSpot } from "@/lib/photos";
import { Dots, Photo, Tape } from "./Photo";
import p from "./pieces.module.css";

export function PhotoStrip({ spots, caption, rotate = -3, frameHeight = 150, width = 250, className = "", style }: {
  spots: readonly PhotoSpot[]; caption: string; rotate?: number; frameHeight?: number; width?: number;
  className?: string; style?: React.CSSProperties;
}) {
  const vars = {
    "--strip-w": `${width}px`,
    "--frame-h": `${frameHeight}px`,
    ...style,
  } as React.CSSProperties;
  return (
    <figure className={`${p.stripWrap} ${className}`} style={vars}>
      <div className={p.strip} style={{ transform: `rotate(${rotate}deg)` }}>
        {spots.map((spot) => (
          <div key={spot.label} className={p.stripFrame}>
            <Photo spot={spot} dark />
          </div>
        ))}
        <figcaption className={`hand ${p.stripCaption}`}>{caption}</figcaption>
      </div>
      <Tape style={{ top: -14, left: "35%", transform: `rotate(${-rotate}deg)` }} />
    </figure>
  );
}

export function Polaroid({ spot, caption, rotate, style, className = "" }: {
  spot: PhotoSpot; caption: string; rotate: number; style: React.CSSProperties; className?: string;
}) {
  return (
    <figure className={`${p.polaroid} ${className}`} style={{ transform: `rotate(${rotate}deg)`, ...style }}>
      <div className={p.polaroidPhoto}>
        <Photo spot={spot} />
        <Dots opacity={0.4} />
      </div>
      <figcaption className={`hand ${p.polaroidCaption}`}>{caption}</figcaption>
      <Tape style={{ top: -14, left: "38%", transform: `rotate(${-rotate * 1.5}deg)` }} />
    </figure>
  );
}

export function HalftoneBackdrop({ spot, children, className = "" }: {
  spot: PhotoSpot; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`${p.backdrop} ${className}`}>
      <Photo spot={spot} dark still />
      <span aria-hidden="true" className={p.darken} />
      <span aria-hidden="true" className={p.coarseDots} />
      <div className={p.backdropContent}>{children}</div>
    </section>
  );
}
