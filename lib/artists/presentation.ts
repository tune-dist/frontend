import type { ArtistCard } from './types';

/** Initials-fallback palette from the design: [deep, bright] per artist. */
const PALETTE: ReadonlyArray<readonly [string, string]> = [
  ['#3b1a6e', '#8b3dff'],
  ['#4a1450', '#c044ff'],
  ['#0f3a44', '#2fd6c4'],
  ['#2b1a5c', '#5b6cff'],
  ['#4d1430', '#ff4d9d'],
  ['#1d2a5e', '#3b82f6'],
  ['#3d2a0f', '#f5a524'],
  ['#221035', '#7c3aed'],
];

/** Stable colour pair for a name (same name, same colours, server and client). */
export function paletteFor(name: string): readonly [string, string] {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/** "DJ Glory" → "G", "Geeta Rabari" → "GR". */
export function initialsFor(name: string): string {
  return (
    name
      .replace(/^(dj|dr\.?)\s+/i, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || '?'
  );
}

/** 2300000 → "2.3M", 62700 → "63K". */
export function compactNumber(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}K`;
  return String(n);
}

/** "Singer, composer and DJ" style list. */
export function humanList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function roleLine(a: Pick<ArtistCard, 'roles' | 'genre'>): string {
  return [a.roles.length ? a.roles.join(' · ') : 'Artist', a.genre].filter(Boolean).join(' · ');
}

/** Case-insensitive match on name or alias, for the directory autocomplete. */
export function matchesArtist(a: Pick<ArtistCard, 'name' | 'aliases'>, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return a.name.toLowerCase().includes(q) || a.aliases.some((x) => x.toLowerCase().includes(q));
}

/**
 * JSON for a <script type="application/ld+json"> block. Escapes "<", ">" and
 * "&" so text such as a bio containing "</script>" cannot end the block.
 */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
