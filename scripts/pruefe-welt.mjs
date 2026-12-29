const H = { 'User-Agent': 'PeakAndPedal/1.0 (+https://github.com/FeierabendGespraeche/peakandpedal)' };
const d = await (await fetch('https://openapi.hub.geosphere.at/warnapi/v1/openapi.json', { headers: H })).json();
const cut = (k, v) => k === 'geometry' || k === 'coordinates' ? 0 : v;
console.log('W pfade', Object.keys(d.paths).join(' '));
for (const [p, o] of Object.entries(d.paths)) { const s = JSON.stringify(o, cut); for (let i = 0; i < Math.min(s.length, 9000); i += 3000) console.log('W', p, i, s.slice(i, i + 3000)); }
const c = JSON.stringify(d.components, cut); for (let i = 0; i < Math.min(c.length, 21000); i += 3000) console.log('W comp', i, c.slice(i, i + 3000));
const g = await fetch('https://warnungen.zamg.at/wsapp/api/getGewitterAuto', { headers: H }); console.log('W gewitter', g.status, (await g.text()).slice(0, 800));
