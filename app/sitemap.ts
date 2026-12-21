import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-metadata';
import { fetchArtistSitemap } from '@/lib/api/fetch-artists.server';

type Entry = MetadataRoute.Sitemap[number];

/** Marketing pages (formerly public/sitemap.xml). */
const STATIC_PAGES: Array<[path: string, changeFrequency: Entry['changeFrequency'], priority: number]> = [
  ['/', 'weekly', 1.0],
  ['/academy', 'monthly', 0.8],
  ['/artists', 'weekly', 0.8],
  ['/blogs', 'weekly', 0.8],
  ['/contact', 'monthly', 0.6],
  ['/faqs', 'monthly', 0.6],
  ['/features', 'monthly', 0.7],
  ['/guides', 'monthly', 0.8],
  ['/pricing', 'monthly', 0.9],
  ['/privacy', 'yearly', 0.4],
  ['/royalty-splits', 'monthly', 0.7],
  ['/sell-grow', 'monthly', 0.7],
  ['/smart-music', 'monthly', 0.7],
  ['/terms', 'yearly', 0.4],
  ['/testimonials', 'monthly', 0.6],
];

const STATIC_LAST_MODIFIED = new Date('2026-12-20');

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = STATIC_PAGES.map(([path, changeFrequency, priority]) => ({
    url: `${SITE_URL}${path === '/' ? '/' : path}`,
    lastModified: STATIC_LAST_MODIFIED,
    changeFrequency,
    priority,
  }));

  // Only published, non-thin artist pages (the backend filters them).
  const artists = await fetchArtistSitemap();
  for (const artist of artists) {
    pages.push({
      url: `${SITE_URL}/artists/${artist.slug}`,
      lastModified: new Date(artist.updatedAt),
      changeFrequency: 'weekly',
      priority: 0.6,
    });
  }
  return pages;
}
