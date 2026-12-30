// Every decorative photo spot on the public pages. Event posters come from the database instead.
// To add a photo: put the file in public/photos/ and set that spot's `src` (e.g. '/photos/home-hero.webp').
// A spot with no `src` shows a labelled grey placeholder. Photos are shown black and white by design.
export type PhotoSpot = { src?: string; alt: string; label: string };

const spot = (label: string, alt: string, src?: string): PhotoSpot => ({ label, alt, src });

export const PHOTOS = {
  home: {
    hero: spot('Campus Meet', 'Hundreds of students at Campus Meet, sitting behind the giant campus meet letters', '/photos/campus-meet.webp'),
    selfie: spot('Group selfie', 'A group selfie of students at a church doorway', '/photos/group-selfie.webp'),
    rip: spot('Hall gathering', 'Students gathered in a hall, smiling and giving thumbs up', '/photos/hall-gathering.webp'),
    strip: [
      spot('Hall gathering', 'Students gathered together in a campus hall', '/photos/hall-gathering.webp'),
      spot('Adoration', 'Students kneeling in adoration before the monstrance', '/photos/adoration.webp'),
      spot('College steps', 'Students and sisters sitting together on college steps', '/photos/college-steps.webp'),
      spot('Campus lawn', 'A campus prayer group outside their college', '/photos/campus-lawn.webp'),
    ],
    prayer: spot('Adoration', 'Students kneeling in adoration before the monstrance', '/photos/adoration.webp'),
    frames: [
      spot('Campus Meet', 'Students at Campus Meet', '/photos/campus-meet.webp'),
      spot('Campus lawn', 'A campus prayer group outside their college', '/photos/campus-lawn.webp'),
      spot('Hall gathering', 'Students gathered in a campus hall', '/photos/hall-gathering.webp'),
      spot('Chapel group', 'Students in front of a chapel', '/photos/chapel-group.webp'),
      spot('Adoration', 'Students in adoration', '/photos/adoration.webp'),
      spot('Group selfie', 'A group selfie at a church doorway', '/photos/group-selfie.webp'),
      spot('College steps', 'Students and sisters on college steps', '/photos/college-steps.webp'),
      spot('Core team', 'The core team sitting on a staircase', '/photos/core-team-stairs.webp'),
    ],
  },
  /** Three instant prints on /campuses; captions live in messages (campuses.prints). */
  campuses: [
    spot('Campus lawn', 'A campus prayer group outside their college', '/photos/campus-lawn.webp'),
    spot('CUSAT group', 'CUSAT Jesus Youth students gathered on a staircase', '/photos/cusat-stairs.webp'),
    spot('College steps', 'Students and sisters sitting on college steps', '/photos/college-steps.webp'),
  ],
  mass: {
    church: spot('Chapel group', 'Students gathered in front of a chapel with a crucifix inside', '/photos/chapel-group.webp'),
    altar: spot('Adoration', 'Candles beside the monstrance during adoration', '/photos/adoration.webp'),
  },
  /** Shown on an event page when the event has no poster. */
  eventFallback: spot('Campus Meet', 'Students at a previous Campus Meet', '/photos/campus-meet.webp'),
  team: [
    spot('Core team', 'The campus ministry team sitting on a staircase', '/photos/core-team-stairs.webp'),
    spot('Group selfie', 'Campus ministry team members in a group selfie', '/photos/group-selfie.webp'),
    spot('Chapel group', 'Campus ministry team in front of a chapel', '/photos/chapel-group.webp'),
  ],
} as const;
