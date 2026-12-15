/**
 * Resolves the canonical public origin for metadataBase, Open Graph previews,
 * sitemaps, robots.txt, WhatsApp share links, and .ics calendar feeds.
 *
 * Priority:
 *  1. NEXT_PUBLIC_SITE_URL (explicit custom domain)
 *  2. VERCEL_PROJECT_PRODUCTION_URL (Vercel automatic production domain)
 *  3. VERCEL_URL (Vercel preview/deployment domain)
 *  4. http://localhost:3000 (local development fallback)
 */
export function getSiteUrl(): string {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ];

  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;

    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;

    try {
      const parsed = new URL(withProtocol);
      return parsed.origin;
    } catch {
      // Ignore malformed env values and fall through to next candidate
    }
  }

  return 'http://localhost:3000';
}
