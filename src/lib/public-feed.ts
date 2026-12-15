// Public event feed for Home and /events: one place that strips team-only campus details for non-team visitors.
import {
  getCurrentSession,
  listCampuses,
  listCoreTeamEvents,
  listPublicEvents,
} from './data';
import { getTodayIST } from './dates';
import { isActiveTeamRole, type Campus, type EventWithCampus } from './types';

function stripPrivateCampus(c: Campus): Campus {
  return {
    ...c,
    core_meeting_day: null,
    core_meeting_time: null,
    contact_phone: null,
    cct_responsible: null,
  };
}

export interface PublicFeed {
  isTeamMember: boolean;
  /** Public gatherings and celebrations; campus details stripped unless the viewer is on the team. */
  events: EventWithCampus[];
  campuses: Campus[];
  /** Approved public events from today on. */
  upcoming: EventWithCampus[];
  /** Upcoming private core team meetings, counted only for team members. */
  coreTeamCount: number;
  todayIst: string;
}

export async function loadPublicFeed(): Promise<PublicFeed> {
  // One parallel batch: no waterfalls, no duplicate event queries.
  const [session, campuses, publicEvents, rawCoreTeamEvents] = await Promise.all([
    getCurrentSession(),
    listCampuses(),
    listPublicEvents(),
    listCoreTeamEvents(),
  ]);

  const isTeamMember = Boolean(
    session && isActiveTeamRole(session.profile.role, session.profile.is_active),
  );

  // Private core team meetings never appear here; they live in /core-team.
  const events: EventWithCampus[] = isTeamMember
    ? publicEvents
    : publicEvents.map((ev) => ({ ...ev, campus: ev.campus ? stripPrivateCampus(ev.campus) : null }));

  const todayIst = getTodayIST();
  const isUpcoming = (e: EventWithCampus) => e.event_date >= todayIst && e.status === 'approved';

  return {
    isTeamMember,
    events,
    campuses: isTeamMember ? campuses : campuses.map(stripPrivateCampus),
    upcoming: events.filter(isUpcoming),
    coreTeamCount: isTeamMember ? rawCoreTeamEvents.filter(isUpcoming).length : 0,
    todayIst,
  };
}
