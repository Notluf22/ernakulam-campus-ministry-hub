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
    <div className="space-y-6">
      {/* Scrollable Pill Tab Bar */}
      <div
        role="tablist"
        aria-label={tAdmin('title')}
        className="flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
              className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-full border px-4 py-2 text-xs font-medium transition-all duration-200 ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] tabular-nums ${
                    active
                      ? 'opacity-80'
                      : tab.alert
                        ? 'font-semibold text-amber-600 dark:text-amber-400'
                        : 'text-[var(--muted)]'
                  }`}
                >
                  {tab.alert && !active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  )}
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
        {activeTab === 'campuses' && <AdminCampusesTab campuses={campuses} />}
        {activeTab === 'settings' && <AdminSettingsTab settings={settings} />}
        {activeTab === 'audit' && <AdminAuditTab logs={auditLogs} />}
      </div>
    </div>
  );
}
