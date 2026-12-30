'use client';

import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { AdminAuditTab } from '@/components/portal/AdminAuditTab';
import { AdminCampusesTab } from '@/components/portal/AdminCampusesTab';
import { AdminEventsTab } from '@/components/portal/AdminEventsTab';
import { AdminSettingsTab } from '@/components/portal/AdminSettingsTab';
import { AdminUsersTab } from '@/components/portal/AdminUsersTab';
import { AdminVisitsTab } from '@/components/portal/AdminVisitsTab';
import { ApprovalQueueTab } from '@/components/portal/ApprovalQueueTab';
import { getTodayIST } from '@/lib/dates';
import type {
  AppSettings,
  AuditLog,
  Campus,
  EventVisitAssignmentWithEvent,
  EventWithCampus,
  ProfileWithCampuses,
  UserInvite,
} from '@/lib/types';

export interface AdminPanelClientProps {
  currentUserId: string;
  pendingEvents: EventWithCampus[];
  allEvents: EventWithCampus[];
  visitAssignments: EventVisitAssignmentWithEvent[];
  profiles: ProfileWithCampuses[];
  invites: UserInvite[];
  campuses: Campus[];
  cctMembers?: string[];
  settings: AppSettings;
  auditLogs: AuditLog[];
  siteUrl: string;
}

type AdminTab =
  | 'approvals'
  | 'visits'
  | 'events'
  | 'users'
  | 'campuses'
  | 'settings'
  | 'audit';

export function AdminPanelClient({
  currentUserId,
  pendingEvents,
  allEvents,
  visitAssignments,
  profiles,
  invites,
  campuses,
  cctMembers = [],
  settings,
  auditLogs,
  siteUrl,
}: AdminPanelClientProps) {
  const tAdmin = useTranslations('admin');
  const tNav = useTranslations('nav');

  const [activeTab, setActiveTab] = useState<AdminTab>('approvals');

  const unassignedVisitsCount = useMemo(() => {
    const todayIst = getTodayIST();
    const upcomingGatherings = allEvents.filter(
      (ev) =>
        ev.status === 'approved' &&
        ev.event_type !== 'core_team_meeting' &&
        ev.event_date >= todayIst,
    );
    const coveredIds = new Set(
      visitAssignments
        .filter((a) => a.status !== 'declined')
        .map((a) => a.event_id),
    );
    return upcomingGatherings.filter((ev) => !coveredIds.has(ev.id)).length;
  }, [allEvents, visitAssignments]);

  const tabs: { id: AdminTab; label: string; badge?: number; alert?: boolean }[] = [
    {
      id: 'approvals',
      label: tAdmin('tabApprovals'),
      badge: pendingEvents.length,
      alert: pendingEvents.length > 0,
    },
    {
      id: 'visits',
      label: tAdmin('tabVisits'),
      badge: unassignedVisitsCount,
      alert: unassignedVisitsCount > 0,
    },
    { id: 'events', label: tNav('events'), badge: allEvents.length },
    { id: 'users', label: tAdmin('tabUsers'), badge: profiles.length },
    { id: 'campuses', label: tAdmin('tabCampuses'), badge: campuses.length },
    { id: 'settings', label: tAdmin('tabSettings') },
    { id: 'audit', label: tAdmin('tabAudit') },
  ];

  return (
    <div className="space-y-10">
      {/* Tabs: one ruled line, the active tab marked with a red // */}
      <div
        role="tablist"
        aria-label={tAdmin('title')}
        className="-mx-1 flex gap-x-5 overflow-x-auto border-b border-[var(--ink)] px-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className="chip min-h-[52px] shrink-0 whitespace-nowrap"
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`tabular-nums ${
                    tab.alert && !active ? 'font-bold text-[var(--red)]' : 'text-[var(--muted)]'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'approvals' && (
          <ApprovalQueueTab pendingEvents={pendingEvents} profiles={profiles} />
        )}
        {activeTab === 'visits' && (
          <AdminVisitsTab
            allEvents={allEvents}
            visitAssignments={visitAssignments}
            profiles={profiles}
            siteUrl={siteUrl}
          />
        )}
        {activeTab === 'events' && (
          <AdminEventsTab events={allEvents} campuses={campuses} />
        )}
        {activeTab === 'users' && (
          <AdminUsersTab
            profiles={profiles}
            invites={invites}
            campuses={campuses}
            currentUserId={currentUserId}
          />
        )}
        {activeTab === 'campuses' && (
          <AdminCampusesTab campuses={campuses} cctMembers={cctMembers} />
        )}
        {activeTab === 'settings' && <AdminSettingsTab settings={settings} />}
        {activeTab === 'audit' && <AdminAuditTab logs={auditLogs} />}
      </div>
    </div>
  );
}
