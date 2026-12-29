// A round photo sticker in red duotone with slowly turning ring text, spaced to fill the whole ring.
import { useId, type CSSProperties } from "react";
import type { PhotoSpot } from "@/lib/photos";
import { Photo } from "./Photo";
import s from "./photo.module.css";

type Props = { spot: PhotoSpot; ring: string; size?: number; style?: React.CSSProperties };

export function Stamp({ spot, ring, size = 230, style }: Props) {
  const id = `ring-${useId().replace(/:/g, "")}`;
  return (
    <div className={s.stamp} style={{ position: "absolute", width: size, height: size, ...style }}>
      <svg className={s.ring} viewBox="0 0 230 230" aria-hidden="true">
        <defs>
          <path id={id} d="M115 115 m-98 0 a98 98 0 1 1 196 0 a98 98 0 1 1 -196 0" />
        </defs>
        <circle cx="115" cy="115" r="113" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2" />
        <text fontFamily="var(--font-display)" fontSize="21" fill="var(--ink)" textLength="606" lengthAdjust="spacing">
          <textPath href={`#${id}`}>{ring}</textPath>
        </text>
      </svg>
      <div className={s.stampPhoto}>
        <Photo spot={spot} still />
        <span aria-hidden="true" className={s.duo} />
      </div>
    </div>
  );
}
