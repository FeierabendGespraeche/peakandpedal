import { test } from '@playwright/test'; import { readFileSync } from 'node:fs'; import { settings } from './servers';
test.describe.configure({ timeout: 900_000, retries: 0 }); test.use({ actionTimeout: 40_000 });
test('neu', async ({ browser }) => {
  for (const [k, x, y, z, three] of [['01at', 13.7, 47.35, 13], ['02at-de', 12.98, 47.63, 13], ['03by-at', 10.98, 47.41, 13.5], ['04ch', 7.7, 45.98, 13], ['05ch-3d', 7.7, 45.98, 13, 1], ['06de', 10.62, 51.8, 13], ['07fr-it', 6.9, 45.87, 13], ['08es-fr', -0.03, 42.69, 13], ['09no', 8.3, 61.63, 12], ['10no-se', 12.15, 62.6, 12], ['11cz-pl', 15.74, 50.735, 13], ['12us', -105.62, 40.3, 13], ['13ca', -116.2, 51.41, 12.5], ['14at-nah', 13.7, 47.35, 16.6], ['15it', 11.8, 46.51, 13]] as const) try {
    const c = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1, locale: 'de-AT' }), p = await c.newPage(); await settings(c, { lang: 'auto', center: [x, y, z] } as any);
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) console.log('FEHLER', k, m.text().slice(0, 200)); });
    await p.goto('/'); await p.evaluate((v) => { const s = JSON.parse(localStorage.getItem('pp.settings')!); localStorage.setItem('pp.settings', JSON.stringify({ ...s, map: 'official', center: v })); }, [x, y, z] as any); await p.reload(); await p.waitForLoadState('networkidle', { timeout: 40_000 }).catch(() => undefined); await p.waitForTimeout(3000);
    if (three) { await p.getByRole('button', { name: '3D' }).first().click(); await p.waitForLoadState('networkidle', { timeout: 40_000 }).catch(() => undefined); await p.waitForTimeout(5000); }
    await p.screenshot({ path: 'x.jpg', type: 'jpeg', quality: 70 }); console.log(`BILD ${k} ${readFileSync('x.jpg').toString('base64')}`); await c.close();
  } catch (e) { console.log('FEHLER', k, String(e).slice(0, 200)); } });
