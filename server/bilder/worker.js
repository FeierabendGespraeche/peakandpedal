/**
 * Stands between the app and Mapillary (Meta), so Meta never learns who asks.
 * Meta gets a new request that starts here: the coordinates of the place and our access token. No header of the phone is passed on,
 * neither its address nor its model or language. Nothing is stored and nothing is logged.
 *   /near?box=west,south,east,north   pictures taken there
 *   /pic/<number>?s=1024              the picture itself
 * Also fetches official weather warnings: Norway (MET Norway asks apps to use a server of their own) and most of Europe (MeteoAlarm).
 * The answer covers the whole country and is the same for everybody, so no place ever arrives here.
 *   /warn/no?lang=no|en   /warn/<country>?lang=…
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
export default {
  async fetch(request, env) {
    if (request.method !== 'GET') return no(405); const u = new URL(request.url), token = (env.MAPILLARY_TOKEN ?? '').trim();
    // counts requests per address for one minute, in memory only
    if (env.LIMIT && !(await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? '-' })).success) return no(429);
    try {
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
