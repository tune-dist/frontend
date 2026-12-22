import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { compactNumber, humanList, initialsFor, jsonLd, matchesArtist, paletteFor } from './presentation';

vi.mock('next/cache', () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn() }));

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), 'utf8');

function filesUnder(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const rel = join(dir, name);
    return statSync(join(root, rel)).isDirectory() ? filesUnder(rel) : [rel];
  });
}

describe('artist presentation helpers', () => {
  it('escapes JSON-LD so a bio cannot close the script tag', () => {
    const out = jsonLd({ description: '</script><script>alert(1)</script> & more' });
    expect(out).not.toContain('</script>');
    expect(out).not.toContain('<');
    expect(out).not.toContain('&');
    expect(JSON.parse(out).description).toBe('</script><script>alert(1)</script> & more');
  });

  it('builds initials and a stable palette', () => {
    expect(initialsFor('DJ Glory')).toBe('G');
    expect(initialsFor('Geeta Rabari')).toBe('GR');
    expect(initialsFor('')).toBe('?');
    expect(paletteFor('Geeta Rabari')).toEqual(paletteFor('Geeta Rabari'));
  });

  it('formats numbers, lists and search matches', () => {
    expect(compactNumber(2_300_000)).toBe('2.3M');
    expect(compactNumber(1_000_000)).toBe('1M');
    expect(compactNumber(62_700)).toBe('63K');
    expect(humanList(['singer', 'composer', 'dj'])).toBe('singer, composer and dj');
    expect(matchesArtist({ name: 'Geeta Rabari', aliases: ['Geetaben'] }, 'geetab')).toBe(true);
  });
});

describe('artist revalidate route', () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.REVALIDATE_SECRET = 's3cret-value';
  });

  const call = async (secret?: string) => {
    const { POST } = await import('@/app/api/revalidate/artists/route');
    const headers: Record<string, string> = secret ? { 'x-revalidate-secret': secret } : {};
    return POST(new Request('http://localhost/api/revalidate/artists', { method: 'POST', headers }));
  };

  it('rejects calls without the shared secret', async () => {
    expect((await call()).status).toBe(401);
    expect((await call('wrong')).status).toBe(401);
  });

  it('rejects everything when no secret is configured', async () => {
    delete process.env.REVALIDATE_SECRET;
    expect((await call('anything')).status).toBe(401);
  });

  it('revalidates the artists tag with the right secret', async () => {
    const cache = await import('next/cache');
    expect((await call('s3cret-value')).status).toBe(200);
    expect(cache.revalidateTag).toHaveBeenCalledWith('artists');
  });
});

