// Grenzen der Lawinen-Warnregionen für die App, vereinfacht auf rund 250 m. Quelle: EAWS micro-regions, CC0 1.0.
// Aufruf: node scripts/lawinenregionen.mjs > src/data/lawinenregionen.json
const WANT = /^(AT-02|AT-07|AT-08|IT-32)-/, j = await (await fetch('https://regions.avalanches.org/micro-regions.geojson')).json(), out = {};
const dp = (p, e) => { if (p.length < 3) return p; const [a, b] = [p[0], p.at(-1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let k = 0, m = 0; for (let i = 1; i < p.length - 1; i++) { const q = L > 1e-8 ? Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); if (q > m) { k = i; m = q; } } return m > e ? [...dp(p.slice(0, k + 1), e).slice(0, -1), ...dp(p.slice(k), e)] : [a, b]; };
const ring = (r) => { const h = r.length >> 1, s = [...dp(r.slice(0, h + 1), .0025).slice(0, -1), ...dp(r.slice(h), .0025)].map(([x, y]) => [Math.round(x * 1e3), Math.round(y * 1e3)]), o = [...s[0]]; for (let i = 1; i < s.length; i++) o.push(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); return o; };
for (const f of j.features) { const { id, end_date } = f.properties; if (!WANT.test(id) || end_date) continue; out[id] = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((p) => ring(p[0])).filter((r) => r.length > 7); }
console.log(JSON.stringify(out));
