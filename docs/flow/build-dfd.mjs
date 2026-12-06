/**
 * Level 1 data flow diagram (DeMarco/Yourdon style), hand-placed so that every flow is a straight
 * horizontal line: each row is  external entities -> process -> data stores.
 * External entities and data stores that appear in more than one row are drawn again and marked
 * as duplicates (standard DFD convention), which removes all crossing lines.
 *
 *   cd docs && npm run flow
 *
 * Output: docs/flow/img/dfd-level-1.svg and .png
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, 'img');
fs.mkdirSync(outDir, { recursive: true });
const FONT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// in: data flows toward the process · out: data flows away from the process
const ROWS = [
  { n: 1, name: 'Sign in\n(password + OTP)',
    left: [{ name: 'All users', flows: [['email, password, code', 'in'], ['token, role', 'out']] }],
    right: [{ id: 'D1', name: 'Users', flows: [['account', 'in']] }] },
  { n: 2, name: 'Manage users\nand funds',
    left: [{ name: 'Admin', flows: [['user accounts', 'in']] }, { name: 'Treasurer', flows: [['funds', 'in']] }],
    right: [{ id: 'D1', name: 'Users', dup: true, flows: [['account data', 'out']] }, { id: 'D2', name: 'Funds', flows: [['fund data', 'out']] }] },
  { n: 3, name: 'Manage\nprojects',
    left: [{ name: 'Treasurer', dup: true, flows: [['project details', 'in']] }, { name: 'Punong Barangay', flows: [['approve / reject', 'in']] }],
    right: [{ id: 'D2', name: 'Funds', dup: true, flows: [['fund balance', 'in']] }, { id: 'D3', name: 'Projects', flows: [['project, status', 'out']] }] },
  { n: 4, name: 'Manage cash\nadvances',
    left: [{ name: 'Treasurer', dup: true, flows: [['cash advance, DV no.', 'in']] }, { name: 'Punong Barangay', dup: true, flows: [['approve / reject', 'in']] }],
    right: [{ id: 'D4', name: 'Allocations', flows: [['cash advance, status', 'out']] }, { id: 'D5', name: 'Transactions', flows: [['release', 'out']] }] },
  { n: 5, name: 'Liquidate\nand audit',
    left: [{ name: 'Custodian', flows: [['expenses, receipts', 'in']] }, { name: 'Auditor', flows: [['line review, decision', 'in']] }],
    right: [{ id: 'D4', name: 'Allocations', dup: true, flows: [['status', 'out']] }, { id: 'D5', name: 'Transactions', dup: true, flows: [['expenses', 'out']] }, { id: 'D6', name: 'Receipt files', flows: [['receipt file', 'out']] }] },
  { n: 6, name: 'Record return\nof change',
    left: [{ name: 'Treasurer', dup: true, flows: [['OR no., bills and coins', 'in']] }],
    right: [{ id: 'D4', name: 'Allocations', dup: true, flows: [['settled', 'out']] }, { id: 'D5', name: 'Transactions', dup: true, flows: [['refund + count', 'out']] }] },
  { n: 7, name: 'Record\ncollections',
    left: [{ name: 'Treasurer', dup: true, flows: [['OR no., payor, amount', 'in']] }],
    right: [{ id: 'D5', name: 'Transactions', dup: true, flows: [['collection', 'out']] }] },
  { n: 8, name: 'Report\nand archive',
    left: [{ name: 'Admin · Punong Barangay\nTreasurer · Auditor', flows: [['reports, printouts, CSV', 'out']] }],
    right: [{ id: 'D3', name: 'Projects', dup: true, flows: [['projects', 'in']] }, { id: 'D4', name: 'Allocations', dup: true, flows: [['cash advances', 'in']] }, { id: 'D5', name: 'Transactions', dup: true, flows: [['posted transactions', 'in']] }] },
];

const EXT_X = 40;
const EXT_W = 210;
const BOX_H = 38;
const PCX = 560;
const R = 62;
const STORE_X = 850;
const STORE_W = 230;
const GAP = 50; // vertical distance between stacked items (< R so every line hits the circle)
const TOP = 96;
const W = STORE_X + STORE_W + 40;

const textBlock = (x, y, label, { size = 12.5, weight = 400, fill = '#111827', anchor = 'middle' } = {}) => {
  const lines = String(label).split('\n');
  const lh = size * 1.2;
  const y0 = y - ((lines.length - 1) * lh) / 2 + size * 0.35;
  return lines.map((l, i) => `<text x="${x}" y="${y0 + i * lh}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}">${esc(l)}</text>`).join('');
};
const arrowHead = (x, y, dir) => `<path d="M ${x} ${y} l ${-dir * 9} -5 v 10 z" fill="#1f2937"/>`;
const label = (x, y, t) => {
  const w = t.length * 6.3 + 12;
  return `<rect x="${x - w / 2}" y="${y - 9}" width="${w}" height="18" rx="3" fill="#fff" stroke="#e5e7eb"/>` + textBlock(x, y, t, { size: 11, fill: '#374151' });
};

let s = '';
s += `<text x="40" y="40" font-size="20" font-weight="700" fill="#111827">Barangay Funds Tracking System — Level 1 Data Flow Diagram</text>`;
s += `<text x="40" y="64" font-size="12.5" fill="#4b5563">Each row: external entities (left) send data to a process (circle), which reads or writes data stores (right). Every process also writes D7 Audit log.</text>`;

let y = TOP;
for (const row of ROWS) {
  const nL = row.left.reduce((a, it) => a + 1, 0);
  const nR = row.right.length;
  const n = Math.max(nL, nR, 1);
  const rowH = Math.max(n * GAP, 2 * R) + 34;
  const cy = y + rowH / 2;
  s += `<line x1="20" y1="${y + rowH}" x2="${W - 20}" y2="${y + rowH}" stroke="#eef0f3"/>`;

  const chordX = (dy) => Math.sqrt(R * R - dy * dy);
  const place = (items) => items.map((it, i) => ({ ...it, y: cy + (i - (items.length - 1) / 2) * GAP }));

  // external entities (left)
  for (const it of place(row.left)) {
    const two = it.flows.length === 2;
    const h = it.name.includes('\n') ? 46 : BOX_H;
    s += `<rect x="${EXT_X}" y="${it.y - h / 2}" width="${EXT_W}" height="${h}" fill="#fff" stroke="#1f2937" stroke-width="1.5"/>`;
    if (it.dup) s += `<line x1="${EXT_X}" y1="${it.y + h / 2 - 12}" x2="${EXT_X + 12}" y2="${it.y + h / 2}" stroke="#1f2937" stroke-width="1.4"/>`;
    s += textBlock(EXT_X + EXT_W / 2, it.y, it.name, { size: 12.5, weight: 600 });
    it.flows.forEach(([t, dir], j) => {
      const ly = it.y + (two ? (j === 0 ? -9 : 9) : 0);
      const x1 = EXT_X + EXT_W;
      const x2 = PCX - chordX(ly - cy);
      s += `<line x1="${x1}" y1="${ly}" x2="${x2}" y2="${ly}" stroke="#1f2937" stroke-width="1.4"/>`;
      s += dir === 'in' ? arrowHead(x2, ly, 1) : arrowHead(x1, ly, -1);
      s += label((x1 + x2) / 2, ly + (two ? (j === 0 ? -13 : 13) : 0), t);
    });
  }

  // data stores (right): open-ended box with the store id in its own cell
  for (const it of place(row.right)) {
    const [t, dir] = it.flows[0];
    const x1 = PCX + chordX(it.y - cy);
    const x2 = STORE_X;
    s += `<line x1="${x1}" y1="${it.y}" x2="${x2}" y2="${it.y}" stroke="#1f2937" stroke-width="1.4"/>`;
    s += dir === 'out' ? arrowHead(x2, it.y, 1) : arrowHead(x1, it.y, -1);
    s += label((x1 + x2) / 2, it.y, t);
    const top = it.y - BOX_H / 2;
    s += `<rect x="${STORE_X}" y="${top}" width="${STORE_W}" height="${BOX_H}" fill="#f8fafc" stroke="none"/>`;
    s += `<path d="M ${STORE_X + STORE_W} ${top} H ${STORE_X} V ${top + BOX_H} H ${STORE_X + STORE_W}" fill="none" stroke="#1f2937" stroke-width="1.5"/>`;
    s += `<line x1="${STORE_X + 46}" y1="${top}" x2="${STORE_X + 46}" y2="${top + BOX_H}" stroke="#1f2937" stroke-width="1.2"/>`;
    if (it.dup) s += `<line x1="${STORE_X + 6}" y1="${top}" x2="${STORE_X + 6}" y2="${top + BOX_H}" stroke="#1f2937" stroke-width="1.2"/>`;
    s += textBlock(STORE_X + 26, it.y, it.id, { size: 12.5, weight: 700 });
    s += textBlock(STORE_X + 58, it.y, it.name, { size: 12.5, anchor: 'start' });
  }

  // process
  s += `<circle cx="${PCX}" cy="${cy}" r="${R}" fill="#eef2ff" stroke="#3730a3" stroke-width="1.6"/>`;
  s += textBlock(PCX, cy - 22, String(row.n), { size: 14, weight: 700, fill: '#3730a3' });
  s += `<line x1="${PCX - R + 10}" y1="${cy - 12}" x2="${PCX + R - 10}" y2="${cy - 12}" stroke="#3730a3" stroke-width="1"/>`;
  s += textBlock(PCX, cy + 12, row.name, { size: 12.5, weight: 600 });
  y += rowH;
}

// legend
const ly = y + 30;
s += `<rect x="40" y="${ly - 16}" width="${EXT_W}" height="30" fill="#fff" stroke="#1f2937" stroke-width="1.4"/>` + textBlock(40 + EXT_W / 2, ly - 1, 'External entity', { size: 12 });
s += `<circle cx="${PCX - 170}" cy="${ly - 1}" r="16" fill="#eef2ff" stroke="#3730a3" stroke-width="1.4"/>` + textBlock(PCX - 105, ly - 1, 'Process', { size: 12 });
s += `<path d="M ${PCX + 30} ${ly - 16} H ${PCX - 20} V ${ly + 14} H ${PCX + 30}" fill="none" stroke="#1f2937" stroke-width="1.4"/>` + textBlock(PCX + 85, ly - 1, 'Data store', { size: 12 });
s += textBlock(40, ly + 36, 'A small diagonal mark (entity) or an extra vertical line (store) means the same item drawn again in another row, so that no lines cross.', { size: 12, anchor: 'start', fill: '#4b5563' });
s += textBlock(40, ly + 56, 'D7 Audit log (audit_logs) is written by every process and is not drawn on each row.', { size: 12, anchor: 'start', fill: '#4b5563' });
const H = ly + 80;

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">
<title>Level 1 Data Flow Diagram</title>
<rect width="${W}" height="${H}" fill="#ffffff"/>
${s}
</svg>
`;
const svgPath = path.join(outDir, 'dfd-level-1.svg');
fs.writeFileSync(svgPath, svg);
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium']
  .filter(Boolean).find((p) => fs.existsSync(p));
if (chrome) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dfd-chrome-'));
  spawnSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${profile}`, '--force-device-scale-factor=2',
    `--window-size=${W},${H}`, `--screenshot=${svgPath.replace(/\.svg$/, '.png')}`, 'file:///' + svgPath.replace(/\\/g, '/')], { stdio: 'ignore', timeout: 60000 });
  fs.rmSync(profile, { recursive: true, force: true });
}
console.log(`  dfd-level-1 (hand-placed, ${W}×${H})`);
