/**
 * Builds the ER diagrams for the Barangay Funds Tracking System.
 *
 *   cd docs && npm install && npm run erd
 *
 * Output (in docs/erd/):
 *   eer-conceptual.svg / .png   Conceptual EER diagram, Crow's Foot notation (Hoffer, Ramesh & Topi style),
 *                               hand-placed so the supertype/subtype part reads like the textbook.
 *   logical-model.svg / .png    Logical model: relations (tables) with business attributes, PK/FK and a line per
 *                               foreign key, no data types (DBMS-independent).
 *   physical-model.svg / .png   Physical model: every column with its MySQL/MariaDB data type, NOT NULL, unique keys.
 *                               Both are read from ../schema/schema.sql and laid out with ELK (orthogonal routing).
 * PNGs are rendered by headless Chrome (set CHROME=path\to\chrome.exe if it is not in the default place).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ELK from 'elkjs/lib/elk.bundled.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const FONT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
const INK = '#111827';
const MUTED = '#4b5563';
const LINE = '#1f2937';
const HEAD = '#e8eefc';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const textW = (s, size = 13) => String(s).length * size * 0.5; // close enough for Segoe UI / Arial

const svgDoc = (w, h, body, title) => `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${FONT}">
<title>${esc(title)}</title>
<rect width="${w}" height="${h}" fill="#ffffff"/>
${body}
</svg>
`;

// `extra` may set its own stroke-width; only add the default when it doesn't (duplicate attributes are invalid XML).
const line = (x1, y1, x2, y2, extra = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${LINE}"${/stroke-width/.test(extra) ? '' : ' stroke-width="1.5"'} ${extra}/>`;
const circle = (p, r, fill = '#fff') => `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${fill}" stroke="${LINE}" stroke-width="1.5"/>`;
const text = (x, y, s, { size = 13, weight = 400, anchor = 'start', fill = INK, style = '' } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}" ${style}>${esc(s)}</text>`;

// =====================================================================================
// 1. Conceptual EER diagram (hand-placed)
// =====================================================================================

const ROW = 18;
const HEADER = 32;

/** Entity box. attrs: '#X' identifier, '~X' partial identifier, '[X]' derived, plain otherwise. */
function entity({ x, y, w = 230, name, sub, attrs, weak = false }) {
  const h = HEADER + attrs.length * ROW + 10;
  let s = `<g>`;
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="${LINE}" stroke-width="1.6"/>`;
  if (weak) s += `<rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${h - 8}" fill="none" stroke="${LINE}" stroke-width="1.2"/>`;
  s += `<rect x="${x + (weak ? 4 : 0.8)}" y="${y + (weak ? 4 : 0.8)}" width="${w - (weak ? 8 : 1.6)}" height="${HEADER - (weak ? 4 : 0.8)}" fill="${HEAD}"/>`;
  s += line(x + (weak ? 4 : 0), y + HEADER, x + w - (weak ? 4 : 0), y + HEADER);
  s += text(x + w / 2, y + 21, name, { size: 14, weight: 700, anchor: 'middle' });
  if (sub) s += text(x + w - 10, y + 21, sub, { size: 10.5, anchor: 'end', fill: MUTED, style: 'font-style="italic"' });
  attrs.forEach((a, i) => {
    const ty = y + HEADER + 16 + i * ROW;
    const tx = x + 12;
    let label = a;
    if (a.startsWith('#') || a.startsWith('~')) label = a.slice(1);
    // identifier: solid underline; partial identifier: dashed underline (drawn by the font, so it fits the text exactly)
    const deco = a.startsWith('#') ? 'style="text-decoration: underline"' : a.startsWith('~') ? 'style="text-decoration: underline dashed"' : '';
    s += text(tx, ty, label, { size: 12.5, style: deco });
  });
  s += `</g>`;
  return { svg: s, x, y, w, h, cx: x + w / 2, bottom: y + h, right: x + w };
}

