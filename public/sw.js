/*
 * Jesus Youth Ernakulam Campus Ministry — Lightweight Service Worker
 * Zero external dependencies.
 *
 * Caching strategy:
 * - Pre-cache: offline fallback page, web manifest, and core PWA icons.
 * - Public HTML pages & public /api/events: Network-First with cache fallback
 *   so last-viewed public events remain readable on flaky campus 4G networks.
 * - Immutable static assets & icons: Cache-First with network fallback.
 * - Private/admin/core-team/auth routes & authenticated responses: NEVER cached.
 * - Logout cleanup: listens for postMessage({ type: 'CLEAR_PRIVATE_CACHE' }).
 */

'use strict';

const CACHE_PREFIX = 'ekm-jy-';
const SHELL_CACHE = `${CACHE_PREFIX}shell-v5`;
const PAGES_CACHE = `${CACHE_PREFIX}pages-v5`;
const PUBLIC_API_CACHE = `${CACHE_PREFIX}public-api-v5`;
const STATIC_CACHE = `${CACHE_PREFIX}static-v5`;

const ACTIVE_CACHES = new Set([
  SHELL_CACHE,
  PAGES_CACHE,
  PUBLIC_API_CACHE,
  STATIC_CACHE,
]);

const PRECACHE_URLS = [
  '/offline.html',
  '/manifest.webmanifest',
  '/favicon.ico',
  '/icons/jy-logo.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

// Paths that MUST NEVER be stored in any Service Worker cache.
const NEVER_CACHE_PREFIXES = [
  '/api/admin',
  '/api/coordinator',
  '/api/core',
  '/api/visits',
  '/api/auth',
  '/api/demo-role',
  '/api/health',
  '/auth',
  '/admin',
  '/coordinator',
  '/core-team',
  '/me',
];

const STATIC_EXTENSIONS = /\.(?:js|css|woff2?|ttf|otf|svg|png|jpg|jpeg|webp|ico)$/i;

function isNeverCachePath(pathname) {
  return NEVER_CACHE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function hasPrivateQueryParams(url) {
  const visibility = (url.searchParams.get('visibility') || '').toLowerCase();
  const scope = (url.searchParams.get('scope') || '').toLowerCase();
  const status = (url.searchParams.get('status') || '').toLowerCase();
  const includePrivate = (url.searchParams.get('includePrivate') || '').toLowerCase();

  if (visibility === 'core_team' || scope === 'core_team' || scope === 'private' || scope === 'all') {
    return true;
  }
  if (includePrivate === 'true' || includePrivate === '1') {
    return true;
  }
  if (status === 'pending' || status === 'rejected' || status === 'all') {
    return true;
  }
  return false;
}

function isResponseCacheablePublic(response) {
  if (!response || !response.ok || response.status !== 200) {
    return false;
  }
  if (response.type !== 'basic') {
    return false;
  }
  const cacheControl = (response.headers.get('cache-control') || '').toLowerCase();
  if (cacheControl.includes('no-store') || cacheControl.includes('private')) {
    return false;
  }
  if ((response.headers.get('x-private-data') || '').toLowerCase() === 'true') {
    return false;
  }
  return true;
}

async function jsonContainsPrivateRecords(response) {
  try {
    const data = await response.clone().json();
    const list = Array.isArray(data)
      ? data
      : Array.isArray(data?.events)
        ? data.events
        : Array.isArray(data?.data)
          ? data.data
          : data && typeof data === 'object'
            ? [data]
            : [];

    return list.some((item) => {
      if (!item || typeof item !== 'object') return false;
      const vis = String(item.visibility || '').toLowerCase();
      const status = String(item.status || '').toLowerCase();
      const type = String(item.event_type || '').toLowerCase();
      return (
        vis === 'core_team' ||
        type === 'core_team_meeting' ||
        status === 'pending' ||
        status === 'rejected'
      );
    });
  } catch {
    // If body is not valid JSON, avoid caching it in the public API cache.
    return true;
  }
}

async function clearDynamicCaches() {
  await Promise.all([
    caches.delete(PAGES_CACHE),
    caches.delete(PUBLIC_API_CACHE),
  ]);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL_CACHE);
      await shell.addAll(PRECACHE_URLS);

      // Best-effort warm of the public home route without blocking install if offline
      try {
        const homeReq = new Request('/', { credentials: 'omit' });
        const homeRes = await fetch(homeReq);
        if (isResponseCacheablePublic(homeRes)) {
          const pages = await caches.open(PAGES_CACHE);
          await pages.put(homeReq, homeRes.clone());
        }
      } catch {
        // Ignore network errors during initial install
      }

      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && !ACTIVE_CACHES.has(key))
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  const payload = event.data;
  const type = typeof payload === 'string' ? payload : payload?.type;

  if (type === 'CLEAR_PRIVATE_CACHE') {
    event.waitUntil(
      clearDynamicCaches().then(() => {
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage({ ok: true, cleared: true });
        }
      })
    );
    return;
  }

  if (type === 'SKIP_WAITING') {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only handle same-origin GET requests
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Never cache requests carrying an explicit Authorization header
  if (request.headers.has('authorization')) {
    return;
  }

  const pathname = url.pathname;
  const isNavigation =
    request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html');

  // 1. Private / Admin / Coordinator / Auth paths: NEVER cache
  if (isNeverCachePath(pathname)) {
    if (isNavigation) {
      event.respondWith(
        fetch(request).catch(async () => {
          const shell = await caches.open(SHELL_CACHE);
          return (await shell.match('/offline.html')) || Response.error();
        })
      );
    }
    return;
  }

  // 2. Public /api/events: Network-First with cache fallback (strictly public data only)
  if (pathname === '/api/events') {
    if (hasPrivateQueryParams(url)) {
      // Do not cache private/filtered admin or core-team queries
      return;
    }

    event.respondWith(
      (async () => {
        const cache = await caches.open(PUBLIC_API_CACHE);
        try {
          const networkRes = await fetch(request);
          if (isResponseCacheablePublic(networkRes)) {
            const hasPrivate = await jsonContainsPrivateRecords(networkRes);
            if (!hasPrivate) {
              await cache.put(request, networkRes.clone());
            }
          }
          return networkRes;
        } catch {
          const cached =
            (await cache.match(request)) || (await cache.match('/api/events'));
          if (cached) {
            return cached;
          }
          return new Response(
            JSON.stringify({
              offline: true,
              error: 'You are offline and no cached events are available yet.',
              events: [],
            }),
            {
              status: 503,
              headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'no-store',
              },
            }
          );
        }
      })()
    );
    return;
  }

  // Never cache any other /api/* endpoints by default
  if (pathname.startsWith('/api/')) {
    return;
  }

  // 3. Public HTML page navigations: Network-First with cache fallback -> /offline.html
  if (isNavigation) {
    event.respondWith(
      (async () => {
        const pagesCache = await caches.open(PAGES_CACHE);
        try {
          const networkRes = await fetch(request);
          if (isResponseCacheablePublic(networkRes)) {
            await pagesCache.put(request, networkRes.clone());
          }
          return networkRes;
        } catch {
          const cachedPage = await pagesCache.match(request);
          if (cachedPage) {
            return cachedPage;
          }
          const shell = await caches.open(SHELL_CACHE);
          return (await shell.match('/offline.html')) || Response.error();
        }
      })()
    );
    return;
  }

  // 4. Immutable fonts & icons: Cache-First with background cache fill
  const isImmutableAsset =
    pathname.startsWith('/fonts/') || pathname.startsWith('/icons/') || pathname.startsWith('/photos/');

  if (isImmutableAsset) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const cached = await cache.match(request);
        if (cached) {
          return cached;
        }
        try {
          const networkRes = await fetch(request);
          if (isResponseCacheablePublic(networkRes)) {
            await cache.put(request, networkRes.clone());
          }
          return networkRes;
        } catch {
          return Response.error();
        }
      })()
    );
    return;
  }

  // 5. Other static assets: Stale-While-Revalidate
  const isStaticAsset =
    pathname.startsWith('/_next/static/') ||
    pathname === '/manifest.webmanifest' ||
    STATIC_EXTENSIONS.test(pathname);

  if (isStaticAsset) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const cached = await cache.match(request);

        const revalidate = fetch(request)
          .then((networkRes) => {
            if (isResponseCacheablePublic(networkRes)) {
              cache.put(request, networkRes.clone());
            }
            return networkRes;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(revalidate);
          return cached;
        }

        const fresh = await revalidate;
        return fresh || Response.error();
      })()
    );
  }
});
