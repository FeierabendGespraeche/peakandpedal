// Wie viele Orte bekommen wirklich ein Bild? Zufällige Orte jeder Art, auch solche ohne Namen, mit den echten Diensten.
// Aufruf: node scripts/pruefe-bilder.mjs [Anzahl je Art]
import { runnerImport } from 'vite';
const UA = 'PeakAndPedal/1.0 (+https://github.com/FeierabendGespraeche/peakandpedal)', plain = globalThis.fetch; globalThis.fetch = (u, o = {}) => plain(u, { ...o, headers: { 'User-Agent': UA, ...(o.headers ?? {}) } });
const { module: P } = await runnerImport('./src/data/places.ts'), { module: B } = await runnerImport('./src/data/photo.ts'), wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), N = +(process.argv[2] ?? 25), all = {};
const URLS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const cell = async (lng, lat) => { const q = P.query(P.cellAt(lng, lat)); for (let i = 0; i < 8; i++) { try { const r = await fetch(URLS[i % 2], { method: 'POST', body: new URLSearchParams({ data: q }) }); if (r.ok) return (await r.json()).elements.map(P.toPlace).filter(Boolean); } catch { /* again */ } await wait(12 * (i + 1)); } return []; };
for (const [ort, lng, lat] of [['Wien', 16.37, 48.21], ['Graz', 15.44, 47.07], ['Schladming', 13.69, 47.39], ['Innsbruck', 11.4, 47.27], ['München', 11.58, 48.14], ['Annecy', 6.13, 45.9]]) {
  const ps = await cell(lng, lat), kinds = Object.groupBy(ps, (p) => p.kind); console.log(`\n===== ${ort}: ${ps.length} Orte`);
  for (const [k, l] of Object.entries(kinds)) {
    const pick = l.map((p) => [Math.sin(+p.id.slice(1) * 12.9898) * 43758.5453 % 1, p]).sort((a, b) => a[0] - b[0]).slice(0, N).map((x) => x[1]), n = { commons: 0, near: 0, web: 0, street: 0, mapillary: 0, keins: 0, fehler: 0 }, ex = [];
    for (const p of pick) { let x = null; for (const f of [B.tagged, B.near, (q) => B.website(q, true), B.street, B.mapillary]) { try { x = await f(p); } catch (e) { if (f !== B.website && !/web/.test(f.toString())) n.fehler++; } if (x) break; } n[x?.src ?? 'keins']++; if (x && ex.length < 4) ex.push(`${p.name || '(ohne Namen)'} -> ${x.src}: ${x.url}${x.away ? ` (${x.away} m)` : ''}`); await wait(.25); }
    const s = all[k] ??= { orte: 0, commons: 0, near: 0, web: 0, street: 0, mapillary: 0, keins: 0 }; s.orte += pick.length; for (const y of ['commons', 'near', 'web', 'street', 'mapillary', 'keins']) s[y] += n[y]; console.log(`${k.padEnd(8)} ${pick.length - n.keins}/${pick.length}  ${JSON.stringify(n)}`); for (const y of ex) console.log(`     ${y}`);
  } await wait(5);
}
console.log('\n===== SUMME'); for (const [k, s] of Object.entries(all)) console.log(`${k.padEnd(8)} ${Math.round((1 - s.keins / s.orte) * 100)} %  ${JSON.stringify(s)}`);
for (const u of ['https://api.openstreetcam.org/2.0/photo/?lat=48.2085&lng=16.3721&radius=60&itemsPerPage=2']) { try { const r = await fetch(u); console.log('KartaView', r.status, (await r.text()).slice(0, 700)); } catch (e) { console.log('KartaView', e.message); } }
