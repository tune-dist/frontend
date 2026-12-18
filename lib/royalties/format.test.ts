import { describe, expect, it } from 'vitest';
import {
  formatInr,
  formatInrExact,
  formatInrShort,
  formatInrTick,
  formatMonth,
  formatPeriod,
  percentOf,
} from './format';

describe('royalty formatting', () => {
  it('formats rupees, showing tiny amounts as <₹0.01', () => {
    expect(formatInr(1480.619802)).toBe('₹1,480.62');
    expect(formatInr(123456.5)).toBe('₹1,23,456.50');
    expect(formatInr(0.000246)).toBe('<₹0.01');
    expect(formatInr(0)).toBe('₹0.00');
    expect(formatInr(-2.5)).toBe('−₹2.50');
    expect(formatInr(null)).toBe('—');
  });

  it('keeps full precision for audit views, without trailing zeros', () => {
    expect(formatInrExact(0.000246)).toBe('₹0.000246');
    expect(formatInrExact(0.051)).toBe('₹0.051');
    expect(formatInrExact(1480.619802)).toBe('₹1,480.619802');
    expect(formatInrExact(2)).toBe('₹2.00');
  });

  it('names months and periods', () => {
    expect(formatMonth('2026-07')).toBe('Jul 2026');
    expect(formatPeriod('2026-07', '2026-09')).toBe('Jul 2026 – Sep 2026');
    expect(formatPeriod('2026-09', '2026-09')).toBe('Sep 2026');
  });

  it('never rounds a part up to 100%', () => {
    expect(percentOf(999, 1000)).toBe('99%');
    expect(percentOf(1000, 1000)).toBe('100%');
    expect(percentOf(1, 0)).toBe('0%');
  });

  it('shortens big amounts for chart labels', () => {
    expect(formatInrShort(1480.619802)).toBe('₹1,481');
    expect(formatInrShort(0.46)).toBe('₹0.46');
    expect(formatInrShort(0.0002)).toBe('<₹0.01');
    expect(formatInrTick(0.25)).toBe('₹0.25');
    expect(formatInrTick(1500)).toBe('₹1,500');
    expect(formatInrTick(0)).toBe('₹0');
  });
});
