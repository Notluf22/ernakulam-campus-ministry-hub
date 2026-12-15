// A photo torn out of a page: ragged edges, white paper border, tape strips and a slight tilt.
import type { PhotoSpot } from "@/lib/photos";
import { Dots, Photo, Tape } from "./Photo";
import { tornAll } from "./torn";
import s from "./photo.module.css";

type Props = {
  spot: PhotoSpot;
  seed: number;
  rotate?: number;
  tapes?: React.CSSProperties[];
  style?: React.CSSProperties;
  priority?: boolean;
  /** Keep the photo in colour (used for event posters, which are designed artwork). */
  color?: boolean;
};

export function TornPhoto({ spot, seed, rotate = 2, tapes = [{ top: -12, left: "42%" }], style, priority, color }: Props) {
  return (
    <div className={`${s.lift} ${s.shadow}`} style={{ position: "absolute", transform: `rotate(${rotate}deg)`, ...style }}>
      <div className={s.paper} style={{ clipPath: tornAll(seed) }}>
        <div className={s.inner}>
          <Photo spot={spot} priority={priority} color={color} />
          {color ? null : <Dots />}
        </div>
      </div>
      {tapes.map((t, i) => (
        <Tape key={i} style={{ transform: `rotate(${i % 2 ? 4 : -4}deg)`, ...t }} />
      ))}
    </div>
  );
}
