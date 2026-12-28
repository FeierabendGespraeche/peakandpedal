// Weekly feed: one polite download from Overpass for everybody instead of one per phone.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { runnerImport } from 'vite';

const { module: P } = await runnerImport('./src/data/places.ts'), { module: G } = await runnerImport('./src/data/land.ts'), cfg = JSON.parse(await readFile('feed/gebiete.json', 'utf8')), OUT = 'feed/out/places', STEP = 1, wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const URLS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
async function ask(box) {
  for (let i = 0; i < 6; i++) {
    try { const r = await fetch(URLS[i % 2], { method: 'POST', body: new URLSearchParams({ data: P.queryBox(box, 180) }), headers: { 'User-Agent': 'PeakAndPedal-Feed/1.0 (+https://github.com/FeierabendGespraeche/peakandpedal)' } }); if (r.ok) { const j = await r.json(); if (!j.remark) return j.elements; } console.log('  wartet', r.status); } catch (e) { console.log('  wartet', e.message); } await wait(20 * (i + 1));
  } throw new Error(`Overpass antwortet nicht für ${box}`);
}
await rm('feed/out', { recursive: true, force: true }); await mkdir(OUT, { recursive: true }); const t = Date.now(), done = new Set(); let cells = 0, places = 0;
const want = new Set(cfg.laender), inside = (x, y) => { for (let a = 0; a <= 8; a++) for (let b = 0; b <= 8; b++) if (want.has(G.landAt(x + a / 8, y + b / 8))) return true; return false; };
const boxes = []; for (let x = -10; x < 25; x += STEP) for (let y = 36; y < 56; y += STEP) if (inside(x, y)) boxes.push([x, y]); console.log(`${boxes.length} Felder`); if (process.argv.includes('--liste')) process.exit(0);
for (const [x, y] of boxes) {
  const k = `${x}_${y}`; done.add(k); const el = await ask([x, y, x + STEP, y + STEP]), by = new Map();
  for (const c of P.cellsIn([x + 1e-6, y + 1e-6, x + STEP - 1e-6, y + STEP - 1e-6], 64)) by.set(`${c.x}_${c.y}`, []);
  for (const e of el) { const p = P.toPlace(e); if (!p) continue; const c = P.cellAt(p.lng, p.lat); by.get(`${c.x}_${c.y}`)?.push(p); }
  for (const [key, raw] of by) { const list = P.tidy(raw); await writeFile(`${OUT}/${key}.json`, JSON.stringify({ t, rules: P.RULES, places: list })); cells++; places += list.length; } console.log(`${done.size}/${boxes.length} ${k}: ${el.length}`); await wait(5);
}
if (places < 100000) throw new Error('Zu wenige Orte, der alte Stand bleibt online.');
await writeFile('feed/out/stand.json', JSON.stringify({ t, cells, places, quelle: '© OpenStreetMap, ODbL 1.0' })); console.log(`${places} Orte in ${cells} Feldern`);
