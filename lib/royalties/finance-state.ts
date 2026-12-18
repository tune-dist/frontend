import type {
  FinanceParams,
  FinanceReportGroup,
  FinanceReportSort,
  FinanceTrendSplit,
  SortDir,
} from '@/lib/api/finance';

/** Finance page state, kept in the URL so views can be shared and survive reloads. */

export const PERIOD_PRESETS = ['all', 'latest', '3', '6', '12', 'custom'] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];

export const FINANCE_TABS = ['payments', 'reports', 'split'] as const;
export type FinanceTab = (typeof FINANCE_TABS)[number];

export const FILTER_KEYS = ['store', 'release', 'artist', 'label'] as const;
export type FinanceFilterKey = (typeof FILTER_KEYS)[number];

const SPLITS: FinanceTrendSplit[] = ['none', 'store', 'release', 'label'];
const GROUPS: FinanceReportGroup[] = ['track', 'release', 'artist', 'label', 'store', 'month'];
const SORTS: FinanceReportSort[] = [
  'amount',
  'share',
  'change',
  'units',
  'label',
  'release',
  'artist',
  'isrc',
  'tracks',
  'topStore',
];

export interface FinancePageState {
  /** Another account (only for people who can see every account). */
  user: string;
  preset: PeriodPreset;
  from: string;
  to: string;
  store: string;
  release: string;
  artist: string;
  label: string;
  split: FinanceTrendSplit;
  group: FinanceReportGroup;
  sort: FinanceReportSort;
  dir: SortDir;
  page: number;
  q: string;
  tab: FinanceTab;
}

export const DEFAULT_STATE: FinancePageState = {
  user: '',
  preset: 'all',
  from: '',
  to: '',
  store: '',
  release: '',
  artist: '',
  label: '',
  split: 'none',
  group: 'track',
  sort: 'amount',
  dir: 'desc',
  page: 1,
  q: '',
  tab: 'payments',
};

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const OBJECT_ID = /^[a-f0-9]{24}$/i;

export const isMonth = (value: string) => MONTH.test(value);

const pick = <T extends string>(value: string | null, allowed: readonly T[], fallback: T): T =>
  value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;

const text = (value: string | null, max: number) => (value ?? '').trim().slice(0, max);

export function parseState(params: URLSearchParams): FinancePageState {
  const page = Number(params.get('page'));
  const user = params.get('user') ?? '';
  return {
    user: OBJECT_ID.test(user) ? user : '',
    preset: pick(params.get('period'), PERIOD_PRESETS, DEFAULT_STATE.preset),
    from: isMonth(params.get('from') ?? '') ? params.get('from')! : '',
    to: isMonth(params.get('to') ?? '') ? params.get('to')! : '',
    store: text(params.get('store'), 50),
    release: OBJECT_ID.test(params.get('release') ?? '') ? params.get('release')! : '',
    artist: text(params.get('artist'), 300),
    label: text(params.get('label'), 300),
    split: pick(params.get('split'), SPLITS, DEFAULT_STATE.split),
    group: pick(params.get('group'), GROUPS, DEFAULT_STATE.group),
    sort: pick(params.get('sort'), SORTS, DEFAULT_STATE.sort),
    dir: pick(params.get('dir'), ['asc', 'desc'] as const, DEFAULT_STATE.dir),
    page: Number.isInteger(page) && page > 0 ? page : 1,
    q: text(params.get('q'), 100),
    tab: pick(params.get('tab'), FINANCE_TABS, DEFAULT_STATE.tab),
  };
}

/** Only values that differ from the defaults go in the URL. */
export function serializeState(state: FinancePageState): URLSearchParams {
  const params = new URLSearchParams();
  const put = (key: string, value: string | number, fallback: string | number) => {
    if (value !== fallback && value !== '') params.set(key, String(value));
  };
  put('user', state.user, DEFAULT_STATE.user);
  put('period', state.preset, DEFAULT_STATE.preset);
  if (state.preset === 'custom') {
    put('from', state.from, '');
    put('to', state.to, '');
  }
  for (const key of FILTER_KEYS) put(key, state[key], '');
  put('split', state.split, DEFAULT_STATE.split);
  put('group', state.group, DEFAULT_STATE.group);
  put('sort', state.sort, DEFAULT_STATE.sort);
  put('dir', state.dir, DEFAULT_STATE.dir);
  put('page', state.page, DEFAULT_STATE.page);
  put('q', state.q, DEFAULT_STATE.q);
  put('tab', state.tab, DEFAULT_STATE.tab);
  return params;
}

/** "2026-07" + n months (n may be negative). */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export interface MonthSpan {
  from: string;
  to: string;
}

/**
 * Month range for a preset, from the months that have earnings.
 * Null when there are none. Custom ranges are swapped if reversed.
 */
export function resolveRange(
  preset: PeriodPreset,
  first: string | null,
  last: string | null,
  custom: { from: string; to: string },
): MonthSpan | null {
  if (!first || !last) return null;
  switch (preset) {
    case 'latest':
      return { from: last, to: last };
    case '3':
    case '6':
    case '12': {
      const start = addMonths(last, -(Number(preset) - 1));
      return { from: start < first ? first : start, to: last };
    }
    case 'custom': {
      const from = isMonth(custom.from) ? custom.from : first;
      const to = isMonth(custom.to) ? custom.to : last;
      return from <= to ? { from, to } : { from: to, to: from };
    }
    default:
      return { from: first, to: last };
  }
}

export function toParams(state: FinancePageState, range: MonthSpan): FinanceParams {
  return {
    userId: state.user || undefined,
    from: range.from,
    to: range.to,
    store: state.store || undefined,
    release: state.release || undefined,
    artist: state.artist || undefined,
    label: state.label || undefined,
  };
}

export const hasActiveFilters = (state: FinancePageState) => FILTER_KEYS.some((key) => !!state[key]);

/** Every month from `from` to `to`, both included (for the report form). */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let m = from; m <= to && out.length < 600; m = addMonths(m, 1)) out.push(m);
  return out;
}
