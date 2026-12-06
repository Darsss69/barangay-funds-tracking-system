/**
 * Swimlane diagram of the whole project lifecycle (one lane per role), hand-placed on a grid
 * so lanes stay in order and no lines cross. Mermaid cannot draw true swimlanes.
 *
 *   cd docs && npm run flow     (runs this and render-flows.mjs)
 *
 * Output: docs/flow/img/lifecycle-swimlanes.svg and .png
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

// ---- grid ---------------------------------------------------------------------------
const LANES = [
  { id: 'adm', name: 'Admin', fill: '#f3f4f6' },
  { id: 'tre', name: 'Treasurer', fill: '#eff4ff' },
  { id: 'pb', name: 'Punong Barangay', fill: '#fdf4e7' },
  { id: 'cus', name: 'Custodian', fill: '#effaf3' },
  { id: 'aud', name: 'Auditor', fill: '#f5f0ff' },
  { id: 'sys', name: 'System (automatic)', fill: '#f8fafc' },
];
const LABEL_W = 132;
const COL_W = 150;
const LANE_H = 124;
const TOP = 78;
const COLS = 18;
const W = LABEL_W + COLS * COL_W + 24;
const H = TOP + LANES.length * LANE_H + 70;
const laneY = (id) => TOP + LANES.findIndex((l) => l.id === id) * LANE_H;
const cx = (col) => LABEL_W + col * COL_W + COL_W / 2;
const cy = (lane) => laneY(lane) + LANE_H / 2;

// ---- nodes --------------------------------------------------------------------------
// kind: task (rectangle), decision (diamond), state (rounded, automatic), start/end (pill)
const N = {};
const node = (id, lane, col, kind, label) => { N[id] = { id, lane, col, kind, label, x: cx(col), y: cy(lane) }; };
node('start', 'adm', 0, 'task', 'Set up user accounts\nand annual funds');
node('create', 'tre', 1, 'task', 'Create project\n(name, fund, budget)\nDraft');
node('submit', 'tre', 2, 'task', 'Submit for\napproval');
node('approveP', 'pb', 3, 'decision', 'Approve\nproject?');
node('ca', 'tre', 4, 'task', 'Create cash advance\n(custodian, amount,\ndue date)');
node('approveCA', 'pb', 5, 'decision', 'Approve cash\nadvance?');
node('cancelled', 'sys', 5, 'state', 'Cancelled');
node('release', 'tre', 6, 'task', 'Release cash\n(DV no., check no.)');
node('expense', 'cus', 7, 'task', 'Record each expense\nwith receipt photo');
node('liq', 'cus', 8, 'task', 'Submit\nliquidation');
node('review', 'aud', 9, 'task', 'Check every line\nagainst its receipt');
node('ok', 'aud', 10, 'decision', 'All lines\ncorrect?');
node('fix', 'cus', 10, 'task', 'Correct the\nflagged lines');
node('change', 'tre', 11, 'decision', 'Change left\nto return?');
node('count', 'tre', 12.25, 'task', 'Count bills and coins\n(must equal change)\nissue OR');
node('settled', 'sys', 13, 'state', 'Cash advance\nSettled');
node('all', 'sys', 14, 'decision', 'All advances\nsettled?');
node('closing', 'sys', 15, 'state', 'Project\nFor closing');
node('close', 'pb', 16, 'task', 'Close project\n(final report)');
node('archive', 'pb', 17, 'task', 'Archive\n(read-only)');

const SIZE = { task: [126, 64], state: [118, 50], decision: [118, 82] };
const box = (n) => { const [w, h] = SIZE[n.kind]; return { l: n.x - w / 2, r: n.x + w / 2, t: n.y - h / 2, b: n.y + h / 2, w, h }; };

// ---- edges (orthogonal, waypoints given explicitly) ------------------------------------
const E = [];
const edge = (pts, label, at) => E.push({ pts, label, at });
const R = (id) => ({ x: box(N[id]).r, y: N[id].y });
const L = (id) => ({ x: box(N[id]).l, y: N[id].y });
const T = (id, dx = 0) => ({ x: N[id].x + dx, y: box(N[id]).t });
const B = (id, dx = 0) => ({ x: N[id].x + dx, y: box(N[id]).b });

edge([R('start'), { x: N.create.x, y: N.start.y }, T('create')]);
edge([R('create'), L('submit')]);
edge([R('submit'), { x: N.approveP.x, y: N.submit.y }, T('approveP')]);
// reject project -> back to create (runs left inside the PB lane, then up)
edge([L('approveP'), { x: N.create.x, y: N.approveP.y }, B('create')], 'Reject + remarks:\nedit, resubmit', { x: cx(2), y: N.approveP.y });
edge([R('approveP'), { x: N.ca.x - 20, y: N.approveP.y }, B('ca', -20)], 'Approve', { x: (box(N.approveP).r + N.ca.x - 20) / 2, y: N.approveP.y });
edge([R('ca'), { x: N.approveCA.x, y: N.ca.y }, T('approveCA')]);
edge([B('approveCA'), T('cancelled')], 'Reject + remarks', { x: N.approveCA.x, y: cy('cus') });
edge([R('approveCA'), { x: N.release.x, y: N.approveCA.y }, B('release')], 'Approve', { x: (box(N.approveCA).r + N.release.x) / 2, y: N.approveCA.y });
edge([R('release'), { x: N.expense.x, y: N.release.y }, T('expense')]);
edge([R('expense'), L('liq')]);
edge([R('liq'), { x: N.review.x, y: N.liq.y }, T('review')]);
edge([R('review'), L('ok')]);
edge([T('ok'), B('fix')], 'No: flag lines', { x: N.ok.x, y: laneY('aud') + 4 });
// corrected lines go back to "Submit liquidation" along the top of the custodian lane
const topCus = laneY('cus') + 14;
edge([T('fix'), { x: N.fix.x, y: topCus }, { x: N.liq.x, y: topCus }, T('liq')]);
// approved -> Treasurer decides about change (rises between columns 10 and 11)
const riseX = cx(10) + COL_W / 2 - 6;
edge([R('ok'), { x: riseX, y: N.ok.y }, { x: riseX, y: N.change.y }, L('change')], 'Yes: approve', { x: riseX, y: cy('pb') });
edge([R('change'), L('count')], 'Yes', { x: (box(N.change).r + box(N.count).l) / 2, y: N.change.y });
edge([B('change'), { x: N.change.x, y: N.settled.y }, L('settled')], 'No: spent exactly', { x: N.change.x, y: cy('aud') });
edge([R('count'), { x: N.settled.x, y: N.count.y }, T('settled')]);
edge([R('settled'), L('all')]);
edge([R('all'), L('closing')], 'Yes', { x: (box(N.all).r + box(N.closing).l) / 2, y: N.all.y });
// more cash advances still open -> back to "Create cash advance" (along the bottom, then up)
const bottom = laneY('sys') + LANE_H - 12;
edge([B('all'), { x: N.all.x, y: bottom }, { x: N.ca.x + 22, y: bottom }, B('ca', 22)], 'No: other cash advances still open, or add another', { x: cx(9.5), y: bottom });
edge([R('closing'), { x: N.close.x, y: N.closing.y }, B('close')]);
edge([R('close'), L('archive')]);

// ---- draw ---------------------------------------------------------------------------
const textBlock = (x, y, label, { size = 12, weight = 400, fill = '#111827', anchor = 'middle' } = {}) => {
  const lines = String(label).split('\n');
  const lh = size * 1.22;
  const y0 = y - ((lines.length - 1) * lh) / 2 + size * 0.36;
  return lines.map((l, i) => `<text x="${x}" y="${y0 + i * lh}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}">${esc(l)}</text>`).join('');
};

let s = '';
s += `<text x="24" y="38" font-size="20" font-weight="700" fill="#111827">Barangay Funds Tracking System — Project lifecycle (swimlanes by role)</text>`;
s += `<text x="24" y="60" font-size="12.5" fill="#4b5563">Read left to right. Rectangles = a person's task · diamonds = decisions · green rounded boxes = status set automatically by the system.</text>`;

LANES.forEach((l, i) => {
  const y = TOP + i * LANE_H;
  s += `<rect x="0" y="${y}" width="${W}" height="${LANE_H}" fill="${l.fill}" stroke="#cbd5e1"/>`;
  s += `<rect x="0" y="${y}" width="${LABEL_W}" height="${LANE_H}" fill="#e5e7eb" stroke="#cbd5e1"/>`;
  s += textBlock(LABEL_W / 2, y + LANE_H / 2, l.name.replace(' (', '\n('), { size: 13, weight: 700 });
});

const arrow = (p, q) => {
  const dx = Math.sign(q.x - p.x);
  const dy = Math.sign(q.y - p.y);
  const a = 8;
  const w = 4.5;
  if (dx) return `<path d="M ${q.x} ${q.y} l ${-dx * a} ${-w} v ${2 * w} z" fill="#1f2937"/>`;
  return `<path d="M ${q.x} ${q.y} l ${-w} ${-dy * a} h ${2 * w} z" fill="#1f2937"/>`;
};
for (const e of E) {
  s += `<polyline points="${e.pts.map((p) => `${p.x},${p.y}`).join(' ')}" fill="none" stroke="#1f2937" stroke-width="1.5"/>`;
  s += arrow(e.pts.at(-2), e.pts.at(-1));
}
for (const e of E.filter((x) => x.label)) {
  const lines = e.label.split('\n');
  const w = Math.max(...lines.map((l) => l.length)) * 6.4 + 12;
  const h = lines.length * 14 + 6;
  s += `<rect x="${e.at.x - w / 2}" y="${e.at.y - h / 2}" width="${w}" height="${h}" rx="3" fill="#ffffff" stroke="#d1d5db"/>`;
  s += textBlock(e.at.x, e.at.y, e.label, { size: 11, fill: '#374151' });
}

for (const n of Object.values(N)) {
  const b = box(n);
  if (n.kind === 'decision') {
    s += `<path d="M ${n.x} ${b.t} L ${b.r} ${n.y} L ${n.x} ${b.b} L ${b.l} ${n.y} Z" fill="#fff7e6" stroke="#b45309" stroke-width="1.5"/>`;
    s += textBlock(n.x, n.y, n.label, { size: 11.5 });
  } else if (n.kind === 'state') {
    s += `<rect x="${b.l}" y="${b.t}" width="${b.w}" height="${b.h}" rx="${b.h / 2}" fill="#ecfdf3" stroke="#15803d" stroke-width="1.5"/>`;
    s += textBlock(n.x, n.y, n.label, { size: 12, weight: 600 });
  } else {
    s += `<rect x="${b.l}" y="${b.t}" width="${b.w}" height="${b.h}" rx="5" fill="#ffffff" stroke="#1f2937" stroke-width="1.4"/>`;
    s += textBlock(n.x, n.y, n.label, { size: 11.5 });
  }
}
s += `<text x="24" y="${H - 22}" font-size="12" fill="#4b5563">The Punong Barangay or the Admin may close and archive. The Treasurer may record expenses for a custodian. Every step is written to the audit log.</text>`;

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">
<title>Project lifecycle — swimlanes by role</title>
<rect width="${W}" height="${H}" fill="#ffffff"/>
${s}
</svg>
`;
const svgPath = path.join(outDir, 'lifecycle-swimlanes.svg');
fs.writeFileSync(svgPath, svg);

const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium']
  .filter(Boolean).find((p) => fs.existsSync(p));
if (chrome) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lane-chrome-'));
  spawnSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${profile}`, '--force-device-scale-factor=2',
    `--window-size=${W},${H}`, `--screenshot=${svgPath.replace(/\.svg$/, '.png')}`, 'file:///' + svgPath.replace(/\\/g, '/')], { stdio: 'ignore', timeout: 60000 });
  fs.rmSync(profile, { recursive: true, force: true });
}
console.log(`  lifecycle-swimlanes (hand-placed, ${W}×${H})`);
