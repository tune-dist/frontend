import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createPageMetadata, OG_IMAGE, SITE_URL, siteUrl } from './site-metadata';

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const walk = (dir: string): string[] =>
  readdirSync(join(root, dir)).flatMap((name) => {
    const rel = `${dir}/${name}`;
    return statSync(join(root, rel)).isDirectory() ? walk(rel) : [rel];
  });

describe('site URL (kratolib.com, no www)', () => {
  it('builds absolute URLs on the bare domain', () => {
    expect(SITE_URL).toBe('https://kratolib.com');
    expect(siteUrl('/')).toBe('https://kratolib.com');
    expect(siteUrl('/pricing')).toBe('https://kratolib.com/pricing');
  });

  it('page metadata has a self canonical and a complete Open Graph block', () => {
    const m = createPageMetadata('T', 'D', '/pricing');
    expect(m.alternates?.canonical).toBe('https://kratolib.com/pricing');
    expect(m.openGraph).toMatchObject({
      url: 'https://kratolib.com/pricing',
      siteName: 'Kratolib',
      locale: 'en_IN',
      type: 'website',
      images: [OG_IMAGE],
    });
    expect(m.twitter).toMatchObject({ card: 'summary_large_image', images: [OG_IMAGE.url] });
  });

  it('sets no canonical or og:url without a path (e.g. not-found pages)', () => {
    const m = createPageMetadata('T', 'D');
    expect(m.alternates).toBeUndefined();
    expect((m.openGraph as { url?: string }).url).toBeUndefined();
  });

  it('every public indexable page passes its own path', () => {
    const pages: Record<string, string> = {
      'app/page.tsx': "'/'",
      'app/pricing/page.tsx': "'/pricing'",
      'app/features/page.tsx': "'/features'",
      'app/contact/page.tsx': "'/contact'",
      'app/faqs/page.tsx': "'/faqs'",
      'app/privacy/page.tsx': "'/privacy'",
      'app/terms/page.tsx': "'/terms'",
      'app/testimonials/page.tsx': "'/testimonials'",
      'app/royalty-splits/page.tsx': "'/royalty-splits'",
      'app/sell-grow/page.tsx': "'/sell-grow'",
      'app/smart-music/page.tsx': "'/smart-music'",
      'app/academy/page.tsx': "'/academy'",
      'app/blogs/page.tsx': "'/blogs'",
      'app/guides/page.tsx': "'/guides'",
      'app/artists/page.tsx': "'/artists'",
    };
    for (const [file, path] of Object.entries(pages)) {
      expect({ file, ok: read(file).includes(`${path},`) || read(file).includes(`${path})`) }).toEqual({ file, ok: true });
    }
    // A blog post canonicalises to itself, never to /blogs.
    expect(read('app/blogs/[slug]/page.tsx')).toContain('`/blogs/${encodeURIComponent(blog.slug)}`');
  });

  it('no layout sets a canonical or og:url that pages would inherit', () => {
    for (const file of walk('app').filter((f) => f.endsWith('layout.tsx'))) {
      const src = read(file);
      expect({ file, canonical: /canonical\s*:|alternates\s*:/.test(src), url: /\burl:\s*SITE_URL/.test(src) }).toEqual({
        file,
        canonical: false,
        url: false,
      });
    }
  });

  it('robots comes from app/robots.ts only, and no stray www remains outside the legal pages', () => {
    expect(existsSync(join(root, 'public/robots.txt'))).toBe(false);
    expect(read('app/robots.ts')).toContain('`${SITE_URL}/sitemap.xml`');
    const allowed = new Set(['components/privacy-page-content.tsx', 'components/terms-page-content.tsx']);
    const files = [...walk('app'), ...walk('lib'), ...walk('components'), ...walk('public')].filter(
      (f) => /\.(tsx?|txt|xml|json)$/.test(f) && !f.endsWith('.test.ts'),
    );
    for (const file of files) {
      if (allowed.has(file)) continue;
      expect({ file, www: read(file).includes('www.kratolib.com') }).toEqual({ file, www: false });
    }
  });
});
