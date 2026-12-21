import { config } from '@/lib/config';
import type { ArtistCard, ArtistDetail } from '@/lib/artists/types';

/** Every artist page and the directory carry this tag; the backend revalidates it on edits. */
export const ARTISTS_CACHE_TAG = 'artists';
/** Fallback refresh if a revalidate call is ever missed. */
export const ARTISTS_REVALIDATE_SECONDS = 3600;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${config.apiUrl}${path}`, {
      next: { tags: [ARTISTS_CACHE_TAG], revalidate: ARTISTS_REVALIDATE_SECONDS },
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchArtistDirectory(): Promise<ArtistCard[]> {
  return (await getJson<ArtistCard[]>('/artists')) ?? [];
}

export async function fetchArtist(slug: string): Promise<ArtistDetail | null> {
  if (!SLUG.test(slug) || slug.length > 80) return null;
  return getJson<ArtistDetail>(`/artists/${slug}`);
}

export async function fetchArtistSitemap(): Promise<Array<{ slug: string; updatedAt: string }>> {
  return (await getJson<Array<{ slug: string; updatedAt: string }>>('/artists/sitemap')) ?? [];
}
