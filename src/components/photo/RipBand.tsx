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
  mobileHeight?: number;
  mobileTopHeight?: number;
  mobileBottomHeight?: number;
  note?: React.ReactNode;
  seed?: number;
};

export function RipBand({
  spot,
  top,
  bottom,
  label,
  height = 720,
  topHeight = 300,
  bottomHeight = 290,
  mobileHeight,
  mobileTopHeight,
  mobileBottomHeight,
  note,
  seed = 3,
}: Props) {
  // Desktop tear geometry
  const close = Math.max(0, (height - topHeight - bottomHeight) / 2 - 8);

  // Tighter mobile geometry (<640px) so visitors reach the content below much faster
  const mHeight = mobileHeight ?? Math.min(height, 420);
  const scale = height > 0 ? mHeight / height : 1;
  const mTop = mobileTopHeight ?? Math.round(topHeight * scale);
  const mBottom = mobileBottomHeight ?? Math.round(bottomHeight * scale);
  const mClose = Math.max(0, (mHeight - mTop - mBottom) / 2 - 6);

  const vars = {
    "--rip-h": `${height}px`,
    "--rip-top": `${topHeight}px`,
    "--rip-bottom": `${bottomHeight}px`,
    "--close": `${close}px`,
    "--rip-h-m": `${mHeight}px`,
    "--rip-top-m": `${mTop}px`,
    "--rip-bottom-m": `${mBottom}px`,
    "--close-m": `${mClose}px`,
  } as CSSProperties;

  return (
    <section aria-label={label} className={s.band} style={vars}>
      <div className={s.photoLayer}>
        <Photo spot={spot} dark />
        <Dots opacity={0.45} />
      </div>
      <div className={`${s.piece} ${s.topPiece}`}>
        <div className={s.paper} style={{ clipPath: tornBottom(seed) }}>
          <div className={s.content}>{top}</div>
        </div>
      </div>
      <div className={`${s.piece} ${s.bottomPiece}`}>
        <div className={`${s.paper} ${s.paperBottom}`} style={{ clipPath: tornTop(seed + 1) }}>
          <div className={s.content}>{bottom}</div>
        </div>
      </div>
      {note ? <div className={s.note}>{note}</div> : null}
    </section>
  );
}
