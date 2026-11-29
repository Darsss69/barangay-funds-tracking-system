/**
 * Download rows as a CSV file that opens correctly in Excel (UTF-8 with BOM, so ₱ shows).
 *   downloadCsv('daily-2026-11-30.csv', [['Date', 'Amount'], ['2026-11-30', '1200.00']])
 */
export function downloadCsv(filename, rows) {
  const escape = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = '﻿' + rows.map((r) => r.map(escape).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Plain number for spreadsheets (no ₱, no thousands separators). */
export const n = (v) => (Number(v) || 0).toFixed(2);
