// Vergleicht je Land, was OpenStreetMap an Unterkünften und Wasser kennt, mit dem, was die App davon zeigt.
// Aufruf: node scripts/pruefe-orte.mjs AT CH …   (läuft auf GitHub: Actions, "Orte prüfen"). Mit BILDER=1 dazu eine Stichprobe der Bilder.
import { runnerImport } from 'vite';
const UA = 'PeakAndPedal-Pruefung/1.0 (+https://github.com/FeierabendGespraeche/peakandpedal)', plainFetch = globalThis.fetch; globalThis.fetch = (u, o = {}) => plainFetch(u, { ...o, headers: { 'User-Agent': UA, ...(o.headers ?? {}) } });
const { module: P } = await runnerImport('./src/data/places.ts'), { module: B } = await runnerImport('./src/data/photo.ts'), wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const URLS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
async function ask(q, tries = 8) { for (let i = 0; i < tries; i++) { try { const r = await fetch(URLS[i % 2], { method: 'POST', body: new URLSearchParams({ data: q }) }); if (r.ok) { const j = await r.json(); if (!j.remark) return j.elements; console.log('  Hinweis', j.remark.slice(0, 120)); } else console.log('  wartet', r.status); } catch (e) { console.log('  wartet', e.message); } await wait(15 * (i + 1)); } return null; }
/** Regeln bis Dezember 2026, zum Vergleich. */
const before = (t) => { if (t.access === 'private') return null; if (t.tourism === 'alpine_hut') return 'hut'; if (t.tourism === 'wilderness_hut') return 'shelter'; if (t.amenity === 'shelter') return ['public_transport', 'picnic_shelter', 'changing_rooms', 'field_shelter'].includes(t.shelter_type) ? null : 'shelter'; if (t.emergency) return null; if (t.amenity === 'drinking_water' || t.natural === 'spring' || (/^water_(tap|well)$/.test(t.man_made) && t.drinking_water === 'yes')) return t.drinking_water === 'no' && t.natural !== 'spring' ? null : 'water'; return null; };
const NAME = 'biwak|bivacc|bivou|bivak|vivac|winterraum|notunterkunft|non gard|refugio libre|no guardad|autiotupa|päivätupa|laavu|raststuga|rastskydd|vindskydd|gapahuk|nødbu|útulň|útulna';
const combo = (t) => ['tourism', 'amenity', 'shelter_type', 'man_made', 'natural', 'emergency', 'leisure', 'historic', 'building', 'shelter', 'fountain', 'drinking_water', 'access', 'ruins', 'disused'].filter((k) => t[k]).map((k) => `${k}=${t[k]}`).join(' ') || '(nur Name)';
const top = (list, n = 12) => { const m = new Map(); for (const e of list) { const k = combo(e.tags), v = m.get(k) ?? { n: 0, ex: [] }; v.n++; if (v.ex.length < 3 && e.tags.name) v.ex.push(e.tags.name); m.set(k, v); } return [...m].sort((a, b) => b[1].n - a[1].n).slice(0, n); };
const show = (title, l) => { console.log(`  ${title}`); for (const [k, v] of l) console.log(`    ${String(v.n).padStart(5)}  ${k}${v.ex.length ? `   z. B. ${v.ex.join(' / ')}` : ''}`); };
const sum = [];
for (const land of process.argv.slice(2)) {
  const a = `[out:json][timeout:280][maxsize:1000000000];area["ISO3166-1"="${land}"][admin_level=2]->.a;`, now = (e) => P.kindOf(e.tags), row = { land };
  const el = await ask(`${a}(${P.SHELTERS('(area.a)')}nwr["name"~"${NAME}",i]["tourism"](area.a);nwr["name"~"${NAME}",i]["shelter"](area.a););out center tags;`); console.log(`\n===== ${land} UNTERKUNFT ${el ? el.length : 'keine Antwort'}`);
  if (el) {
    const n = (f) => el.filter(f).length, place = (e) => ({ kind: now(e), tags: e.tags, name: e.tags.name ?? '' }); Object.assign(row, { 'Notunterkunft vorher': n((e) => before(e.tags) === 'shelter'), jetzt: n((e) => now(e) === 'shelter'), 'davon zum Übernachten': n((e) => now(e) === 'shelter' && P.forNight(place(e))), 'Hütten mit Winterraum': n((e) => now(e) === 'hut' && P.isRefuge(place(e))) });
    show('neu dazu', top(el.filter((e) => now(e) === 'shelter' && before(e.tags) !== 'shelter'))); show('nicht mehr als Notunterkunft', top(el.filter((e) => before(e.tags) === 'shelter' && now(e) !== 'shelter'), 8)); show('klingt danach, fehlt weiter', top(el.filter((e) => !now(e) && new RegExp(NAME, 'i').test(e.tags.name ?? '')), 10));
  } await wait(8);
  const w = await ask(`${a}(${P.WATER('(area.a)')});out center tags;`); console.log(`----- ${land} WASSER ${w ? w.length : 'keine Antwort'}`);
  if (w) { const n = (f) => w.filter(f).length; Object.assign(row, { 'Wasser vorher': n((e) => before(e.tags) === 'water'), 'Wasser jetzt': n((e) => now(e) === 'water'), 'davon Trinkwasser': n((e) => now(e) === 'water' && P.waterState({ tags: e.tags }) === 'yes') }); show('neu dazu', top(w.filter((e) => now(e) === 'water' && before(e.tags) !== 'water'))); show('fehlt weiter', top(w.filter((e) => !['water', 'hut', 'shelter'].includes(now(e))), 8)); }
  if (process.env.BILDER && el) {
    await wait(8); const pk = await ask(`${a}node["natural"="peak"]["name"]["ele"~"^[12345][0-9]{3}"](area.a);out 4000;`) ?? [], kinds = { Gipfel: pk, Hütten: el.filter((e) => now(e) === 'hut'), Notunterkünfte: el.filter((e) => now(e) === 'shelter' && P.forNight({ kind: 'shelter', tags: e.tags, name: e.tags.name ?? '' })), Wasser: (w ?? []).filter((e) => now(e) === 'water' && e.tags.name) };
    for (const [k, l] of Object.entries(kinds)) { const named = l.filter((e) => e.tags.name), pick = named.filter((_, i) => i % Math.max(1, Math.floor(named.length / 20)) === 0).slice(0, 20); let ok = 0, ms = 0; const ex = []; for (const e of pick) { const p = P.toPlace(e), t = Date.now(); if (!p) continue; try { const x = await (async (q) => await B.tagged(q) ?? await B.near(q))(p); ms += Date.now() - t; if (x) { ok++; if (ex.length < 6) ex.push(`${p.name} -> ${decodeURIComponent(x.page.split('File:')[1] ?? '')} [${x.lic}]`); } } catch (er) { console.log('  Bild', p.name, er.message); } await wait(.5); } console.log(`  BILDER ${k}: ${ok} von ${pick.length}, im Mittel ${Math.round(ms / Math.max(1, pick.length))} ms`); for (const x of ex) console.log(`      ${x}`); }
  }
  sum.push(row); await wait(8);
}
console.log('\n===== SUMME'); for (const r of sum) console.log(Object.entries(r).map(([k, v]) => `${k} ${v}`).join(' | '));
// How long does one map cell take?
if (process.env.BILDER) for (const [n, x, y] of [['Zürich', 34, 189], ['Dachstein', 54, 189], ['Rom', 49, 167]]) { const t = Date.now(), e = await ask(P.query({ x, y }), 3); console.log(`FELD ${n}: ${e?.length} Einträge, ${((Date.now() - t) / 1000).toFixed(1)} s`); await wait(5); }
