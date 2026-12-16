import { describe, expect, it } from 'vitest';
import { colorFor, OTHERS_COLOR, OTHERS_KEY, PALETTE } from './colors';
import {
  bucketLabel,
  changeOf,
  DEFAULT_STATE,
  formatNumber,
  parseState,
  resolveRange,
  serializeState,
  toApiFilters,
  trendCsv,
} from './state';

describe('resolveRange (relative to the latest data date)', () => {
  const first = '2026-11-20';
  const last = '2026-12-03';

  it('latest report is only the last data date', () => {
    expect(resolveRange('last', first, last)).toEqual({ from: last, to: last });
  });

  it('last 7 / 30 days end on the last data date', () => {
    expect(resolveRange('7', first, last)).toEqual({ from: '2026-11-27', to: last });
    // Clamped to the first data date.
    expect(resolveRange('30', first, last)).toEqual({ from: first, to: last });
  });

  it('this month starts on the 1st of the last data date month', () => {
    expect(resolveRange('month', first, last)).toEqual({ from: '2026-12-01', to: last });
    expect(resolveRange('month', '2026-12-02', last)).toEqual({ from: '2026-12-02', to: last });
  });

  it('all time is first to last data date', () => {
    expect(resolveRange('all', first, last)).toEqual({ from: first, to: last });
  });

  it('custom ranges are clamped and swapped', () => {
    expect(resolveRange('custom', first, last, { from: '2026-12-02', to: '2026-11-01' })).toEqual({
      from: first,
      to: '2026-12-02',
    });
    expect(resolveRange('custom', first, last, { from: 'bad' })).toEqual({ from: first, to: last });
  });

  it('returns null with no data', () => {
    expect(resolveRange('all', null, null)).toBeNull();
  });
});

describe('URL state', () => {
  it('round-trips and leaves out defaults', () => {
    const state = {
      ...DEFAULT_STATE,
      preset: 'custom' as const,
      from: '2026-12-01',
      to: '2026-12-03',
      dsp: 'spotify',
      language: 'gujarati',
      bucket: 'week' as const,
      page: 3,
    };
    const params = serializeState(state);
    expect(params.toString()).toBe(
      'range=custom&from=2026-12-01&to=2026-12-03&dsp=spotify&language=gujarati&bucket=week&page=3',
    );
    expect(parseState(params)).toEqual(state);
    expect(serializeState(DEFAULT_STATE).toString()).toBe('');
  });

  it('ignores unknown or unsafe values', () => {
    const state = parseState(
      new URLSearchParams('range=forever&bucket=year&page=-2&from=2026-12-01&sort=evil'),
    );
    expect(state).toMatchObject({ preset: 'all', bucket: 'day', page: 1, from: '', sort: 'streams' });
  });

  it('builds API params with the release id', () => {
    expect(
      toApiFilters({ ...DEFAULT_STATE, release: 'r1', isrc: 'INKK62600059' }, { from: 'a', to: 'b' }),
    ).toEqual({ from: 'a', to: 'b', releaseId: 'r1', isrc: 'INKK62600059' });
  });
});

describe('formatting', () => {
  it('uses Indian number format', () => {
    expect(formatNumber(1234567.4)).toBe('12,34,567');
  });

  it('labels buckets', () => {
    expect(bucketLabel('2026-12-08', 'day')).toBe('8 Dec');
    expect(bucketLabel('2026-12-08', 'week')).toBe('Week of 8 Dec');
    expect(bucketLabel('2026-12', 'month')).toBe('Dec 2026');
  });

  it('describes the change vs the previous period', () => {
    expect(changeOf(10, 5, false)).toEqual({ kind: 'no-history' });
    expect(changeOf(10, 0, true)).toEqual({ kind: 'new' });
    expect(changeOf(0, 0, true)).toEqual({ kind: 'none' });
    expect(changeOf(15, 10, true)).toEqual({ kind: 'up', percent: '50.0%' });
    expect(changeOf(9, 12, true)).toEqual({ kind: 'down', percent: '25.0%' });
  });

  it('exports the trend as CSV', () => {
    expect(trendCsv(['2026-12-01'], [{ label: 'A, B', data: [3] }])).toBe('Period,"A, B"\n2026-12-01,3');
  });
});

describe('colours', () => {
  it('keeps store colours and uses the palette for the rest', () => {
    expect(colorFor('dsp', 'youtube', 3)).toBe('#ef4444');
    expect(colorFor('other', 'gujarati', 0)).toBe(PALETTE[0]);
    expect(colorFor('other', OTHERS_KEY, 2)).toBe(OTHERS_COLOR);
  });
});