/** Crow's Foot end at point E. u = unit vector pointing from the line INTO the entity. Inner symbol = maximum, outer = minimum. */
function crowEnd(E, u, min, max) {
  const n = { x: -u.y, y: u.x };
  const at = (d) => ({ x: E.x - u.x * d, y: E.y - u.y * d });
  const bar = (d) => { const p = at(d); return line(p.x + n.x * 8, p.y + n.y * 8, p.x - n.x * 8, p.y - n.y * 8); };
  let s = '';
  if (max === 'N') {
    const a = at(16);
    s += line(a.x, a.y, E.x + n.x * 9, E.y + n.y * 9) + line(a.x, a.y, E.x, E.y) + line(a.x, a.y, E.x - n.x * 9, E.y - n.y * 9);
    s += min === 1 ? bar(22) : circle(at(28), 5);
  } else {
    s += bar(7);
    s += min === 1 ? bar(13) : circle(at(21), 5);
  }
  return s;
}

const unit = (a, b) => { const dx = b.x - a.x; const dy = b.y - a.y; const l = Math.hypot(dx, dy); return { x: dx / l, y: dy / l }; };

/** Relationship line through points, Crow's Foot at both ends, and a verb + cardinality label. */
function relationship({ points, from, to, verb, card, label, double = false }) {
  const P = points.map(([x, y]) => ({ x, y }));
  let s = '';
  if (double) {
    // identifying relationship (straight vertical segment only)
    s += line(P[0].x - 2, P[0].y, P[1].x - 2, P[1].y) + line(P[0].x + 2, P[0].y, P[1].x + 2, P[1].y);
  } else {
    s += `<polyline points="${P.map((p) => `${p.x},${p.y}`).join(' ')}" fill="none" stroke="${LINE}" stroke-width="1.5"/>`;
  }
  s += crowEnd(P[0], unit(P[1], P[0]), from.min, from.max);
  s += crowEnd(P.at(-1), unit(P.at(-2), P.at(-1)), to.min, to.max);
  const [lx, ly] = label;
  const w = Math.max(textW(verb, 12.5), textW(card, 11)) + 16;
  s += `<rect x="${lx - w / 2}" y="${ly - 17}" width="${w}" height="34" rx="4" fill="#fff" stroke="#d1d5db"/>`;
  s += text(lx, ly - 2, verb, { size: 12.5, weight: 600, anchor: 'middle' });
  s += text(lx, ly + 12, card, { size: 11, anchor: 'middle', fill: MUTED });
  return s;
}

