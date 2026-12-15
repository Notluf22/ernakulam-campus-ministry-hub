import type { MetadataRoute } from 'next';
import { listCampuses } from '@/lib/data';
import { getSiteUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${siteUrl}/campuses`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${siteUrl}/mass`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
  ];

  try {
    const campuses = await listCampuses({ includeInactive: false });
    const campusRoutes: MetadataRoute.Sitemap = campuses.map((campus) => ({
      url: `${siteUrl}/campuses/${encodeURIComponent(campus.code.toLowerCase())}`,
      lastModified: campus.created_at ? new Date(campus.created_at) : now,
      changeFrequency: 'weekly',
      priority: 0.8,
    }));

    return [...staticRoutes, ...campusRoutes];
  } catch {
    return staticRoutes;
  }
}
