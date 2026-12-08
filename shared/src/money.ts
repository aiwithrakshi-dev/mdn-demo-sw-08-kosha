/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

/** Money is always integer paise. 1 rupee = 100 paise. */

const inr = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function rupeesToPaise(rupees: number | string): number {
  const n = typeof rupees === 'string' ? Number(rupees.replace(/[^0-9.-]/g, '')) : rupees;
  if (!Number.isFinite(n)) throw new Error('Invalid amount');
  return Math.round(n * 100);
}

export function paiseToRupees(paise: number): number {
  return paise / 100;
}

/** Format integer paise as ₹1,23,456.00 (Indian grouping). */
export function formatPaise(paise: number): string {
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(Math.round(paise));
  const whole = Math.floor(abs / 100);
  const fraction = abs % 100;
  const wholeStr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(whole);
  return `${sign}₹${wholeStr}.${String(fraction).padStart(2, '0')}`;
}

/** Compact display for charts, e.g. ₹1.2L, ₹18.4k. */
export function formatPaiseCompact(paise: number): string {
  const r = Math.abs(paise) / 100;
  const sign = paise < 0 ? '-' : '';
  if (r >= 10000000) return `${sign}₹${(r / 10000000).toFixed(1)}Cr`;
  if (r >= 100000) return `${sign}₹${(r / 100000).toFixed(1)}L`;
  if (r >= 1000) return `${sign}₹${(r / 1000).toFixed(1)}k`;
  return `${sign}₹${r.toFixed(0)}`;
}

export function formatPercent(part: number, whole: number): string {
  if (whole <= 0) return '0%';
  return `${Math.min(100, Math.round((part / whole) * 100))}%`;
}

export function sumPaise(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

/** Escape values for CSV exports (formula injection safe). */
export function csvEscape(value: string | number | null | undefined): string {
  let s = value == null ? '' : String(value);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  if (/[",\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  return [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
}

export function paiseForCaps(rupees: number): number {
  return Math.round(rupees * 100);
}