function buildEER() {
  const W = 1540;
  const H = 1150;
  const fund = entity({ x: 60, y: 70, name: 'FUND', attrs: ['#Fund ID', 'Fund Code', 'Name', 'Source', 'Fiscal Year', 'Appropriation', '[Available Balance]'] });
  const project = entity({ x: 450, y: 70, name: 'PROJECT', attrs: ['#Project ID', 'Project Code', 'Name', 'Description', 'Budget', 'Status', 'Start Date', 'Target End Date', 'Decision Remarks', 'Closed Date', 'Archived Date', '[Remaining Budget]'] });
  const alloc = entity({ x: 840, y: 70, name: 'ALLOCATION (CASH ADVANCE)', attrs: ['#Allocation ID', 'Allocation Code', 'Purpose', 'Amount', 'Due Date', 'Status', 'Decision Remarks', 'Audit Remarks', '[Balance]'] });
  const user = entity({ x: 1250, y: 70, name: 'USER', attrs: ['#User ID', 'Name', 'Email', 'Password (hashed)', 'Role', 'Position Title', 'Is Active'] });
  const audit = entity({ x: 1250, y: 350, name: 'AUDIT LOG', attrs: ['#Log ID', 'Action', 'Subject Type', 'Subject ID', 'Old Values', 'New Values', 'IP Address', 'Logged At'] });
  const tx = entity({ x: 840, y: 440, name: 'TRANSACTION', sub: 'supertype', attrs: ['#Transaction ID', 'Transaction Type', 'Amount', 'Transaction Date', 'Reference No', 'Status (posted / void)', 'Void Reason', 'Voided Date'] });

  const subY = 800;
  const subW = 230;
  const gap = 40;
  const start = tx.cx - (4 * subW + 3 * gap) / 2;
  const subs = [
    { name: 'RELEASE', value: 'release', attrs: ['DV No', 'Payment Mode', 'Check No', 'Received By Name'] },
    { name: 'EXPENSE', value: 'expense', attrs: ['Item Description', 'Quantity', 'Unit', 'Unit Cost', 'Supplier', 'Receipt No', 'Receipt File', 'Review Status', 'Review Remarks'] },
    { name: 'REFUND', value: 'refund', attrs: ['OR No'] },
    { name: 'COLLECTION', value: 'collection', attrs: ['OR No', 'Payor', 'Nature of Collection'] },
  ].map((d, i) => ({ ...d, box: entity({ x: start + i * (subW + gap), y: subY, w: subW, name: d.name, attrs: d.attrs }) }));
  const refund = subs[2].box;
  const denom = entity({ x: refund.x, y: 960, w: subW, name: 'REFUND DENOMINATION', weak: true, attrs: ['~Kind (bill / coin)', '~Denomination', 'Quantity', 'Subtotal'] });

  let s = '';
  s += text(60, 40, 'Barangay Funds Tracking System — Conceptual EER Diagram', { size: 20, weight: 700 });
  s += text(W - 60, 40, "Crow's Foot notation (Hoffer, Ramesh & Topi)", { size: 13, anchor: 'end', fill: MUTED });

  const relY = 118;
  s += relationship({ points: [[fund.right, relY], [project.x, relY]], from: { min: 1, max: 1 }, to: { min: 0, max: 'N' }, verb: 'Finances', card: '1  :  0..*', label: [(fund.right + project.x) / 2, relY] });
  s += relationship({ points: [[project.right, relY], [alloc.x, relY]], from: { min: 1, max: 1 }, to: { min: 0, max: 'N' }, verb: 'Is split into', card: '1  :  0..*', label: [(project.right + alloc.x) / 2, relY] });
  s += relationship({ points: [[user.x, relY], [alloc.right, relY]], from: { min: 1, max: 1 }, to: { min: 0, max: 'N' }, verb: 'Holds', card: '1  :  0..*', label: [(user.x + alloc.right) / 2, relY] });
  s += relationship({ points: [[alloc.cx, alloc.bottom], [tx.cx, tx.y]], from: { min: 0, max: 1 }, to: { min: 0, max: 'N' }, verb: 'Is liquidated through', card: '0..1  :  0..*', label: [alloc.cx, (alloc.bottom + tx.y) / 2] });
  const txMid = tx.y + 92;
  s += relationship({ points: [[fund.cx, fund.bottom], [fund.cx, txMid], [tx.x, txMid]], from: { min: 1, max: 1 }, to: { min: 0, max: 'N' }, verb: 'Is affected by', card: '1  :  0..*', label: [(fund.cx + tx.x) / 2 + 40, txMid] });
  const busX = 1170;
  s += relationship({ points: [[user.x, 200], [busX, 200], [busX, txMid], [tx.right, txMid]], from: { min: 1, max: 1 }, to: { min: 0, max: 'N' }, verb: 'Records', card: '1  :  0..*', label: [busX, 380] });
  s += relationship({ points: [[user.cx, user.bottom], [audit.cx, audit.y]], from: { min: 0, max: 1 }, to: { min: 0, max: 'N' }, verb: 'Performs', card: '0..1  :  0..*', label: [user.cx, (user.bottom + audit.y) / 2] });
  s += relationship({ points: [[refund.cx, refund.bottom], [denom.cx, denom.y]], from: { min: 1, max: 1 }, to: { min: 1, max: 'N' }, verb: 'Is counted as', card: '1  :  1..*', label: [denom.cx, (refund.bottom + denom.y) / 2], double: true });

  // Supertype / subtype: double line (total specialization) to the "d" circle (disjoint), then to each subtype.
  const c = { x: tx.cx, y: 690 };
  const r = 17;
  s += line(c.x - 2.5, tx.bottom, c.x - 2.5, c.y - r) + line(c.x + 2.5, tx.bottom, c.x + 2.5, c.y - r);
  s += circle(c, r);
  s += text(c.x, c.y + 5, 'd', { size: 16, weight: 700, anchor: 'middle' });
  s += text(c.x + 14, tx.bottom + 22, 'Transaction Type', { size: 12.5, weight: 600 });
  s += text(c.x + 14, tx.bottom + 37, '(discriminator)', { size: 11, fill: MUTED });
  const busY = 760;
  s += line(c.x, c.y + r, c.x, busY);
  s += line(subs[0].box.cx, busY, subs[3].box.cx, busY);
  subs.forEach((d) => {
    s += line(d.box.cx, busY, d.box.cx, d.box.y);
    s += text(d.box.cx + 7, busY + 26, `“${d.value}”`, { size: 12, fill: MUTED, style: 'font-style="italic"' });
  });

  s += [fund, project, alloc, user, audit, tx, ...subs.map((d) => d.box), denom].map((e) => e.svg).join('\n');
  s += legend(60, 800);
  return svgDoc(W, H, s, 'Barangay Funds Tracking System — Conceptual EER Diagram');
}

