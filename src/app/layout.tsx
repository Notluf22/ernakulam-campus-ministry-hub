import type { Metadata, Viewport } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/AppShell';
import { PwaRegister } from '@/components/PwaRegister';
import { THEME_INIT_SCRIPT, ThemeProvider } from '@/components/ThemeProvider';
import { getCurrentSession, getDemoRole, isDemoMode } from '@/lib/data';
import { getSiteUrl } from '@/lib/site-url';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: 'Jesus Youth Ernakulam Campus Ministry',
    template: '%s · Jesus Youth Ernakulam',
  },
  description:
    'Gatherings, celebrations, and fellowship across 48 campuses in Ernakulam — Jesus Youth Ernakulam Campus Ministry.',
  manifest: '/manifest.webmanifest',
  openGraph: {
    type: 'website',
    siteName: 'Jesus Youth Ernakulam Campus Ministry',
    title: 'Jesus Youth Ernakulam Campus Ministry',
    description:
      'Gatherings, celebrations, and fellowship across 48 campuses in Ernakulam — Jesus Youth Ernakulam Campus Ministry.',
    locale: 'en_IN',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Jesus Youth Ernakulam Campus Ministry',
    description:
      'Gatherings, celebrations, and fellowship across 48 campuses in Ernakulam — Jesus Youth Ernakulam Campus Ministry.',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'JY Ernakulam',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF8F5' },
    { media: '(prefers-color-scheme: dark)', color: '#131517' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const demo = isDemoMode();

  const [locale, messages, session, demoRole] = await Promise.all([
    getLocale(),
    getMessages(),
    getCurrentSession(),
    demo ? getDemoRole() : Promise.resolve('public' as const),
  ]);

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="bg-[var(--bg)] text-[var(--ink)] antialiased selection:bg-[var(--accent)] selection:text-[var(--accent-ink)]">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ThemeProvider>
            <PwaRegister />
            <AppShell
              userRole={session?.profile.role ?? null}
              userName={session?.profile.full_name ?? null}
              isDemo={demo}
              demoRole={demoRole}
            >
              {children}
            </AppShell>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
