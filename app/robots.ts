import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-metadata';

/** Same rules as the old public/robots.txt; the sitemap address follows SITE_URL. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
