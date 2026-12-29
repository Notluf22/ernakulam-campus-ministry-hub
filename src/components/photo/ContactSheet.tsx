// A film contact sheet of photos with one circled in red grease pencil.
import type { PhotoSpot } from "@/lib/photos";
import { Photo } from "./Photo";
import s from "./ContactSheet.module.css";

const CIRCLED = 2;

export function ContactSheet({ spots, title, note }: { spots: readonly PhotoSpot[]; title: React.ReactNode; note: string }) {
  return (
    <section className={s.sheet}>
      <div className="wrap">
        <div className={s.head}>
          <h2 className="display reveal" style={{ fontSize: "clamp(48px, 6.5vw, 100px)" }}>{title}</h2>
          <p className={`hand ${s.note}`}>{note}</p>
        </div>
        <div aria-hidden="true" className={s.sprockets} />
        <div className={`${s.grid} reveal`}>
          {spots.map((spot, i) => (
            <figure key={spot.label} className={s.cell}>
              <div className={s.frame}>
                {i === CIRCLED ? <CircleMark /> : null}
                <div className={s.clip}><Photo spot={spot} dark /></div>
              </div>
              <figcaption className={s.num}>{i + 12}A</figcaption>
            </figure>
          ))}
        </div>
        <div aria-hidden="true" className={s.sprockets} />
      </div>
    </section>
  );
}

function CircleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 200 140" preserveAspectRatio="none" className={s.mark}>
      <path d="M30 20 C 90 -4, 190 8, 188 64 C 186 120, 80 138, 26 112 C -8 94, 4 40, 52 16" fill="none" stroke="var(--red-on-film)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