function legend(x, y) {
  const w = 340;
  let s = `<rect x="${x}" y="${y}" width="${w}" height="320" rx="6" fill="#fafafa" stroke="#9ca3af"/>`;
  s += text(x + 14, y + 24, 'Legend', { size: 14, weight: 700 });
  let ly = y + 50;
  const sample = (min, max, label) => {
    const a = { x: x + 16, y: ly };
    const b = { x: x + 86, y: ly };
    let t = line(a.x, a.y, b.x, b.y) + line(b.x, b.y - 10, b.x, b.y + 10, 'stroke-width="1"');
    t += crowEnd(b, { x: 1, y: 0 }, min, max);
    t += text(x + 100, ly + 4, label, { size: 12 });
    ly += 26;
    return t;
  };
  s += sample(1, 1, 'Mandatory one (exactly 1)');
  s += sample(0, 1, 'Optional one (0 or 1)');
  s += sample(1, 'N', 'Mandatory many (1 or more)');
  s += sample(0, 'N', 'Optional many (0 or more)');
  ly += 4;
  s += text(x + 16, ly, 'Identifier', { size: 12, style: 'style="text-decoration: underline"' });
  s += text(x + 100, ly, 'underlined', { size: 12, fill: MUTED });
  ly += 22;
  s += text(x + 16, ly, 'Partial id', { size: 12, style: 'style="text-decoration: underline dashed"' });
  s += text(x + 100, ly, 'dashed underline (weak entity)', { size: 12, fill: MUTED });
  ly += 22;
  s += text(x + 16, ly, '[Derived]', { size: 12 }) + text(x + 100, ly, 'computed, not stored', { size: 12, fill: MUTED });
  ly += 24;
  s += `<rect x="${x + 16}" y="${ly - 12}" width="60" height="22" fill="#fff" stroke="${LINE}" stroke-width="1.4"/><rect x="${x + 19}" y="${ly - 9}" width="54" height="16" fill="none" stroke="${LINE}"/>`;
  s += text(x + 100, ly + 4, 'Weak entity (double border);', { size: 12 });
  ly += 16;
  s += text(x + 100, ly + 4, 'double line = identifying relationship', { size: 12, fill: MUTED });
  ly += 30;
  s += circle({ x: x + 46, y: ly }, 13) + text(x + 46, ly + 5, 'd', { size: 14, weight: 700, anchor: 'middle' });
  s += text(x + 100, ly - 2, 'Disjoint subtypes (exactly one type);', { size: 12 });
  s += text(x + 100, ly + 14, 'double line from the supertype = total', { size: 12, fill: MUTED });
  return s;
}

// =====================================================================================
// 2. Relational schema diagram (from schema.sql, laid out with ELK)
// =====================================================================================

function parseSchema(sql) {
  const tables = [];
  const re = /CREATE TABLE `(\w+)` \(([\s\S]*?)\n\) ENGINE/g;
  let m;
  while ((m = re.exec(sql))) {
    const [, name, body] = m;
    const cols = [];
    const pk = new Set();
    const fks = [];
    const uniques = new Set();
    for (const raw of body.split('\n')) {
      const l = raw.trim();
      let c;
      if ((c = l.match(/^`(\w+)` (\w+)(\([^)]*\))?( unsigned)?/))) {
        let type = c[2].toUpperCase();
        if (['VARCHAR', 'DECIMAL', 'CHAR'].includes(type)) type += c[3] ?? '';
        if (type === 'LONGTEXT' && /json_valid/.test(l)) type = 'JSON';
        if (type === 'TINYINT' && c[3] === '(1)') type = 'BOOLEAN';
        cols.push({ name: c[1], type, nullable: !/NOT NULL/.test(l) });
      } else if ((c = l.match(/^PRIMARY KEY \(([^)]+)\)/))) {
        c[1].replace(/`/g, '').split(',').forEach((k) => pk.add(k.trim()));
      } else if ((c = l.match(/^UNIQUE KEY `\w+` \(([^)]+)\)/))) {
        c[1].replace(/`/g, '').split(',').forEach((k) => uniques.add(k.trim()));
      } else if ((c = l.match(/FOREIGN KEY \(`(\w+)`\) REFERENCES `(\w+)` \(`(\w+)`\)/))) {
        fks.push({ col: c[1], table: c[2], ref: c[3] });
      }
    }
    // created_at + updated_at shown as one row to keep the boxes compact
    const merged = [];
    for (const col of cols) {
      if (col.name === 'updated_at' && merged.at(-1)?.name === 'created_at') merged.at(-1).name = 'created_at / updated_at';
      else merged.push(col);
    }
    tables.push({ name, cols: merged, pk, fks, uniques });
  }
  return tables;
}

