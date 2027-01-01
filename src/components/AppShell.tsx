'use client';
// Site chrome: masthead, desktop and mobile navigation, offline/install/theme controls, demo role switcher, footer.

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition, type ReactNode } from 'react';
import { hasAdminAccess, type DemoRole, type UserRole } from '@/lib/types';
import {
  CalendarIcon,
  CampusIcon,
  DownloadIcon,
  MoonIcon,
  ShieldIcon,
  SparkPrayerIcon,
  SunIcon,
  UserIcon,
  WifiOffIcon,
} from './Icons';
import { INSTALL_PROMPT_EVENT, getDeferredInstallPrompt, promptInstall } from './PwaRegister';
import { useTheme } from './ThemeProvider';

export interface AppShellProps {
  children: ReactNode;
  userRole: UserRole | null;
  userName?: string | null;
  isDemo: boolean;
  demoRole: DemoRole;
  canonicalSiteUrl?: string | null;
}

export function AppShell({
  children,
  userRole,
  isDemo,
  demoRole,
  canonicalSiteUrl,
}: AppShellProps) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const tCommon = useTranslations('common');
  const tNav = useTranslations('nav');
  const tHeader = useTranslations('header');
  const tMe = useTranslations('me');
  const tFooter = useTranslations('footer');
  const tMigration = useTranslations('migration');
  const { theme, toggleTheme } = useTheme();

  const [isOffline, setIsOffline] = useState(false);
  const [canInstall, setCanInstall] = useState(false);
  const [migration, setMigration] = useState<{
    host: string;
    href: string;
    origin: string;
    isStandalone: boolean;
  } | null>(null);
  const [copiedNewLink, setCopiedNewLink] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const syncOnline = () => setIsOffline(!navigator.onLine);
    syncOnline();
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  // One shared install prompt (kept by PwaRegister), also used by the Me home's install card.
  useEffect(() => {
    const sync = () => setCanInstall(getDeferredInstallPrompt() !== null);
    sync();
    window.addEventListener(INSTALL_PROMPT_EVENT, sync);
    return () => window.removeEventListener(INSTALL_PROMPT_EVENT, sync);
  }, []);

  // Warn visitors (especially installed PWAs locked to an old origin) when accessing a non-canonical production domain.
  useEffect(() => {
    if (!canonicalSiteUrl) {
      setMigration(null);
      return;
    }

    try {
      const canonicalUrl = new URL(canonicalSiteUrl);
      const currentHost = window.location.hostname.toLowerCase();
      const targetHost = canonicalUrl.hostname.toLowerCase();
      const isLocal = (h: string) => h === 'localhost' || h === '127.0.0.1';

      if (isLocal(currentHost) || isLocal(targetHost) || currentHost === targetHost) {
        setMigration(null);
        return;
      }

      const isStandalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      const href = `${canonicalUrl.origin}${pathname}${window.location.search}`;
      setMigration({
        host: canonicalUrl.host,
        href,
        origin: canonicalUrl.origin,
        isStandalone,
      });
    } catch {
      setMigration(null);
    }
  }, [canonicalSiteUrl, pathname]);

  async function handleCopyNewLink() {
    if (!migration) return;
    try {
      await navigator.clipboard?.writeText(migration.origin);
      setCopiedNewLink(true);
      window.setTimeout(() => setCopiedNewLink(false), 2000);
    } catch {
      // Clipboard API may be unavailable or denied
    }
  }

  async function handleDemoRoleChange(nextRole: DemoRole) {
    await fetch('/api/demo-role', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: nextRole }),
    });
    startTransition(() => {
      router.refresh();
    });
  }

  async function handleInstallClick() {
    await promptInstall();
  }

  const isEventsActive = pathname.startsWith('/events');
  const isMassActive = pathname.startsWith('/mass');
  const isCampusesActive = pathname.startsWith('/campuses');
  const isMeActive =
    pathname.startsWith('/me') ||
    pathname.startsWith('/core-team') ||
    pathname.startsWith('/coordinator') ||
    pathname.startsWith('/admin');

  // Me is every role's home; admin, coordinator and core team screens open from there.
  const fourthTabHref = '/me';
  const fourthTabLabel = tNav('me');

  const navItems = [
    {
      href: '/events',
      active: isEventsActive,
      label: tNav('events'),
      icon: <CalendarIcon className="h-[18px] w-[18px]" />,
    },
    {
      href: '/mass',
      active: isMassActive,
      label: tNav('mass'),
      icon: <SparkPrayerIcon className="h-[18px] w-[18px]" />,
    },
    {
      href: '/campuses',
      active: isCampusesActive,
      label: tNav('campuses'),
      icon: <CampusIcon className="h-[18px] w-[18px]" />,
    },
    {
      href: fourthTabHref,
      active: isMeActive,
      label: fourthTabLabel,
      icon:
        hasAdminAccess(userRole) ? (
          <ShieldIcon className="h-[18px] w-[18px]" />
        ) : (
          <UserIcon className="h-[18px] w-[18px]" />
        ),
    },
  ];

  return (
    <div className="relative z-[1] flex min-h-dvh flex-col text-[var(--ink)]">
      {/* Masthead */}
      <header className="sticky top-0 z-40 border-b border-[var(--ink)] bg-[var(--bg)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-8 sm:py-3 lg:px-10">
          {/* Left: JY Emblem + Two-line Brand */}
          <Link
            href="/"
            className="group flex min-h-[44px] min-w-0 items-center gap-2.5 pr-2"
            aria-label={tCommon('appName')}
          >
            <img
              src="/icons/jy-logo.png"
              alt=""
              width={34}
              height={34}
              className="h-[34px] w-[34px] shrink-0 object-contain dark:invert"
            />
            <span className="display text-[19px] whitespace-nowrap sm:text-[22px]" aria-hidden="true">
              {tCommon('shortName')} <span className="text-[var(--red)]">{'//'}</span>{' '}
              <span className="hidden min-[380px]:inline">{tCommon('placeName')}</span>
            </span>
          </Link>

          {/* Center/Right: Desktop Pill Navigation */}
          <nav
            aria-label="Desktop navigation"
            className="hidden items-center gap-6 md:flex"
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                aria-current={item.active ? 'page' : undefined}
                className={`inline-flex min-h-[44px] items-center gap-1.5 text-[15px] ${
                  item.active
                    ? 'font-bold text-[var(--ink)]'
                    : 'font-medium text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {item.active && (
                  <span aria-hidden="true" className="font-bold text-[var(--red)]">
                    {'//'}
                  </span>
                )}
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Far Right: Offline Status, Install CTA, Light/Dark Theme Toggle */}
          <div className="flex shrink-0 items-center gap-2">
            {isOffline && (
              <span
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[13px] font-medium text-[var(--ink)]"
                role="status"
              >
                <WifiOffIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{tHeader('offline')}</span>
              </span>
            )}

            {canInstall && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="pill-interactive inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--accent-ink)] hover:opacity-90 active:scale-[0.97]"
                title={tCommon('installApp')}
              >
                <DownloadIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{tCommon('installApp')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={theme === 'dark'}
              className="pill-interactive inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--ink)] text-[var(--ink)] hover:bg-[var(--surface-muted)] active:scale-95"
              aria-label={tHeader('toggleTheme')}
              title={theme === 'dark' ? tHeader('lightMode') : tHeader('darkMode')}
            >
              {theme === 'dark' ? (
                <SunIcon className="h-4 w-4" />
              ) : (
                <MoonIcon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Calm Offline Banner */}
        {isOffline && (
          <div className="border-t border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-center text-xs font-medium text-[var(--ink)]">
            {tCommon('offlineBanner')}
          </div>
        )}

        {/* Domain Migration Banner for Old Installed PWAs / Old Aliases */}
        {migration && (
          <div
            role="status"
            className="border-t border-[var(--ink)] bg-[var(--surface-muted)] px-4 py-2.5"
          >
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 sm:px-4 lg:px-6">
              <p className="min-w-0 flex-1 text-xs font-medium text-[var(--ink)] sm:text-[13px]">
                <span className="font-bold uppercase tracking-wide text-[var(--red)]">
                  {tMigration('kicker')} {'//'}
                </span>{' '}
                {migration.isStandalone
                  ? tMigration('pwaMessage', { host: migration.host })
                  : tMigration('browserMessage', { host: migration.host })}
              </p>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <a
                  href={migration.href}
                  target={migration.isStandalone ? '_blank' : undefined}
                  rel={migration.isStandalone ? 'noopener noreferrer' : undefined}
                  className="pill-interactive inline-flex min-h-[34px] items-center rounded-full bg-[var(--accent)] px-3.5 py-1 text-xs font-medium text-[var(--accent-ink)] hover:opacity-90 active:scale-[0.97]"
                >
                  {tMigration('openNewLink')}
                </a>
                <button
                  type="button"
                  onClick={handleCopyNewLink}
                  className="pill-interactive inline-flex min-h-[34px] items-center rounded-full border border-[var(--ink)] bg-[var(--surface)] px-3.5 py-1 text-xs font-medium text-[var(--ink)] hover:bg-[var(--bg)] active:scale-[0.97]"
                >
                  {copiedNewLink ? tMigration('copied') : tMigration('copyLink')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Dev / Local Demo Mode Role Switcher */}
        {isDemo && (
          <div className="border-t border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 sm:px-4 lg:px-6">
              <span className="text-[13px] font-medium text-[var(--muted)]">
                {tCommon('demoMode')} · {tMe('demoSwitcherTitle')}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'public', label: tMe('demoRolePublic') },
                    { id: 'core_team', label: tMe('demoRoleCoreTeam') },
                    { id: 'coordinator', label: tMe('demoRoleCoordinator') },
                    { id: 'admin', label: tMe('demoRoleAdmin') },
                  ] as const
                ).map((item) => {
                  const active = demoRole === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDemoRoleChange(item.id)}
                      className={`pill-interactive min-h-[32px] rounded-full px-3 py-1 text-xs font-medium ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-10 sm:px-8 sm:pt-6 sm:pb-16 lg:px-10">
        {children}
      </main>

      <footer className="border-t border-[var(--ink)] px-4 pt-8 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-8 sm:pt-12 md:pb-12 lg:px-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-6">
          <p className="display text-[clamp(40px,7vw,96px)]">
            {tCommon('shortName')} <span className="text-[var(--red)]">{'//'}</span>
            <br />
            {tCommon('placeName')}
          </p>
          <div className="space-y-1 text-sm text-[var(--muted)]">
            <p className="font-semibold text-[var(--ink)]">{tCommon('tagline')}</p>
            <p>{tFooter('line')}</p>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--ink)] bg-[var(--bg)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 gap-1 px-2.5 pb-1.5">
          {navItems.map((item) => (
            <MobileNavTab
              key={item.href}
              href={item.href}
              active={item.active}
              label={item.label}
              icon={item.icon}
            />
          ))}
        </div>
      </nav>
    </div>
  );
}

function MobileNavTab({
  href,
  active,
  label,
  icon,
}: {
  href: string;
  active: boolean;
  label: string;
  icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      prefetch={true}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 border-t-[3px] px-2 pt-1.5 text-[11px] ${
        active
          ? 'border-[var(--red)] font-bold text-[var(--ink)]'
          : 'border-transparent font-medium text-[var(--muted)] hover:text-[var(--ink)]'
      }`}
    >
      {icon}
      <span className="max-w-full truncate leading-tight">{label}</span>
    </Link>
  );
}
