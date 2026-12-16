/**
 * Stream Analytics page state, kept in the URL so links can be shared and a
 * refresh keeps the filters. Pure functions only (tested in state.test.ts).
 *
 * Dates are UTC calendar days (`YYYY-MM-DD`), the same as the backend's
 * `dataDate`, and ranges are relative to the latest data date, not today.
 */

export const DATE_PRESETS = ['last', '7', '30', 'month', 'all', 'custom'] as const;
export type DatePreset = (typeof DATE_PRESETS)[number];

export const PRESET_LABELS: Record<DatePreset, string> = {
  last: 'Latest report',
  '7': 'Last 7 days',
  '30': 'Last 30 days',
  month: 'This month',
  all: 'All time',
  custom: 'Custom range',
};

export type TrendBucket = 'day' | 'week' | 'month';
export type TrendSplit = 'none' | 'dsp' | 'release';
export type MatrixRows = 'track' | 'release';
export type ReportGroup = 'track' | 'release' | 'dsp' | 'artist' | 'language' | 'genre' | 'date';
export type ReportSort =
  | 'streams'
  | 'share'
  | 'change'
  | 'label'
  | 'release'
  | 'artist'
  | 'isrc'
  | 'tracks'
  | 'topStore'
  | 'activeDays';
export type SortDir = 'asc' | 'desc';

/** Filters that narrow every section (cross-filtering toggles these). */
export interface StreamFilterState {
  dsp: string;
  release: string;
  artist: string;
  language: string;
  genre: string;
  isrc: string;
}
export type FilterKey = keyof StreamFilterState;
export const FILTER_KEYS: FilterKey[] = ['dsp', 'release', 'artist', 'language', 'genre', 'isrc'];

export interface StreamPageState extends StreamFilterState {
  preset: DatePreset;
  from: string;
  to: string;
  bucket: TrendBucket;
  split: TrendSplit;
  mx: MatrixRows;
  group: ReportGroup;
  sort: ReportSort;
  dir: SortDir;
  page: number;
  q: string;
}

