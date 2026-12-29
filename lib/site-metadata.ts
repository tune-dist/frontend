import type { Metadata } from 'next'

/** The one public site address (no www). Canonicals, og:url, JSON-LD, sitemap and robots use it. */
export const SITE_URL = 'https://kratolib.com'

/**
 * Absolute public URL for a site path, e.g. siteUrl('/pricing'). The homepage is
 * "https://kratolib.com" without a trailing slash, the form Next.js prints in
 * its canonical tag, so the sitemap and canonicals match exactly.
 */
export function siteUrl(path = '/'): string {
  if (path === '/' || path === '') return SITE_URL
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
}

export const OG_IMAGE = {
  url: '/og-image.png',
  width: 1200,
  height: 630,
  alt: 'Kratolib - Music Distribution Platform',
} as const

/**
 * Open Graph fields every page shares. Next.js replaces a nested openGraph
 * object instead of merging it with the layout's, so each page repeats these.
 */
export const OG_DEFAULTS = {
  siteName: 'Kratolib',
  locale: 'en_IN',
  type: 'website',
} as const

export const DEFAULT_SITE_METADATA = {
  title: 'Kratolib - Distribute Your Music Worldwide',
  description:
    'Kratolib empowers independent artists to release their music to Spotify, Apple Music, YouTube, JioSaavn, and 150+ platforms — all from one dashboard.',
} as const

/** For pages with nothing to read yet: keep them out of search, still follow their links. */
export const NOINDEX_ROBOTS = { index: false, follow: true } as const

/**
 * Page metadata. Pass the page's own path for a self-referencing canonical and
 * og:url; without a path (e.g. a "not found" page) neither is set.
 */
export function createPageMetadata(title: string, description: string, path?: string): Metadata {
  const url = path === undefined ? undefined : siteUrl(path)
  return {
    title,
    description,
    ...(url ? { alternates: { canonical: url } } : {}),
    openGraph: {
      ...OG_DEFAULTS,
      title,
      description,
      ...(url ? { url } : {}),
      images: [OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [OG_IMAGE.url],
    },
  }
}
