// Collects the licence texts of everything that ends up in the app into docs/licences.txt.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages, out = [];
for (const [p, m] of Object.entries(lock)) {
  if (!p || m.dev || m.optional || !existsSync(p)) continue; const d = JSON.parse(readFileSync(`${p}/package.json`, 'utf8')), f = readdirSync(p).find((x) => /^(licen[cs]e|copying)/i.test(x));
  let s = ''; try { s = f ? readFileSync(`${p}/${f}`, 'utf8').trim() : ''; } catch { /* folder */ } out.push(`${d.name} ${d.version}\n${typeof d.license === 'string' ? d.license : JSON.stringify(d.license ?? 'see project')}\n${s ? `\n${s}\n` : ''}`);
}
writeFileSync('docs/licences.txt', out.sort().join(`\n${'-'.repeat(40)}\n\n`)); console.log(out.length, 'packages');
