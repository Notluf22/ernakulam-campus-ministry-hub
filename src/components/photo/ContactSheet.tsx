// A film contact sheet of photos with one circled in red grease pencil and tap-to-colour lightbox.
import type { PhotoSpot } from '@/lib/photos';
import { ContactSheetGrid, type ContactSheetLabels } from './ContactSheetGrid';
import s from './ContactSheet.module.css';

const CIRCLED = 2;

const DEFAULT_LABELS: ContactSheetLabels = {
  tapHint: 'Tap any photo to view in colour',
  close: 'Close photo',
  prev: 'Previous photo',
  next: 'Next photo',
};

export function ContactSheet({
  spots,
  title,
  note,
  labels = DEFAULT_LABELS,
}: {
  spots: readonly PhotoSpot[];
  title: React.ReactNode;
  note: string;
  labels?: ContactSheetLabels;
}) {
  return (
    <section className={s.sheet}>
      <div className="wrap">
        <div className={s.head}>
          <h2 className="display reveal" style={{ fontSize: 'clamp(48px, 6.5vw, 100px)' }}>
            {title}
          </h2>
          <p className={`hand ${s.note}`}>{note}</p>
        </div>
        <div aria-hidden="true" className={s.sprockets} />
        <ContactSheetGrid spots={spots} circledIndex={CIRCLED} labels={labels} />
        <div aria-hidden="true" className={s.sprockets} />
      </div>
    </section>
  );
}
