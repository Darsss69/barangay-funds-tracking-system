const pesoFmt = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2 });
const numFmt = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 2 });

/** ₱1,234.56 */
export const peso = (n) => pesoFmt.format(Number(n) || 0);

/** 1,234.5 */
export const num = (n) => numFmt.format(Number(n) || 0);

/** Nov 30, 2026 (accepts "2026-11-30" or an ISO datetime) */
export function date(value) {
  if (!value) return '—';
  const d = typeof value === 'string' && value.length === 10 ? new Date(value + 'T00:00:00') : new Date(value);
  return d.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
}

/** Nov 30, 2026, 9:30 AM */
export function dateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-PH', {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

/** "3 days ago", "in 2 days" */
export function relative(value) {
  if (!value) return '';
  const diff = (new Date(value).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const steps = [[60, 'second'], [60, 'minute'], [24, 'hour'], [30, 'day'], [12, 'month'], [Infinity, 'year']];
  let v = diff;
  for (const [size, unit] of steps) {
    if (Math.abs(v) < size) return rtf.format(Math.round(v), unit);
    v /= size;
  }
  return '';
}

/** Today as YYYY-MM-DD in local time */
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const initials = (name = '') =>
  name.replace(/^(Hon\.|Engr\.|Atty\.)\s*/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
