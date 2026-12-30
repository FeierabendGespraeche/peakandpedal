/**
 * Stands between the app and Mapillary (Meta), so Meta never learns who asks.
 * Meta gets a new request that starts here: the coordinates of the place and our access token. No header of the phone is passed on,
 * neither its address nor its model or language. Nothing is stored and nothing is logged.
 *   /near?box=west,south,east,north   pictures taken there
 *   /pic/<number>?s=1024              the picture itself
 * Also fetches official weather warnings: Norway (MET Norway asks apps to use a server of their own) and most of Europe (MeteoAlarm).
 * The answer covers the whole country and is the same for everybody, so no place ever arrives here.
 *   /warn/no?lang=no|en   /warn/<country>?lang=…
 * And it holds the keys of services that want one. They learn neither the phone nor its address:
 *   /karte/<fi|dk>/z/x/y   /luft/<fi|dk>/z/x/y   official map and aerial image of Finland and Denmark, tile by tile
 *   /lawine/fr/<massif>   avalanche bulletin of one French massif, the parts the app shows
 *   /berg/es/<area>/<yyyymmdd>   mountain forecast of the Spanish weather service for one area and day
 */
const FIELDS = 'id,geometry,computed_geometry,compass_angle,computed_compass_angle,is_pano,quality_score,captured_at,creator';
const OPEN = { 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const no = (status) => new Response(null, { status, headers: { ...OPEN, 'Cache-Control': 'no-store' } });
/** Everything Meta sees comes from this line. */
const ask = (url) => fetch(url, { headers: { 'User-Agent': 'PeakAndPedal-Server/1.0', Accept: '*/*' }, redirect: 'follow', signal: AbortSignal.timeout(8000) });
const graph = async (path, token) => { const r = await ask(`https://graph.mapillary.com/${path}&access_token=${encodeURIComponent(token)}`); return r.ok ? r.json() : null; };

const APP = { 'User-Agent': 'PeakAndPedal/1.0 (+https://github.com/FeierabendGespraeche/peakandpedal)', Accept: 'application/json' };
const METNO = 'https://api.met.no/weatherapi/metalerts/2.0/current.json?geographicDomain=land&lang=', KEEP = ['id', 'title', 'type', 'status', 'geographicDomain', 'riskMatrixColor', 'area', 'description', 'consequences', 'instruction', 'eventEndingTime'];
async function norway(lang) {
  // Cloudflare keeps the answer for ten minutes, so MET Norway gets one question for all phones
  const r = await fetch(METNO + lang, { headers: APP, cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 600, '400-599': 0 } }, signal: AbortSignal.timeout(10000) }); if (!r.ok) return no(502);
  const j = await r.json(); if (!Array.isArray(j?.features)) return no(502);
  return Response.json({ source: 'MET Norway, CC BY 4.0, excerpt', features: j.features.map((f) => ({ geometry: f.geometry, when: f.when, properties: Object.fromEntries(KEEP.map((k) => [k, f.properties?.[k]])) })) }, { headers: { ...OPEN, 'Cache-Control': 'public, max-age=300' } });
}
// MeteoAlarm asks that nobody sees a warning more than ten minutes late: two minutes at Cloudflare, one here, one in the phone's own store
// The Netherlands are missing: their list has 40 MB.
const EUROPE = { ad: 'andorra', ba: 'bosnia-herzegovina', be: 'belgium', ch: 'switzerland', cz: 'czechia', dk: 'denmark', es: 'spain', fi: 'finland', fr: 'france', gb: 'united-kingdom', hr: 'croatia', hu: 'hungary', ie: 'ireland', it: 'italy', lu: 'luxembourg', me: 'montenegro', pl: 'poland', pt: 'portugal', rs: 'serbia', se: 'sweden', si: 'slovenia', sk: 'slovakia' }, held = new Map();
/** Reads only what can matter: most of a list is green or over, and reading all of it would cost too much computing time. */
export function read(text, now) {
  const parts = text.split('{"alert":').slice(1), all = [];
  try {
    for (const p of parts) {
      const a = { references: p.match(/"references":"((?:[^"\\]|\\.)*)"/)?.[1] };
      if (!/"1;\s*green/i.test(p) && [...p.matchAll(/"expires":"([^"]+)"/g)].some((m) => !(Date.parse(m[1]) <= now))) all.push(JSON.parse('{"alert":' + p.trimEnd().replace(/(,|\]\})$/, '')).alert); else if (a.references) all.push(a);
    } return all;
  } catch { return JSON.parse(text).warnings.map((w) => w.alert); }
}
/** Valid warnings from yellow on. The feed still lists messages that a later one has replaced. */
export function valid(alerts, now) {
  const old = new Set(alerts.flatMap((a) => String(a?.references ?? '').split(/\s+/).map((r) => r.split(',')[1])).filter(Boolean));
  return alerts.filter((a) => a?.status === 'Actual' && a.msgType !== 'Cancel' && !old.has(a.identifier)).map((a) => ({ id: a.identifier, sent: a.sent, info: (a.info ?? []).map((i) => ({
    lang: String(i.language ?? '').slice(0, 2).toLowerCase(), level: Number.parseInt(i.parameter?.find((p) => p.valueName === 'awareness_level')?.value, 10), name: i.event || i.headline, text: [i.description, i.instruction], start: i.onset ?? i.effective, end: i.expires, by: String(i.senderName ?? '').replace(/^ČHMÚ,.*/, 'Český hydrometeorologický ústav'), // the Czech lists name the person on duty
   
    areas: (i.area ?? []).map((r) => ({ name: r.areaDesc, codes: (r.geocode ?? []).map((g) => g.value), shapes: [r.polygon ?? []].flat() })) })).filter((i) => i.level >= 2 && !(Date.parse(i.end) <= now)) })).filter((a) => a.info.length);
}
async function europe(land, lang) {
  let h = held.get(land); if (!h || Date.now() - h.t > 60e3) {
    const r = await fetch(`https://feeds.meteoalarm.org/api/v1/warnings/feeds-${EUROPE[land]}`, { headers: APP, cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 120, '400-599': 0 } }, signal: AbortSignal.timeout(12000) }); if (!r.ok) return no(502);
    const text = await r.text(); if (!text.startsWith('{"warnings":[')) return no(502); h = { t: Date.now(), all: valid(read(text, Date.now()), Date.now()) }; held.set(land, h);
  }
  const say = (a) => { const l = [lang, 'en', a.info[0].lang].find((x) => a.info.some((i) => i.lang === x)); return a.info.filter((i) => i.lang === l).map((i, n) => ({ id: `${a.id}.${n}`, sent: a.sent, ...i })); };
  return Response.json({ source: 'EUMETNET – MeteoAlarm, terms equivalent to CC BY 4.0, https://meteoalarm.org', warnings: h.all.flatMap(say) }, { headers: { ...OPEN, 'Cache-Control': 'public, max-age=60' } });
}
export function boxOf(text) {
  if (!/^-?\d{1,3}(\.\d{1,7})?(,-?\d{1,3}(\.\d{1,7})?){3}$/.test(text ?? '')) return null; const [w, s, e, n] = text.split(',').map(Number);
  // only the surroundings of one place, never whole areas
  return w < e && s < n && e - w <= .008 && n - s <= .004 && w >= -180 && e <= 180 && s >= -85 && n <= 85 ? [w, s, e, n].map((v) => v.toFixed(6)).join(',') : null;
}
const R = 20037508.342789244, box3857 = (z, x, y) => { const s = 2 * R / 2 ** z, w = -R + x * s, n = R - y * s; return [w, n - s, w + s, n].map((v) => v.toFixed(2)).join(','); };
/** Finland and Denmark with some room around them, so nobody uses the keys for anything else. */
const LANDS = { fi: { box: [18.5, 59, 32.5, 70.6], key: 'MML_KEY' }, dk: { box: [7, 54.2, 16, 58.2], key: 'DATAFORDELER_KEY' } };
const TILES = {
  'karte/fi': (z, x, y, k) => `https://avoin-karttakuva.maanmittauslaitos.fi/avoin/wmts/1.0.0/maastokartta/default/WGS84_Pseudo-Mercator/${z}/${y}/${x}.png?api-key=${k}`,
  'luft/fi': (z, x, y, k) => `https://avoin-karttakuva.maanmittauslaitos.fi/avoin/wmts/1.0.0/ortokuva/default/WGS84_Pseudo-Mercator/${z}/${y}/${x}.jpg?api-key=${k}`,
  'karte/dk': (z, x, y, k) => `https://wms.datafordeler.dk/DKtopokort/dtk_25/1.0.0/WMS?apikey=${k}&SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=dtk25&STYLES=&CRS=EPSG:3857&BBOX=${box3857(z, x, y)}&WIDTH=256&HEIGHT=256&FORMAT=image/png`,
  'luft/dk': (z, x, y, k) => `https://wmts.datafordeler.dk/GeoDanmarkOrto/orto_foraar_webm/1.0.0/WMTS?apikey=${k}&SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=orto_foraar_webm&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=DFD_GoogleMapsCompatible&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`
};
const plain = (s) => String(s ?? '').replace(/\s/g, '');
async function tile([, kind, land, a, b, c], env) {
  const l = LANDS[land], k = plain(env[l.key]), z = +a, x = +b, y = +c, n = 2 ** z; if (!k) return no(503); if (z < 5 || z > 19 || x >= n || y >= n) return no(400);
  const lng = (v) => v / n * 360 - 180, lat = (v) => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / n))) * 180 / Math.PI; if (lng(x + 1) < l.box[0] || lng(x) > l.box[2] || lat(y) < l.box[1] || lat(y + 1) > l.box[3]) return no(404);
  const r = await fetch(TILES[`${kind}/${land}`](z, x, y, encodeURIComponent(k)), { headers: { 'User-Agent': APP['User-Agent'] }, cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 2592000, '400-599': 0 } }, signal: AbortSignal.timeout(15000) }), type = r.headers.get('Content-Type') ?? '';
  if (!r.ok || !/^image\/(png|jpeg)/.test(type)) { await r.body?.cancel(); return no(r.status === 404 ? 404 : 502); } return new Response(r.body, { headers: { ...OPEN, 'Content-Type': type, 'Cache-Control': 'public, max-age=2592000' } });
}
const un = (s) => String(s ?? '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
/** The parts of a French bulletin that the app shows, in the words of Météo-France. */
export function bulletin(xml) {
  const tag = (n) => xml.match(new RegExp(`<${n}(?:\\s[^>]*)?>`))?.[0] ?? '', at = (t, n) => un(t.match(new RegExp(`\\s${n}="([^"]*)"`))?.[1]), text = (n) => un(xml.match(new RegExp(`<${n}>([\\s\\S]*?)</${n}>`))?.[1]);
  const head = tag('BULLETINS_NEIGE_AVALANCHE'), k = tag('RISQUE'), p = tag('PENTE'), max = +at(k, 'RISQUEMAXI'); if (!head || !k) return null;
  return { massif: at(head, 'MASSIF'), from: at(head, 'DATEBULLETIN'), to: at(head, 'DATEECHEANCE') || at(head, 'DATEVALIDITE'), max, low: +at(k, 'RISQUE1') || null, lowAt: at(k, 'LOC1'), high: +at(k, 'RISQUE2') || null, highAt: at(k, 'LOC2'), height: at(k, 'ALTITUDE'), say: at(k, 'COMMENTAIRE'), changes: [at(k, 'EVOLURISQUE1'), at(k, 'EVOLURISQUE2')].filter(Boolean),
    aspects: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].filter((a) => at(p, a) === 'true'), slope: at(p, 'COMMENTAIRE'), skiers: text('ACCIDENTEL'), natural: text('NATUREL'), notice: text('AVIS'), next: [text('RisqueJ2'), text('CommentaireRisqueJ2')].filter(Boolean) };
}
async function france(code, env) {
  const k = plain(env.METEOFRANCE_KEY); if (!k) return no(503); const r = await fetch(`https://public-api.meteofrance.fr/public/DPBRA/v1/massif/BRA?id-massif=${code}&format=xml`, { headers: { apikey: k, Accept: '*/*', 'User-Agent': APP['User-Agent'] }, cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 600, '400-599': 0 } }, signal: AbortSignal.timeout(12000) }); if (!r.ok) return no(r.status === 404 ? 404 : 502);
  const b = bulletin(await r.text()); return b ? Response.json({ source: 'Météo-France, Licence Ouverte 2.0', ...b }, { headers: { ...OPEN, 'Cache-Control': 'public, max-age=300' } }) : no(502);
}
/** Mountain areas of the Spanish weather service. */
const SPAIN = ['peu1', 'nav1', 'arn1', 'cat1', 'rio1', 'arn2', 'mad2', 'gre1', 'nev1'];
/** One day of the Spanish mountain forecast. The text stays as AEMET wrote it. Null without a date of its own. */
export function mountain(xml) {
  const one = (s, n) => un(s.match(new RegExp(`<${n}>([\\s\\S]*?)</${n}>`))?.[1]), num = (s, n) => { const v = one(s, n); return /^-?\d+$/.test(v) ? +v : null; }, part = (n) => xml.match(new RegExp(`<seccion nombre="${n}">([\\s\\S]*?)</seccion>`))?.[1] ?? '', rows = (s) => [...s.matchAll(/<apartado nombre="([^"]*)">([\s\S]*?)<\/apartado>/g)].map((m) => [m[1], one(m[2], 'cabecera'), one(m[2], 'texto')]);
  const from = one(xml, 'validez_ini'), to = one(xml, 'validez_fin'), say = rows(part('prediccion')).filter((r) => r[2]).map((r) => r.slice(1)); if (!from || !to || !say.length) return null;
  return { made: one(xml, 'elaborado'), from, to, say, free: Object.fromEntries(rows(part('atmosferalibre')).filter((r) => r[2]).map((r) => [r[0], r[2]])), places: [...part('sensacion_termica').matchAll(/<lugar nombre="([^"]*)" altitud="([^"]*)">([\s\S]*?)<\/lugar>/g)].map((m) => ({ name: un(m[1]), ele: un(m[2]), min: num(m[3], 'minima'), max: num(m[3], 'maxima'), feelMin: num(m[3], 'stminima'), feelMax: num(m[3], 'stmaxima') })) };
}
/** The files carry their date in the name and inside, so an old day can never pass as today. */
async function spain(area, day) {
  if (!(Math.abs(Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6)) - Date.now()) < 6 * 864e5)) return no(404);
  const r = await fetch(`https://www.aemet.es/xml/montana/${day}_predmmon_${area}.xml`, { headers: { ...APP, Accept: 'application/xml' }, cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 1800, 404: 600, '500-599': 0 } }, signal: AbortSignal.timeout(10000) }); if (!r.ok) { await r.body?.cancel(); return no(r.status === 404 ? 404 : 502); }
  // the file is ISO 8859-1: every byte is one character
  let xml = ''; for (const b of new Uint8Array(await r.arrayBuffer())) xml += String.fromCharCode(b); const m = mountain(xml); return m ? Response.json({ source: '© AEMET', ...m }, { headers: { ...OPEN, 'Cache-Control': 'public, max-age=900' } }) : no(502);
}
export default {
  async fetch(request, env) {
    if (request.method !== 'GET') return no(405); const u = new URL(request.url), token = (env.MAPILLARY_TOKEN ?? '').trim();
    // counts requests per address for one minute, in memory only. A map needs many small tiles.
    const t = u.pathname.match(/^\/(karte|luft)\/(fi|dk)\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})$/), limit = t ? env.TILES : env.LIMIT; if (limit && !(await limit.limit({ key: request.headers.get('CF-Connecting-IP') ?? '-' })).success) return no(429);
    try {
      if (t) return await tile(t, env); const m = u.pathname.match(/^\/lawine\/fr\/(\d{1,2})$/)?.[1]; if (m) return await france(+m, env);
      const b = u.pathname.match(/^\/berg\/es\/([a-z]{3}\d)\/(\d{8})$/); if (b) return SPAIN.includes(b[1]) ? await spain(b[1], b[2]) : no(404);
      if (u.pathname === '/warn/no') return await norway(u.searchParams.get('lang') === 'no' ? 'no' : 'en');
      const land = u.pathname.match(/^\/warn\/([a-z]{2})$/)?.[1]; if (land && Object.hasOwn(EUROPE, land)) return await europe(land, /^[a-z]{2}$/.test(u.searchParams.get('lang') ?? '') ? u.searchParams.get('lang') : 'en');
      if (!token) return no(503);
      if (u.pathname === '/near') {
        const box = boxOf(u.searchParams.get('box')); if (!box) return no(400); const near = (n) => graph(`images?bbox=${box}&limit=${n}&fields=${FIELDS}`, token).catch(() => null), j = await near(300) ?? await near(60); if (!j) return no(502); // dense places sometimes fail at first
        const data = (j.data ?? []).map((m) => ({ id: String(m.id), at: (m.computed_geometry ?? m.geometry)?.coordinates, dir: m.computed_compass_angle ?? m.compass_angle, pano: !!m.is_pano, q: m.quality_score, t: m.captured_at, by: m.creator?.username }));
        return Response.json({ data }, { headers: { ...OPEN, 'Cache-Control': 'private, max-age=86400' } });
      }
      const id = u.pathname.match(/^\/pic\/(\d{5,20})$/)?.[1]; if (!id) return no(404); const f = `thumb_${u.searchParams.get('s') === '2048' ? 2048 : 1024}_url`, url = (await graph(`${id}?fields=${f}`, token))?.[f];
      if (typeof url !== 'string' || !/^https:\/\/[\w.-]+\.(fbcdn\.net|mapillary\.com)\//.test(url)) return no(404);
      const p = await ask(url), type = p.headers.get('Content-Type') ?? ''; if (!p.ok || !/^image\/(jpeg|webp|png)/.test(type)) { await p.body?.cancel(); return no(502); }
      return new Response(p.body, { headers: { ...OPEN, 'Content-Type': type, 'Cache-Control': 'private, max-age=2592000' } });
    } catch { return no(502); }
  }
};
