// Vergleicht je Land, was OpenStreetMap an Unterkünften und Wasser kennt, mit dem, was die App davon zeigt.
// Aufruf: node scripts/pruefe-orte.mjs AT CH …   (läuft auf GitHub: Actions, "Orte prüfen")
import { runnerImport } from 'vite';
const { module: P } = await runnerImport('./src/data/places.ts'), wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const URLS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
async function ask(q) { for (let i = 0; i < 8; i++) { try { const r = await fetch(URLS[i % 2], { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'User-Agent': 'PeakAndPedal-Pruefung/1.0 (+https://github.com/FeierabendGespraeche/peakandpedal)' } }); if (r.ok) { const j = await r.json(); if (!j.remark) return j.elements; console.log('  Hinweis', j.remark.slice(0, 120)); } else console.log('  wartet', r.status); } catch (e) { console.log('  wartet', e.message); } await wait(15 * (i + 1)); } return null; }
const NAME = 'biwak|bivacc|bivou|bivak|vivac|winterraum|notunterkunft|schutzh(ü|ue)tte|non gard|refugio libre|no guardad|autiotupa|päivätupa|laavu|raststuga|rastskydd|vindskydd|gapahuk|nødbu|útulň|útulna|zavetišče|sklonište|skloniste|\\bwiata|\\bschron\\b|abrigo|menedékh|esőház';
const combo = (t) => ['tourism', 'amenity', 'shelter_type', 'man_made', 'natural', 'emergency', 'leisure', 'historic', 'building', 'shelter', 'fountain', 'drinking_water', 'access', 'ruins', 'disused'].filter((k) => t[k]).map((k) => `${k}=${t[k]}`).join(' ') || '(nur Name)';
const top = (list, f, n = 14) => { const m = new Map(); for (const e of list) { const k = f(e), v = m.get(k) ?? { n: 0, ex: [] }; v.n++; if (v.ex.length < 3 && e.tags.name) v.ex.push(e.tags.name); m.set(k, v); } return [...m].sort((a, b) => b[1].n - a[1].n).slice(0, n); };
const show = (title, l) => { console.log(`  ${title}`); for (const [k, v] of l) console.log(`    ${String(v.n).padStart(5)}  ${k}${v.ex.length ? `   z. B. ${v.ex.join(' / ')}` : ''}`); };
for (const land of process.argv.slice(2)) {
  const a = `[out:json][timeout:240][maxsize:900000000];area["ISO3166-1"="${land}"][admin_level=2]->.a;`;
  const el = await ask(`${a}(nwr["tourism"~"^(alpine_hut|wilderness_hut)$"](area.a);nwr["amenity"="shelter"]["shelter_type"!~"^(public_transport|picnic_shelter|gazebo|sun_shelter|pavilion|pergola|field_shelter|parking)$"](area.a);nwr["shelter_type"~"hut|lean|weather|rock|biv|winter"](area.a);nwr["winter_room"](area.a);nwr["name"~"${NAME}",i]["building"](area.a);nwr["name"~"${NAME}",i]["tourism"](area.a);nwr["name"~"${NAME}",i]["amenity"](area.a);nwr["name"~"${NAME}",i]["emergency"](area.a);nwr["name"~"${NAME}",i]["shelter"](area.a););out tags;`);
  console.log(`\n===== ${land} UNTERKUNFT ${el ? el.length : 'keine Antwort'}`);
  if (el) { const k = (e) => P.kindOf(e.tags), huts = el.filter((e) => e.tags.tourism === 'alpine_hut'), re = new RegExp(NAME, 'i');
    console.log(`  App zeigt: Hütten ${el.filter((e) => k(e) === 'hut').length}, Notunterkünfte ${el.filter((e) => k(e) === 'shelter').length}; Winterraum eingetragen ${el.filter((e) => e.tags.winter_room && e.tags.winter_room !== 'no').length}`);
    show('fehlt in der App', top(el.filter((e) => !['hut', 'shelter'].includes(k(e))), (e) => combo(e.tags)));
    show('als Hütte gezeigt, Name klingt nach Notunterkunft', top(huts.filter((e) => k(e) === 'hut' && re.test(e.tags.name ?? '')), (e) => combo(e.tags), 5));
    const m = new Map(); for (const e of huts) for (const [q, v] of Object.entries(e.tags)) if (/serv|guard|staff|winter|bivou|biwak|refuge|locked|self|hut|unman|supervis/i.test(q)) m.set(`${q}=${v}`.slice(0, 50), (m.get(`${q}=${v}`.slice(0, 50)) ?? 0) + 1); console.log('  Merkmale an Hütten:', [...m].sort((x, y) => y[1] - x[1]).slice(0, 25).map(([x, n]) => `${x} ${n}`).join('; '));
    const im = (l) => `${l.filter((e) => e.tags.image || e.tags.wikimedia_commons || e.tags.wikidata || e.tags.wikipedia).length}/${l.length}`; console.log(`  mit Bildverweis: Hütten ${im(huts)}, Notunterkünfte ${im(el.filter((e) => k(e) === 'shelter'))}`); }
  await wait(8);
  const w = await ask(`${a}(nwr["amenity"~"^(drinking_water|water_point|watering_place)$"](area.a);nwr["amenity"="fountain"]["drinking_water"](area.a);nwr["amenity"="fountain"]["fountain"~"drink|bottle|nasone|toret|wolf"](area.a);nwr["natural"="spring"](area.a);nwr["man_made"~"^(water_tap|spring_box|drinking_fountain)$"](area.a);nwr["man_made"="water_well"]["pump"](area.a);nwr["drinking_water"="yes"](area.a););out tags;`);
  console.log(`----- ${land} WASSER ${w ? w.length : 'keine Antwort'}`);
  if (w) { console.log(`  App zeigt: ${w.filter((e) => P.kindOf(e.tags) === 'water').length}`); show('fehlt in der App', top(w.filter((e) => !['water', 'hut', 'shelter'].includes(P.kindOf(e.tags))), (e) => combo(e.tags), 22)); const u = w.filter((e) => P.kindOf(e.tags) === 'water'); console.log(`  mit Bildverweis: ${u.filter((e) => e.tags.image || e.tags.wikimedia_commons || e.tags.wikidata || e.tags.wikipedia).length}/${u.length}`); }
  await wait(8);
}
