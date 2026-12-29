const H = { 'User-Agent': 'PeakAndPedal/1.0 (+https://github.com/FeierabendGespraeche/peakandpedal)' }, now = Date.now();
const g = (await (await fetch('https://gitlab.com/meteoalarm-pm-group/documents/-/raw/master/MeteoAlarm_Geocodes_2026_11_13.json', { headers: H })).json()).features, flat = (c) => typeof c[0] === 'number' ? [c] : c.flatMap(flat);
const S = { FR: 'france', CZ: 'czechia', LU: 'luxembourg', BE: 'belgium', ES: 'spain', HU: 'hungary', SK: 'slovakia', PL: 'poland', NL: 'netherlands', RS: 'serbia', HR: 'croatia', SI: 'slovenia', AD: 'andorra', ME: 'montenegro', BA: 'bosnia-herzegovina', PT: 'portugal', SE: 'sweden', FI: 'finland', DK: 'denmark', GB: 'united-kingdom', IE: 'ireland' };
for (const [c, s] of Object.entries(S)) {
  const r = await fetch('https://feeds.meteoalarm.org/api/v1/warnings/feeds-' + s, { headers: H }), b = await r.text(); let w = []; try { w = JSON.parse(b).warnings.map((x) => x.alert); } catch { }
  const old = new Set(w.flatMap((a) => String(a.references ?? '').split(/\s+/).map((q) => q.split(',')[1])).filter(Boolean)), types = new Set(), keys = new Set(), langs = new Set(); let v = 0;
  for (const a of w) for (const i of a.info ?? []) { langs.add(i.language); for (const x of i.area ?? []) { keys.add(Object.keys(x).join('+')); for (const q of x.geocode ?? []) types.add(q.valueName + ':' + q.value); } }
  for (const a of w) if (!old.has(a.identifier) && a.info?.some((i) => Date.parse(i.expires) > now && Number.parseInt(i.parameter?.find((p) => p.valueName === 'awareness_level')?.value) > 1)) v++;
  const f = g.filter((x) => x.properties.country === (c === 'GB' ? 'UK' : c) || x.properties.code.startsWith(c === 'IE' ? 'EI' : c)); 
  console.log('W', c, r.status, b.length, 'Meldungen', w.length, 'gueltig', v, 'ersetzt', w.filter((a) => old.has(a.identifier)).length, [...langs].join(), '|', [...keys].join(' '), '| Codes', types.size, [...types].slice(0, 8).join(' '), '| Dienst', w[0]?.info?.[0]?.senderName);
  if (!['CZ', 'SK', 'HU'].includes(c)) { const l = f.map((x) => { const p = flat(x.geometry.coordinates), a = [0, 1].map((i) => (Math.min(...p.map((q) => q[i])) + Math.max(...p.map((q) => q[i]))) / 2); return `${x.properties.code}:${x.properties.name}@${a.map((z) => z.toFixed(1))}`; }).join(';'); for (let i = 0; i < Math.min(l.length, 9000); i += 3000) console.log('W-L', c, f.length, l.slice(i, i + 3000)); }
}
