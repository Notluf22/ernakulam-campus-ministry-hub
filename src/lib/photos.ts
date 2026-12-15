// Every decorative photo spot on the public pages. Event posters come from the database instead.
// To add a photo: put the file in public/photos/ and set that spot's `src` (e.g. '/photos/home-hero.jpg').
// A spot with no `src` shows a labelled grey placeholder. Photos are shown black and white by design.
export type PhotoSpot = { src?: string; alt: string; label: string };

const spot = (label: string, alt: string, src?: string): PhotoSpot => ({ label, alt, src });

export const PHOTOS = {
  home: {
    hero: spot('Campus gathering photo', 'Students at a Jesus Youth campus gathering'),
    selfie: spot('Group selfie', 'A Jesus Youth group selfie'),
    rip: spot('Wide worship photo', 'Students worshipping together'),
    strip: [
      spot('Praise photo', 'Praise at a campus gathering'),
      spot('Worship photo', 'Quiet worship at a campus gathering'),
      spot('Scripture sharing photo', 'Students sharing Scripture'),
      spot('Fellowship photo', 'Students talking over chai'),
    ],
    prayer: spot('Adoration or candle photo', 'Candles during adoration'),
    frames: Array.from({ length: 8 }, (_, i) =>
      spot(`Photo ${i + 1}`, `Campus ministry photo ${i + 1}`),
    ),
  },
  /** Three instant prints on /campuses; captions live in messages (campuses.prints). */
  campuses: [
    spot('Campus photo 1', 'A Jesus Youth campus gathering'),
    spot('Campus photo 2', 'A Jesus Youth campus gathering'),
    spot('Campus photo 3', 'A Jesus Youth campus gathering'),
  ],
  mass: {
    church: spot('Church interior photo', 'Inside a church in Ernakulam'),
    altar: spot('Candlelight or altar photo', 'Candles near the altar'),
  },
  /** Shown on an event page when the event has no poster. */
  eventFallback: spot('Event photo', 'A previous campus celebration'),
  team: [
    spot('Team photo 1', 'Campus ministry team'),
    spot('Team photo 2', 'Campus ministry team'),
    spot('Team photo 3', 'Campus ministry team'),
  ],
} as const;