export const DEFAULT_STATE: StreamPageState = {
  preset: 'all',
  from: '',
  to: '',
  dsp: '',
  release: '',
  artist: '',
  language: '',
  genre: '',
  isrc: '',
  bucket: 'day',
  split: 'none',
  mx: 'track',
  group: 'track',
  sort: 'streams',
  dir: 'desc',
  page: 1,
  q: '',
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const REPORT_GROUPS: ReportGroup[] = ['track', 'release', 'dsp', 'artist', 'language', 'genre', 'date'];
const REPORT_SORTS: ReportSort[] = [
  'streams',
  'share',
  'change',
  'label',
  'release',
  'artist',
  'isrc',
  'tracks',
  'topStore',
  'activeDays',
];

const oneOf = <T extends string>(value: string | null, list: readonly T[], fallback: T): T =>
  value && (list as readonly string[]).includes(value) ? (value as T) : fallback;

export function isDateKey(value: string | null | undefined): value is string {
  if (!value || !DATE_RE.test(value)) return false;
  return new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

/** Read page state from URL search params; unknown values fall back to defaults. */
export function parseState(params: URLSearchParams): StreamPageState {
  const get = (key: string) => params.get(key);
  const text = (key: string, max = 200) => (get(key) ?? '').trim().slice(0, max);
  const page = Number.parseInt(get('page') ?? '', 10);
  const preset = oneOf(get('range'), DATE_PRESETS, DEFAULT_STATE.preset);

  return {
    preset,
    from: preset === 'custom' && isDateKey(get('from')) ? get('from')! : '',
    to: preset === 'custom' && isDateKey(get('to')) ? get('to')! : '',
    dsp: text('dsp', 40),
    release: text('release', 64),
    artist: text('artist', 300),
    language: text('language', 100),
    genre: text('genre', 100),
    isrc: text('isrc', 20),
    bucket: oneOf(get('bucket'), ['day', 'week', 'month'] as const, 'day'),
    split: oneOf(get('split'), ['none', 'dsp', 'release'] as const, 'none'),
    mx: oneOf(get('mx'), ['track', 'release'] as const, 'track'),
    group: oneOf(get('group'), REPORT_GROUPS, 'track'),
    sort: oneOf(get('sort'), REPORT_SORTS, 'streams'),
    dir: oneOf(get('dir'), ['asc', 'desc'] as const, 'desc'),
    page: Number.isFinite(page) && page > 0 ? page : 1,
    q: text('q', 100),
  };
}

/** Write page state to URL search params, leaving out defaults. */
export function serializeState(state: StreamPageState): URLSearchParams {
  const params = new URLSearchParams();
  const put = (key: string, value: string | number, fallback: string | number) => {
    if (value !== fallback && value !== '') params.set(key, String(value));
  };
  put('range', state.preset, DEFAULT_STATE.preset);
  if (state.preset === 'custom') {
    put('from', state.from, '');
    put('to', state.to, '');
  }
  for (const key of FILTER_KEYS) put(key, state[key], '');
  put('bucket', state.bucket, DEFAULT_STATE.bucket);
  put('split', state.split, DEFAULT_STATE.split);
  put('mx', state.mx, DEFAULT_STATE.mx);
  put('group', state.group, DEFAULT_STATE.group);
  put('sort', state.sort, DEFAULT_STATE.sort);
  put('dir', state.dir, DEFAULT_STATE.dir);
  put('page', state.page, DEFAULT_STATE.page);
  put('q', state.q, '');
  return params;
}

// ── dates ──────────────────────────────────────────────────────────────────

const DAY_MS = 86_400_000;
const toDate = (key: string) => new Date(`${key}T00:00:00Z`);

export function addDays(key: string, days: number): string {
  return new Date(toDate(key).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

export function daySpan(from: string, to: string): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY_MS) + 1;
}

/**
 * Turn a preset into a date range, relative to the latest data date (rule 4).
 * Ranges never start before the first data date. Custom ranges are clamped to
 * the data dates and swapped if reversed.
 */
export function resolveRange(
  preset: DatePreset,
  firstDate: string | null,
  lastDate: string | null,
  custom?: { from?: string; to?: string },
): { from: string; to: string } | null {
  if (!firstDate || !lastDate) return null;
  const clamp = (key: string) => (key < firstDate ? firstDate : key > lastDate ? lastDate : key);

  switch (preset) {
    case 'last':
      return { from: lastDate, to: lastDate };
    case '7':
    case '30':
      return { from: clamp(addDays(lastDate, 1 - Number(preset))), to: lastDate };
    case 'month':
      return { from: clamp(`${lastDate.slice(0, 8)}01`), to: lastDate };
    case 'custom': {
      let from = clamp(isDateKey(custom?.from) ? custom!.from! : firstDate);
      let to = clamp(isDateKey(custom?.to) ? custom!.to! : lastDate);
      if (from > to) [from, to] = [to, from];
      return { from, to };
    }
    case 'all':
    default:
      return { from: firstDate, to: lastDate };
  }
}

/** API query params for a filter set and a resolved range. */
export function toApiFilters(
  state: StreamFilterState,
  range: { from: string; to: string } | null,
): Record<string, string> {
  const params: Record<string, string> = {};
  if (range) {
    params.from = range.from;
    params.to = range.to;
  }
  if (state.dsp) params.dsp = state.dsp;
  if (state.release) params.releaseId = state.release;
  if (state.artist) params.artist = state.artist;
  if (state.language) params.language = state.language;
  if (state.genre) params.genre = state.genre;
  if (state.isrc) params.isrc = state.isrc;
  return params;
}

export const hasActiveFilters = (state: StreamFilterState) =>
  FILTER_KEYS.some((key) => !!state[key]);

// ── formatting (Indian number format, UTC dates) ───────────────────────────

const numberFormat = new Intl.NumberFormat('en-IN');
export const formatNumber = (n: number) => numberFormat.format(Math.round(n));

const dateFormat = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-IN', { ...options, timeZone: 'UTC' });
const niceFmt = dateFormat({ day: 'numeric', month: 'short', year: 'numeric' });
const shortFmt = dateFormat({ day: 'numeric', month: 'short' });
const monthFmt = dateFormat({ month: 'short', year: 'numeric' });

/** "1 Dec 2026" */
export const formatDate = (key: string) => niceFmt.format(toDate(key));
/** "1 Dec" */
export const formatShortDate = (key: string) => shortFmt.format(toDate(key));

/** Day: "8 Dec", week: "Week of 8 Dec", month ("2026-12"): "Dec 2026". */
export function bucketLabel(key: string, bucket: TrendBucket): string {
  if (bucket === 'month') return monthFmt.format(toDate(`${key}-01`));
  if (bucket === 'week') return `Week of ${formatShortDate(key)}`;
  return formatShortDate(key);
}

export type Change =
  | { kind: 'none' }
  | { kind: 'no-history' }
  | { kind: 'new' }
  | { kind: 'up' | 'down'; percent: string };

/** Rule 5: compare with the previous period of the same length. */
export function changeOf(current: number, previous: number, hasPrevious: boolean): Change {
  if (!hasPrevious) return { kind: 'no-history' };
  if (!previous) return current > 0 ? { kind: 'new' } : { kind: 'none' };
  const pct = ((current - previous) / previous) * 100;
  return { kind: pct >= 0 ? 'up' : 'down', percent: `${Math.abs(pct).toFixed(1)}%` };
}

/** "3 days" / "1 day" */
export const plural = (n: number, word: string) => `${formatNumber(n)} ${word}${n === 1 ? '' : 's'}`;

/** CSV text for the trend chart (one column per series). */
export function trendCsv(
  buckets: string[],
  datasets: Array<{ label: string; data: number[] }>,
): string {
  const cell = (v: string | number) => {
    let s = String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ['Period', ...datasets.map((d) => d.label)].map(cell).join(',');
  const rows = buckets.map((b, i) => [b, ...datasets.map((d) => d.data[i] ?? 0)].map(cell).join(','));
  return [header, ...rows].join('\n');
}