describe('artist pages', () => {
  it('directory and profile are server components with escaped JSON-LD', () => {
    for (const page of ['app/artists/page.tsx', 'app/artists/[slug]/page.tsx']) {
      const source = read(page);
      expect(source).not.toContain("'use client'");
      expect(source).toContain('jsonLd(');
      expect(source).not.toMatch(/JSON\.stringify\(/);
    }
  });

  it('profile page sets canonical, noindex for thin pages and redirects old slugs', () => {
    const source = read('app/artists/[slug]/page.tsx');
    expect(source).toContain('alternates: { canonical: url }');
    expect(source).toContain('artist.indexable');
    expect(source).toContain('permanentRedirect(');
  });

  it('never names the distribution partner in artist UI', () => {
    const files = [...filesUnder('components/artists'), ...filesUnder('app/artists'), ...filesUnder('components/admin/artists')];
    for (const file of files) {
      expect({ file, leak: /\b(PDL|COSMOS|Believe)\b/i.test(read(file)) }).toEqual({ file, leak: false });
    }
  });

  it('sitemap keeps every page the static sitemap had, plus artists', () => {
    const source = read('app/sitemap.ts');
    for (const path of [
      "'/'", '/academy', '/blogs', '/contact', '/faqs', '/features', '/guides', '/pricing', '/privacy',
      '/royalty-splits', '/sell-grow', '/smart-music', '/terms', '/testimonials', '/artists',
    ]) {
      expect(source).toContain(path);
    }
    expect(source).toContain('fetchArtistSitemap');
  });

  it('the admin roster is in the sidebar right after Testimonials, gated by VIEW_ARTISTS', () => {
    const source = read('lib/dashboard-navigation.ts');
    const testimonials = source.indexOf("'/dashboard/admin/testimonials'");
    const roster = source.indexOf("'/dashboard/admin/artists', permission: 'VIEW_ARTISTS'");
    expect(roster).toBeGreaterThan(testimonials);
    expect(source.slice(testimonials, roster).split('\n').length).toBe(2);
  });
});

describe('who sees the artist Artist Page', () => {
  it('staff with VIEW_ARTISTS use the roster; artists with PROFILE get their own page', async () => {
    const { canUseOwnArtistPage } = await import('@/lib/permissions');
    expect(canUseOwnArtistPage({ role: 'super_admin', permissions: [] } as never)).toBe(false);
    expect(canUseOwnArtistPage({ role: 'admin', permissions: ['PROFILE', 'VIEW_ARTISTS'] } as never)).toBe(false);
    expect(canUseOwnArtistPage({ role: 'artist', permissions: ['PROFILE'] } as never)).toBe(true);
    expect(canUseOwnArtistPage({ role: 'artist', permissions: [] } as never)).toBe(false);
  });
});

describe('no enquiry or booking form (guide, 21 Dec 2026)', () => {
  it('artist pages collect no visitor contact details; they only link to report a correction', () => {
    const files = [...filesUnder('components/artists'), ...filesUnder('app/artists')];
    for (const file of files) {
      const source = read(file);
      expect({ file, form: /enquir|booking|Connect with|type="tel"/i.test(source) }).toEqual({ file, form: false });
    }
    expect(read('app/artists/[slug]/page.tsx')).toContain('Report a correction');
    expect(read('lib/api/artists.ts')).not.toMatch(/\/enquiries/);
  });
});

describe('artist photos (guide: uploaded → Spotify → Instagram → initials)', () => {
  it('crops uploads to the centre square', async () => {
    const { centerSquare, PHOTO_MAX_BYTES } = await import('./photo-upload');
    expect(centerSquare(1200, 800)).toEqual({ sx: 200, sy: 0, size: 800 });
    expect(centerSquare(600, 900)).toEqual({ sx: 0, sy: 150, size: 600 });
    expect(PHOTO_MAX_BYTES).toBe(2 * 1024 * 1024);
  });

  it('never blurs, crops into share cards or overlays text on a Spotify image', () => {
    const profile = read('app/artists/[slug]/page.tsx');
    expect(profile).toContain("photo={artist.photo?.from === 'uploaded' ? artist.photo : null}");
    expect(profile).toContain("artist.photo?.from === 'uploaded'\n      ? { url: artist.photo.url");
    expect(profile).toContain('Photo from Spotify');
    expect(read('components/artists/artist-card.tsx')).toContain("artist.photo?.from !== 'uploaded'");
    expect(read('components/artists/artist-photo.tsx')).toContain('unoptimized={linked ||');
    // Hero wall: straight square tiles (no tilt, no crop) and a Spotify credit.
    const page = read('app/artists/page.tsx');
    expect(page).toContain('Artist photos from Spotify');
    const wallCss = read('components/artists/artists.module.css');
    expect(wallCss).toMatch(/\.wall \{[^}]*\}/);
    expect(wallCss.match(/\.wall \{[^}]*\}/)![0]).not.toContain('rotate');
    expect(wallCss).toMatch(/\.wall \.ph \{[^}]*aspect-ratio: 1;/);
    // The plain (Spotify) card rules must outrank the base .fcard rules, or the name lands on the photo.
    const css = read('components/artists/artists.module.css');
    expect(css).toMatch(/\.fcard\.fcardPlain \.fcardCap \{[^}]*position: static/);
    expect(css.indexOf('.fcard.fcardPlain')).toBeGreaterThan(css.indexOf('.fcard .ph {'));
  });

  it('uploads go through the square WebP step', () => {
    expect(read('lib/api/artists.ts')).toContain('await prepareArtistPhoto(original)');
  });
});
