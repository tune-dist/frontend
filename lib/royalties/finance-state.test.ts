import { describe, expect, it } from 'vitest';
import {
  addMonths,
  DEFAULT_STATE,
  monthsBetween,
  parseState,
  resolveRange,
  serializeState,
  toParams,
} from './finance-state';

describe('finance page state', () => {
  it('round-trips through the URL, keeping only non-defaults', () => {
    const state = {
      ...DEFAULT_STATE,
      preset: 'custom' as const,
      from: '2026-07',
      to: '2026-08',
      store: 'youtube',
      group: 'month' as const,
      tab: 'reports' as const,
      page: 3,
    };
    const qs = serializeState(state).toString();
    expect(qs).toBe('period=custom&from=2026-07&to=2026-08&store=youtube&group=month&page=3&tab=reports');
    expect(parseState(new URLSearchParams(qs))).toEqual(state);
    expect(serializeState(DEFAULT_STATE).toString()).toBe('');
  });

  it('ignores bad values from hand-edited URLs', () => {
    const state = parseState(
      new URLSearchParams('user=<script>&period=99&from=2026-13&sort=drop&page=-2&release=abc&dir=up'),
    );
    expect(state).toEqual(DEFAULT_STATE);
  });

  it('drops custom months unless the period is custom', () => {
    expect(serializeState({ ...DEFAULT_STATE, from: '2026-07', to: '2026-08' }).toString()).toBe('');
  });

  it('resolves presets against the months that have earnings', () => {
    expect(resolveRange('all', '2026-07', '2026-09', { from: '', to: '' })).toEqual({ from: '2026-07', to: '2026-09' });
    expect(resolveRange('latest', '2026-07', '2026-09', { from: '', to: '' })).toEqual({ from: '2026-09', to: '2026-09' });
    expect(resolveRange('3', '2026-01', '2026-09', { from: '', to: '' })).toEqual({ from: '2026-07', to: '2026-09' });
    // never starts before the first month with earnings
    expect(resolveRange('12', '2026-07', '2026-09', { from: '', to: '' })).toEqual({ from: '2026-07', to: '2026-09' });
    expect(resolveRange('custom', '2026-07', '2026-09', { from: '2026-09', to: '2026-08' })).toEqual({
      from: '2026-08',
      to: '2026-09',
    });
    expect(resolveRange('all', null, null, { from: '', to: '' })).toBeNull();
  });

  it('builds request params without empty filters', () => {
    expect(toParams({ ...DEFAULT_STATE, artist: 'nishad soni' }, { from: '2026-07', to: '2026-09' })).toEqual({
      userId: undefined,
      from: '2026-07',
      to: '2026-09',
      store: undefined,
      release: undefined,
      artist: 'nishad soni',
      label: undefined,
    });
  });

  it('steps months across years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -2)).toBe('2026-11');
    expect(monthsBetween('2026-11', '2027-01')).toEqual(['2026-11', '2026-12', '2027-01']);
  });
});
