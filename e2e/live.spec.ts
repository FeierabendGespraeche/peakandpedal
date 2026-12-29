import { test } from '@playwright/test'; import { readFileSync } from 'node:fs'; import { settings } from './servers';
test.describe.configure({ timeout: 600_000, retries: 0 }); test.use({ actionTimeout: 40_000 });
test('neu', async ({ browser }) => {
  for (const [k, x, y, z, name] of [['01se', 12.2, 57.82, 11.5, 'Vättlefjäll'], ['02pne', 6.33, 44.8, 11, 'refuge'], ['03se-nord', 17.72, 67.05, 10.5, 'Boarek']] as const) try {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'de-AT' }), p = await c.newPage(); await settings(c, { lang: 'auto', center: [x, y, z] } as any);
    p.on('response', (r) => { if (/github\.io/.test(r.url())) console.log('QUELLE', r.status(), r.url()); }); p.on('requestfailed', (r) => { if (/github\.io/.test(r.url())) console.log('FEHLT', r.failure()?.errorText, r.url()); });
    await p.goto('/'); await p.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => undefined); await p.waitForTimeout(2000);
    await p.getByRole('button', { name: 'Markierte Wege hier' }).click(); await p.locator('.tr').first().waitFor(); await p.waitForTimeout(5000); console.log('QUELLE', k, await p.locator('.tr').count(), 'Wege'); const row = p.locator('.tr', { hasText: name }).first(); await row.scrollIntoViewIfNeeded(); await p.screenshot({ path: 'x.jpg', type: 'jpeg', quality: 60 }); console.log(`BILD ${k}-1 ${readFileSync('x.jpg').toString('base64')}`);
    await row.click(); await p.waitForTimeout(8000); await p.screenshot({ path: 'x.jpg', type: 'jpeg', quality: 60 }); console.log(`BILD ${k}-2 ${readFileSync('x.jpg').toString('base64')}`); await c.close();
  } catch (e) { console.log('FEHLER', k, String(e).slice(0, 200)); } });