// Technical columns left out of the LOGICAL model (they exist only for the framework / bookkeeping).
const TECHNICAL = new Set(['created_at / updated_at', 'remember_token', 'email_verified_at']);
let TW = 300; // table width
const TH = 30; // header
const TR = 19; // row

async function buildRelational(mode) {
  const logical = mode === 'logical';
  TW = logical ? 250 : 300;
  const sql = fs.readFileSync(path.join(here, '..', 'schema', 'schema.sql'), 'utf8');
  const tables = parseSchema(sql).map((t) => (logical ? { ...t, cols: t.cols.filter((c) => !TECHNICAL.has(c.name)) } : t));
  const rowY = (i) => TH + i * TR + TR / 2;
  const idx = Object.fromEntries(tables.map((t) => [t.name, t]));

  const graph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.layered.spacing.nodeNodeBetweenLayers': '110',
      'elk.spacing.nodeNode': '45',
      'elk.spacing.edgeEdge': '16',
      'elk.spacing.edgeNode': '24',
      'elk.layered.spacing.edgeEdgeBetweenLayers': '16',
      'elk.layered.spacing.edgeNodeBetweenLayers': '24',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
      'elk.padding': '[top=110,left=40,bottom=40,right=40]',
    },
    children: tables.map((t) => ({
      id: t.name,
      width: TW,
      height: TH + t.cols.length * TR + 6,
      layoutOptions: { 'elk.portConstraints': 'FIXED_POS' },
      ports: t.cols.flatMap((c, i) => [
        { id: `${t.name}.${c.name}.E`, x: TW, y: rowY(i), width: 0, height: 0, layoutOptions: { 'elk.port.side': 'EAST' } },
        { id: `${t.name}.${c.name}.W`, x: 0, y: rowY(i), width: 0, height: 0, layoutOptions: { 'elk.port.side': 'WEST' } },
      ]),
    })),
    edges: tables.flatMap((t) => t.fks.map((fk, i) => ({
      id: `${t.name}.${fk.col}->${fk.table}`,
      sources: [`${t.name}.${fk.col}.E`],
      targets: [`${fk.table}.${fk.ref}.W`],
    }))),
  };

  const out = await new ELK().layout(graph);
  const W = Math.ceil(out.width);
  const H = Math.ceil(out.height) + 70;

  const title = logical
    ? 'Barangay Funds Tracking System — Logical Data Model (relational, 3NF)'
    : 'Barangay Funds Tracking System — Physical Data Model (MySQL / MariaDB, InnoDB)';
  let s = text(40, 40, title, { size: 20, weight: 700 });
  s += text(40, 62, logical
    ? 'PK = primary key (underlined) · FK = foreign key (italic) · UQ = unique · each line is a referential-integrity link from an FK to the PK it references · no data types: independent of any DBMS'
    : 'PK = primary key · FK = foreign key (the line runs from the FK column to the primary key it references) · UQ = unique · right column = MySQL data type, * = NOT NULL', { size: 12.5, fill: MUTED });
  s += text(40, 80, 'Blue lines: the 10 foreign keys that record WHO did something (created_by, approved_by, custodian_id, released_by, audited_by, recorded_by, voided_by, received_by, user_id). They share one path into users.id.', { size: 12.5, fill: '#2563eb' });

  // edges first, so tables sit on top of line ends
  for (const e of out.edges) {
    const toUsers = e.id.endsWith('->users');
    const color = toUsers ? '#2563eb' : '#374151';
    for (const sec of e.sections) {
      const pts = [sec.startPoint, ...(sec.bendPoints ?? []), sec.endPoint];
      s += `<polyline points="${pts.map((p) => `${p.x},${p.y}`).join(' ')}" fill="none" stroke="${color}" stroke-width="1.4"/>`;
      const a = sec.startPoint;
      s += `<circle cx="${a.x + 3}" cy="${a.y}" r="3" fill="${color}"/>`;
      const b = sec.endPoint;
      s += `<path d="M ${b.x} ${b.y} l -9 -5 v 10 z" fill="${color}"/>`;
    }
  }

  for (const n of out.children) {
    const t = idx[n.id];
    const fkCols = new Set(t.fks.map((f) => f.col));
    s += `<g><rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" fill="#fff" stroke="${LINE}" stroke-width="1.5"/>`;
    s += `<rect x="${n.x + 0.75}" y="${n.y + 0.75}" width="${n.width - 1.5}" height="${TH - 0.75}" fill="${HEAD}"/>`;
    s += line(n.x, n.y + TH, n.x + n.width, n.y + TH);
    s += text(n.x + 12, n.y + 20, t.name, { size: 14, weight: 700 });
    t.cols.forEach((c, i) => {
      const y = n.y + rowY(i) + 4;
      const tags = [t.pk.has(c.name) && 'PK', fkCols.has(c.name) && 'FK', t.uniques.has(c.name) && !t.pk.has(c.name) && 'UQ'].filter(Boolean).join(',');
      if (i % 2 === 1) s += `<rect x="${n.x + 1}" y="${n.y + TH + i * TR}" width="${n.width - 2}" height="${TR}" fill="#f8fafc"/>`;
      s += text(n.x + 10, y, tags, { size: 10.5, weight: 700, fill: tags.includes('PK') ? '#1d4ed8' : '#92400e' });
      const isPk = t.pk.has(c.name);
      const style = [isPk && 'text-decoration="underline"', fkCols.has(c.name) && !isPk && 'font-style="italic"'].filter(Boolean).join(' ');
      s += text(n.x + 58, y, c.name, { size: 12, weight: isPk ? 700 : 400, style });
      if (!logical) s += text(n.x + n.width - 10, y, c.type + (c.nullable ? '' : ' *'), { size: 10.5, anchor: 'end', fill: MUTED });
    });
    s += `</g>`;
  }
  s += text(40, H - 24, logical
    ? 'Generic entity: transactions is the supertype; release_details, expense_details, refund_details and collection_details are its subtypes (their PK is also the FK to transactions.id).'
    : '* = NOT NULL.  Engine InnoDB, utf8mb4.  All foreign keys ON DELETE RESTRICT.  Triggers block deleting transactions and changing or deleting audit_logs.  Full DDL: docs/schema/schema.sql', { size: 12, fill: MUTED });
  return { svg: svgDoc(W, H, s, title), W, H };
}

