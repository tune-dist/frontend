/**
 * Formatting for royalty amounts and months. Royalties are often fractions of
 * a paisa per line, so tiny amounts show as "<₹0.01" instead of "₹0.00".
 */

const INR = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** ₹1,480.62 · <₹0.01 · −₹2.50 */
export function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  const abs = Math.abs(amount);
  if (abs > 0 && abs < 0.005) return amount < 0 ? '−<₹0.01' : '<₹0.01';
  const text = INR.format(abs);
  return amount < 0 ? `−${text}` : text;
}

/** Full precision for audit views: ₹0.000246. */
export function formatInrExact(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  const fixed = Math.abs(amount)
    .toFixed(6)
    .replace(/(\.\d\d\d*?)0+$/, '$1');
  const [whole, fraction] = fixed.split('.');
  const grouped = Number(whole).toLocaleString('en-IN');
  return `${amount < 0 ? '−' : ''}₹${grouped}.${fraction}`;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-07" → "Jul 2026". */
export function formatMonth(month: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month ?? '');
  if (!match) return month || '—';
  return `${MONTH_NAMES[Number(match[2]) - 1] ?? match[2]} ${match[1]}`;
}

/** "Jul 2026 – Sep 2026", or one month. */
export function formatPeriod(from: string, to: string): string {
  return from === to ? formatMonth(from) : `${formatMonth(from)} – ${formatMonth(to)}`;
}

export function formatCount(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : Math.round(value).toLocaleString('en-IN');
}

export function percentOf(part: number, total: number): string {
  if (!total) return '0%';
  const pct = (part / total) * 100;
  return `${pct >= 99.5 && pct < 100 ? 99 : Math.round(pct)}%`;
}

/** Whole rupees for big numbers (₹1,481), full format below ₹10 (₹0.46, <₹0.01). */
export function formatInrShort(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  if (Math.abs(amount) < 10) return formatInr(amount);
  const text = `₹${Math.round(Math.abs(amount)).toLocaleString('en-IN')}`;
  return amount < 0 ? `−${text}` : text;
}

/** Axis ticks: ₹0.25 under ₹10, whole rupees above. */
export function formatInrTick(value: number): string {
  if (value === 0) return '₹0';
  return Math.abs(value) < 10
    ? `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
    : `₹${Math.round(value).toLocaleString('en-IN')}`;
}
