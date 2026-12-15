'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import {
  createInviteAction,
  revokeInviteAction,
  updateProfileAsAdminAction,
} from '@/app/actions';
import { CheckIcon, PlusIcon, XIcon } from '@/components/Icons';
import {
  getLocalizedCampusName,
  type Campus,
  type InviteRole,
  type ProfileWithCampuses,
  type UserInvite,
  type UserRole,
} from '@/lib/types';

export interface AdminUsersTabProps {
  profiles: ProfileWithCampuses[];
  invites: UserInvite[];
  campuses: Campus[];
  currentUserId: string;
}

export function AdminUsersTab({
  profiles,
  invites,
  campuses,
  currentUserId,
}: AdminUsersTabProps) {
  const router = useRouter();
  const tAdmin = useTranslations('admin');
  const tMe = useTranslations('me');
  const tCommon = useTranslations('common');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<InviteRole>('core_team');
  const [inviteCampusId, setInviteCampusId] = useState<string>('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  function handleSendInvite(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createInviteAction({
        email: inviteEmail.trim(),
        role: inviteRole,
        campus_id: inviteCampusId || null,
      });
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Failed to create invite.' });
        return;
      }
      setInviteEmail('');
      setInviteCampusId('');
      setFeedback({ type: 'ok', text: `${tAdmin('sendInvite')} ✓` });
      router.refresh();
    });
  }

  function handleRevoke(inviteId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await revokeInviteAction(inviteId);
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Failed to revoke invite.' });
        return;
      }
      setFeedback({ type: 'ok', text: `${tAdmin('revokeInvite')} ✓` });
      router.refresh();
    });
  }

  const pendingInvites = invites.filter((inv) => !inv.accepted_at);

  const roleLabels: Record<UserRole, string> = {
    unassigned: tMe('roleUnassigned'),
    core_team: tMe('roleCoreTeam'),
    coordinator: tMe('roleCoordinator'),
    admin: tMe('roleAdmin'),
  };

  const fieldBase =
    'min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 text-sm text-[var(--ink)] focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none';

  return (
    <div className="space-y-8">
      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Invite Form */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4">
        <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
          {tAdmin('invitesTitle')}
        </h2>

        <form onSubmit={handleSendInvite} className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="invite-email"
                className="block text-xs font-medium text-[var(--ink)]"
              >
                {tAdmin('inviteEmail')}
              </label>
              <input
                id="invite-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="member@gmail.com"
                className={fieldBase}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="invite-role"
                className="block text-xs font-medium text-[var(--ink)]"
              >
                {tAdmin('inviteRole')}
              </label>
              <select
                id="invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as InviteRole)}
                className={fieldBase}
              >
                <option value="core_team">{tMe('roleCoreTeam')}</option>
                <option value="coordinator">{tMe('roleCoordinator')}</option>
                <option value="admin">{tMe('roleAdmin')}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="invite-campus"
                className="block text-xs font-medium text-[var(--ink)]"
              >
                {tAdmin('inviteCampus')}
              </label>
              <select
                id="invite-campus"
                value={inviteCampusId}
                onChange={(e) => setInviteCampusId(e.target.value)}
                className={fieldBase}
              >
                <option value="">— {tCommon('optional')} —</option>
                {campuses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getLocalizedCampusName(c, 'en')} ({c.short_name})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 text-xs font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <PlusIcon className="h-4 w-4" />
            {tAdmin('sendInvite')}
          </button>
        </form>
      </section>

      {/* Pending Invites */}
      {pendingInvites.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
            {tAdmin('pendingInvites')} · {String(pendingInvites.length).padStart(2, '0')}
          </h3>
          <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
            {pendingInvites.map((inv) => {
              const campus = campuses.find((c) => c.id === inv.campus_id);
              return (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-sm font-medium text-[var(--ink)]">
                      {inv.email}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {roleLabels[inv.role]}
                      {campus ? ` · ${campus.short_name}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleRevoke(inv.id)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-rose-500/30 px-3.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-500/10 dark:text-rose-300"
                  >
                    <XIcon className="h-3.5 w-3.5" />
                    {tAdmin('revokeInvite')}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Active Team Members */}
      <section className="space-y-3">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
          {tAdmin('usersTitle')} · {String(profiles.length).padStart(2, '0')}
        </h3>
        <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          {profiles.map((profile) => (
            <ProfileRowEditor
              key={profile.id}
              profile={profile}
              campuses={campuses}
              isSelf={profile.id === currentUserId}
              onFeedback={setFeedback}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function ProfileRowEditor({
  profile,
  campuses,
  isSelf,
  onFeedback,
}: {
  profile: ProfileWithCampuses;
  campuses: Campus[];
  isSelf: boolean;
  onFeedback: (fb: { type: 'ok' | 'err'; text: string } | null) => void;
}) {
  const router = useRouter();
  const tAdmin = useTranslations('admin');
  const tMe = useTranslations('me');
  const tCommon = useTranslations('common');

  const [role, setRole] = useState<UserRole>(profile.role);
  const [campusId, setCampusId] = useState<string>(profile.campus_id ?? '');
  const [isActive, setIsActive] = useState<boolean>(profile.is_active);
  const [managedIds, setManagedIds] = useState<string[]>(
    profile.managed_campus_ids ?? (profile.campus_id ? [profile.campus_id] : []),
  );
  const [isPending, startTransition] = useTransition();

  const dirty =
    role !== profile.role ||
    (campusId || null) !== (profile.campus_id ?? null) ||
    isActive !== profile.is_active ||
    JSON.stringify([...managedIds].sort()) !==
      JSON.stringify([...(profile.managed_campus_ids ?? [])].sort());

  function toggleManagedCampus(id: string) {
    setManagedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleSave() {
    onFeedback(null);
    const effectiveManaged =
      role === 'coordinator'
        ? Array.from(new Set([...(campusId ? [campusId] : []), ...managedIds]))
        : [];

    startTransition(async () => {
      const res = await updateProfileAsAdminAction(profile.id, {
        role,
        campus_id: campusId || null,
        is_active: isActive,
        managed_campus_ids: effectiveManaged,
      });
      if (!res.ok) {
        onFeedback({ type: 'err', text: res.error || 'Failed to update member.' });
        return;
      }
      onFeedback({
        type: 'ok',
        text: `${profile.full_name} — ${tCommon('save')} ✓`,
      });
      router.refresh();
    });
  }

  return (
    <div className="p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-semibold text-[var(--ink)]">
              {profile.full_name}
            </p>
            {isSelf && (
              <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-ink)]">
                You
              </span>
            )}
          </div>
          <p className="truncate text-xs text-[var(--muted)]">{profile.email}</p>
        </div>

        <button
          type="button"
          disabled={isSelf}
          onClick={() => setIsActive((v) => !v)}
          title={isSelf ? 'Cannot deactivate your own admin account' : undefined}
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors disabled:opacity-50 ${
            isActive
              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isActive ? 'bg-emerald-500' : 'bg-[var(--muted)]'
            }`}
          />
          {isActive ? tAdmin('active') : tAdmin('inactive')}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--muted)]">
            {tAdmin('changeRole')}
          </label>
          <select
            value={role}
            disabled={isSelf}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--ink)] disabled:opacity-50"
          >
            <option value="unassigned">{tMe('roleUnassigned')}</option>
            <option value="core_team">{tMe('roleCoreTeam')}</option>
            <option value="coordinator">{tMe('roleCoordinator')}</option>
            <option value="admin">{tMe('roleAdmin')}</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--muted)]">
            {tAdmin('changeCampus')}
          </label>
          <select
            value={campusId}
            onChange={(e) => setCampusId(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--ink)]"
          >
            <option value="">—</option>
            {campuses.map((c) => (
              <option key={c.id} value={c.id}>
                {getLocalizedCampusName(c, 'en')} ({c.short_name})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Multi-campus chips for Coordinators */}
      {role === 'coordinator' && (
        <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--muted)]">
            {tMe('managedCampuses')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {campuses.map((c) => {
              const checked = managedIds.includes(c.id) || campusId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleManagedCampus(c.id)}
                  className={`min-h-[34px] rounded-full border px-3 text-xs font-medium transition-colors ${
                    checked
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
                  }`}
                >
                  {c.short_name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {dirty && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={isPending}
            onClick={handleSave}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 text-xs font-medium text-[var(--accent-ink)] hover:opacity-90 disabled:opacity-50"
          >
            <CheckIcon className="h-3.5 w-3.5" />
            {isPending ? tCommon('saving') : tCommon('save')}
          </button>
        </div>
      )}
    </div>
  );
}
