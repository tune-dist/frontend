/** Stream Analytics colours (rule 12). */

export const STORE_COLORS: Record<string, string> = {
  youtube: '#ef4444',
  spotify: '#22c55e',
  applemusic: '#f472b6',
  jiosaavn: '#2dd4bf',
  amazon: '#38bdf8',
  gaana: '#f97316',
  facebook: '#60a5fa',
};

/** Violet-first palette for releases, languages, genres and artists. */
export const PALETTE = ['#8b5cf6', '#f59e0b', '#14b8a6', '#ec4899', '#3b82f6', '#84cc16', '#f97316', '#06b6d4'];
export const OTHERS_COLOR = '#52525b';
export const OTHERS_KEY = '__others__';

/** Colour for a series: stores keep their brand colour, others use the palette by rank. */
export function colorFor(kind: 'dsp' | 'other', key: string, index: number): string {
  if (key === OTHERS_KEY) return OTHERS_COLOR;
  if (kind === 'dsp') return STORE_COLORS[key] ?? PALETTE[(index + 4) % PALETTE.length];
  return PALETTE[index % PALETTE.length];
}

/** Hex colour with alpha (for dimmed, unselected slices). */
export const withAlpha = (hex: string, alpha: string) => `${hex}${alpha}`;