// =====================================================================================
// PNG via headless Chrome
// =====================================================================================

function findChrome() {
  const candidates = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

function toPng(svgPath, w, h) {
  const chrome = findChrome();
  if (!chrome) {
    console.warn('  (no Chrome/Edge found: PNG skipped; set CHROME=path)');
    return;
  }
  const png = svgPath.replace(/\.svg$/, '.png');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'erd-chrome-'));
  const r = spawnSync(chrome, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${profile}`,
    '--force-device-scale-factor=2', `--window-size=${w},${h}`, `--screenshot=${png}`, 'file:///' + svgPath.replace(/\\/g, '/'),
  ], { stdio: 'ignore', timeout: 60000 });
  fs.rmSync(profile, { recursive: true, force: true });
  console.log(fs.existsSync(png) ? `  wrote ${path.basename(png)}` : `  PNG failed (exit ${r.status})`);
}

// =====================================================================================

const eer = buildEER();
const eerPath = path.join(here, 'eer-conceptual.svg');
fs.writeFileSync(eerPath, eer);
console.log('wrote eer-conceptual.svg');
toPng(eerPath, 1540, 1150);

for (const mode of ['logical', 'physical']) {
  const rel = await buildRelational(mode);
  const relPath = path.join(here, `${mode}-model.svg`);
  fs.writeFileSync(relPath, rel.svg);
  console.log(`wrote ${mode}-model.svg (${rel.W}×${rel.H})`);
  toPng(relPath, rel.W, rel.H);
}
