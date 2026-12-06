/**
 * Renders every ```mermaid block in docs/flow/*.md to SVG + PNG (docs/flow/img/).
 *
 *   cd docs && npm install && npm run flow
 *
 * Name a diagram by putting  <!-- png: some-name -->  on the line before its ```mermaid block.
 * GitHub draws the Mermaid blocks itself; the PNGs are for printing, slides, and the defense.
 * Uses the Mermaid library from node_modules inside headless Chrome (set CHROME=path if needed).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, 'img');
fs.mkdirSync(outDir, { recursive: true });
const mermaidJs = pathToFileURL(path.join(here, '..', 'node_modules', 'mermaid', 'dist', 'mermaid.min.js')).href;

// ---- collect diagrams ---------------------------------------------------------------
const diagrams = [];
for (const file of fs.readdirSync(here).filter((f) => f.endsWith('.md')).sort()) {
  const md = fs.readFileSync(path.join(here, file), 'utf8');
  const re = /(?:<!--\s*png:\s*([\w-]+)\s*-->\s*\n)?```mermaid\n([\s\S]*?)```/g;
  let m;
  let i = 0;
  while ((m = re.exec(md))) {
    i += 1;
    diagrams.push({ name: m[1] ?? `${file.replace(/\.md$/, '')}-${i}`, code: m[2] });
  }
}
if (!diagrams.length) {
  console.log('No mermaid blocks found.');
  process.exit(0);
}

// ---- headless Chrome over the DevTools protocol ----------------------------------------
const chromePath = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean).find((p) => fs.existsSync(p));
if (!chromePath) throw new Error('Chrome or Edge not found. Set CHROME=path\\to\\chrome.exe');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-chrome-'));
const chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--allow-file-access-from-files', 'about:blank']);
chrome.stdout.resume();
chrome.stderr.resume();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let port;
for (let i = 0; i < 100 && !port; i++) {
  const f = path.join(profile, 'DevToolsActivePort');
  if (fs.existsSync(f)) port = fs.readFileSync(f, 'utf8').split('\n')[0].trim();
  else await sleep(150);
}
const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let seq = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
});
const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
  return r.result.result.value;
};

const page = path.join(profile, 'render.html');
fs.writeFileSync(page, `<!doctype html><html><head><meta charset="utf-8">
<style>body{margin:0;background:#fff;font-family:'Segoe UI',Arial,sans-serif} #out{display:inline-block;padding:24px}</style>
<script src="${mermaidJs}"></script></head><body><div id="out"></div>
<script>mermaid.initialize({ startOnLoad: false, theme: 'default', securityLevel: 'loose',
  fontFamily: "'Segoe UI', Arial, sans-serif", flowchart: { htmlLabels: true, curve: 'basis' } });</script></body></html>`);
await send('Page.enable');
await send('Page.navigate', { url: pathToFileURL(page).href });
await sleep(1500);

// ---- render each diagram -------------------------------------------------------------
let failed = 0;
for (const d of diagrams) {
  try {
    const svg = await evaluate(`(async () => {
      const { svg } = await mermaid.render('d_${d.name.replace(/\W/g, '_')}', ${JSON.stringify(d.code)});
      return svg;
    })()`);
    fs.writeFileSync(path.join(outDir, `${d.name}.svg`), svg);
    const box = await evaluate(`(() => {
      const out = document.getElementById('out');
      out.innerHTML = ${JSON.stringify(svg)};
      const el = out.querySelector('svg');
      const vb = el.viewBox.baseVal;
      el.style.maxWidth = 'none';
      el.setAttribute('width', vb.width);
      el.setAttribute('height', vb.height);
      const r = out.getBoundingClientRect();
      return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
    })()`);
    await send('Emulation.setDeviceMetricsOverride', { width: box.w, height: box.h, deviceScaleFactor: 2, mobile: false });
    await sleep(300);
    const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: box.w, height: box.h, scale: 1 } });
    fs.writeFileSync(path.join(outDir, `${d.name}.png`), Buffer.from(shot.result.data, 'base64'));
    console.log(`  ${d.name}  (${box.w}×${box.h})`);
  } catch (e) {
    failed += 1;
    console.error(`  ${d.name}: FAILED — ${String(e.message).split('\n')[0]}`);
  }
}

ws.close();
chrome.kill();
setTimeout(() => fs.rmSync(profile, { recursive: true, force: true }), 500);
console.log(`${diagrams.length - failed} of ${diagrams.length} diagrams rendered to docs/flow/img/`);
process.exitCode = failed ? 1 : 0;
