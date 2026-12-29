/**
 * Stands between the app and Mapillary (Meta), so Meta never learns who asks.
 * Meta gets a new request that starts here: the coordinates of the place and our access token. No header of the phone is passed on,
 * neither its address nor its model or language. Nothing is stored and nothing is logged.
 *   /near?box=west,south,east,north   pictures taken there
 *   /pic/<number>?s=1024              the picture itself
 * Also fetches Norway's official weather warnings (MET Norway asks apps to use a server of their own). The answer covers the whole
 * country and is the same for everybody, so no place ever arrives here.
 *   /warn/no?lang=no|en
 */
const FIELDS = 'id,geometry,computed_geometry,compass_angle,computed_compass_angle,is_pano,quality_score,captured_at,creator';
const OPEN = { 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const no = (status) => new Response(null, { status, headers: { ...OPEN, 'Cache-Control': 'no-store' } });
/** Everything Meta sees comes from this line. */
const ask = (url) => fetch(url, { headers: { 'User-Agent': 'PeakAndPedal-Server/1.0', Accept: '*/*' }, redirect: 'follow', signal: AbortSignal.timeout(8000) });
const graph = async (path, token) => { const r = await ask(`https://graph.mapillary.com/${path}&access_token=${encodeURIComponent(token)}`); return r.ok ? r.json() : null; };

const METNO = 'https://api.met.no/weatherapi/metalerts/2.0/current.json?geographicDomain=land&lang=', KEEP = ['id', 'title', 'type', 'status', 'geographicDomain', 'riskMatrixColor', 'area', 'description', 'consequences', 'instruction', 'eventEndingTime'];
async function norway(lang) {
  // Cloudflare keeps the answer for ten minutes, so MET Norway gets one question for all phones
  const r = await fetch(METNO + lang, { headers: { 'User-Agent': 'PeakAndPedal/1.0 (+https://github.com/FeierabendGespraeche/peakandpedal)', Accept: 'application/json' }, cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 600, '400-599': 0 } }, signal: AbortSignal.timeout(10000) }); if (!r.ok) return no(502);
  const j = await r.json(); if (!Array.isArray(j?.features)) return no(502);
  return Response.json({ source: 'MET Norway, CC BY 4.0, excerpt', features: j.features.map((f) => ({ geometry: f.geometry, when: f.when, properties: Object.fromEntries(KEEP.map((k) => [k, f.properties?.[k]])) })) }, { headers: { ...OPEN, 'Cache-Control': 'public, max-age=300' } });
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
