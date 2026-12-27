import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
/** Health Connect opens this page to explain why the app reads health data. */
const html = (md: string) => md.trim().split(/\n{2,}/).map((b) => /^#+ /.test(b) ? `<h${b.indexOf(' ')}>${b.replace(/^#+ /, '')}</h${b.indexOf(' ')}>` : b.startsWith('- ') ? `<ul>${b.split(/\n(?=- )/).map((l) => `<li>${l.slice(2)}</li>`).join('')}</ul>` : `<p>${b}</p>`).join('\n').replaceAll('&', '&amp;');
const privacy = () => ({ name: 'privacy-page', generateBundle(this: any) { const d = ['datenschutz', 'privacy'].map((f) => html(readFileSync(new URL(`./docs/${f}.md`, import.meta.url), 'utf8'))); this.emitFile({ type: 'asset', fileName: 'privacypolicy.html', source: `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Peak &amp; Pedal</title><style>body{font:17px/1.55 system-ui,sans-serif;max-width:640px;margin:0 auto;padding:32px 20px;background:#edebe9;color:#0e1110}h1{font-size:28px}h2{font-size:19px;margin-top:28px}hr{margin:48px 0;border:0;border-top:1px solid #cfc9bd}</style>${d[0]}<hr><div lang="en">${d[1]}</div></html>` }); } });
export default defineConfig({
  base: './', plugins: [preact(), privacy()], define: { __VERSION__: JSON.stringify(version) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1600, rollupOptions: { output: { manualChunks: (id) => id.includes('maplibre-gl') ? 'map' : undefined } } },
  test: { environment: 'jsdom', setupFiles: ['test/setup.ts'], include: ['test/**/*.test.ts'] }
});
