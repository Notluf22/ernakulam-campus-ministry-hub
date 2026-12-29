// A full-width photo seen through a tear in the paper, with words printed on the paper above and below.
// On scroll the paper starts nearly closed and tears open (RipBand.module.css).
import type { PhotoSpot } from "@/lib/photos";
import type { CSSProperties } from "react";
import { Dots, Photo } from "./Photo";
import { tornBottom, tornTop } from "./torn";
import s from "./RipBand.module.css";

type Props = {
  spot: PhotoSpot;
  top: React.ReactNode;
  bottom: React.ReactNode;
  label: string;
  height?: number;
  topHeight?: number;
  bottomHeight?: number;
  note?: React.ReactNode;
  seed?: number;
};

export function RipBand({ spot, top, bottom, label, height = 720, topHeight = 300, bottomHeight = 290, note, seed = 3 }: Props) {
  // How far each piece starts toward the middle: enough to nearly close the gap.
  const close = Math.max(0, (height - topHeight - bottomHeight) / 2 - 8);
  return (
    <section aria-label={label} className={s.band} style={{ height, '--close': `${close}px` } as CSSProperties}>
      <div className={s.photoLayer}>
        <Photo spot={spot} dark />
        <Dots opacity={0.45} />
      </div>
      <div className={`${s.piece} ${s.topPiece}`} style={{ height: topHeight }}>
        <div className={s.paper} style={{ clipPath: tornBottom(seed) }}>
          <div className={s.content}>{top}</div>
        </div>
      </div>
      <div className={`${s.piece} ${s.bottomPiece}`} style={{ height: bottomHeight }}>
        <div className={`${s.paper} ${s.paperBottom}`} style={{ clipPath: tornTop(seed + 1) }}>
          <div className={s.content}>{bottom}</div>
        </div>
      </div>
      {note ? <div className={s.note} style={{ top: topHeight }}>{note}</div> : null}
    </section>
  );
}
