import { createHash } from 'node:crypto';
export const K = Object.fromEntries(['METEOFRANCE_KEY', 'MML_KEY', 'DATAFORDELER_KEY', 'AEMET_KEY', 'SPATIALHUB_KEY', 'LINZ_KEY'].map((k) => [k, (process.env[k] ?? '').replace(/\s/g, '')]));
// Das Protokoll ist öffentlich: jeder Schlüssel wird überall geschwärzt, auch in Adressen
export const safe = (s) => { s = String(s); for (const v of Object.values(K)) if (v) for (const f of [v, encodeURIComponent(v), v.replace(/&/g, '&amp;'), JSON.stringify(v).slice(1, -1)]) s = s.split(f).join('[Schlüssel]'); return s.replace(/((?:api-?_?key|authkey|token)=)[^&"'<>\s]+/gi, '$1[Schlüssel]'); };
export const say = (...a) => console.log('W', ...a.map(safe));
const H = { 'User-Agent': 'PeakAndPedal/1.0 (+https://github.com/FeierabendGespraeche/peakandpedal)' };
export const get = async (n, u, h = {}, k = 500) => { const t = Date.now(); try { const r = await fetch(u, { headers: { ...H, ...h }, signal: AbortSignal.timeout(60000) }), d = Buffer.from(await r.arrayBuffer()), ty = r.headers.get('content-type') ?? ''; say(n, r.status, ty, d.length, 'B', Date.now() - t, 'ms', /image/.test(ty) || !k ? '' : safe(d.toString()).slice(0, k).replace(/\s+/g, ' ')); if (r.ok && /image/.test(ty)) console.log('KACHEL', n.replace(/\W+/g, '-'), d.toString('base64')); return { s: r.status, d, ty, b: d.toString() }; } catch (e) { say(n, e.message); return { s: 0, b: '' }; } };
export const xy = (lng, lat, z) => { const n = 2 ** z, r = lat * Math.PI / 180; return [z, Math.floor((lng + 180) / 360 * n), Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)]; };
const one = async (n, k = 300) => { try { const r = await fetch('https://www.aemet.es' + n, { headers: { 'User-Agent': 'PeakAndPedal/1.0 (+https://github.com/FeierabendGespraeche/peakandpedal)' } }), b = Buffer.from(await r.arrayBuffer()); say(n, r.status, r.headers.get('content-type'), b.length, 'cache', r.headers.get('cache-control'), 'lm', r.headers.get('last-modified'), r.ok && k ? b.toString(/8859/.test(b.toString('latin1').slice(0, 80)) ? 'latin1' : 'utf8').replace(/\s+/g, ' ').slice(0, k) : ''); return b.toString('utf8'); } catch (e) { say(n, e.message); return ''; } await 0; };
await one('/xml/montana/20261230_predmmon_nev1.xml', 6000);
for (const d of ['20261229', '20261231', '20270101', '20270102', '20270103']) await one(`/xml/montana/${d}_predmmon_nev1.xml`, d === '20270102' ? 2500 : 700);
for (const a of ['peu1', 'nav1', 'arn1', 'cat1', 'rio1', 'arn2', 'mad2', 'gre1']) await one(`/xml/montana/20261230_predmmon_${a}.xml`, a === 'arn1' || a === 'arn2' ? 5000 : 350);
const h = await one('/es/eltiempo/prediccion/montana?w=&p=arn1', 0); say('Links', [...new Set(h.match(/\/xml\/montana\/[^"]+/g))].join(' '), [...h.matchAll(/montana\?w=(\d*)&(?:amp;)?p=arn1"[^>]*>([^<]+)/g)].map((m) => m[1] + ':' + m[2].trim()).join(' | '));
const u = await one('/es/eltiempo/prediccion/montana/ayuda', 0); say('Hilfe', u.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').match(/.{0,300}(actualiza|hora|elabora).{0,500}/i)?.[0]);
const r = await one('/robots.txt', 1500);
process.exit(0);
