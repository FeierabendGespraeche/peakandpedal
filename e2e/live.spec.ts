import { test } from '@playwright/test'; import { readFileSync } from 'node:fs'; import { settings } from './servers'; import { TEXTS } from './texts';
test.describe.configure({ timeout: 900_000, retries: 0 }); test.use({ actionTimeout: 60_000 });
test('neu', async ({ browser }) => {
  for (const [l, loc, q, x, y, z] of [['de', 'de-AT', '', -9.6, 52.01, 12], ['de', 'de-CH', '', 7.75, 46.02, 12.5], ['nb', 'nb-NO', '', 8.45, 61.55, 11]] as const) try {
    const T = TEXTS[l] as any, c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: loc, geolocation: { longitude: x, latitude: y, accuracy: 8 }, permissions: ['geolocation'] }), p = await c.newPage(); await settings(c, { lang: 'auto', center: [x, y, z] } as any); const k = loc;
    p.on('requestfailed', (r) => { const f = r.failure()?.errorText ?? ''; if (!/ABORTED/.test(f)) console.log('FEHLT', f, r.url().slice(0, 140)); });
    const pic = async (n: string) => { await p.screenshot({ path: 'x.jpg', type: 'jpeg', quality: 55 }); console.log(`BILD ${k}-${n} ${readFileSync('x.jpg').toString('base64')}`); };
    await p.goto('/'); await p.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => undefined); await p.waitForTimeout(3000);
    await p.getByRole('button', { name: T['map.trails'] }).click(); await p.locator('.tr').first().waitFor(); await p.waitForTimeout(6000); await pic('1liste');
    const own = p.locator('.tr', { hasText: /Loop|Trail/ }); await (l === 'de' && loc === 'de-AT' && await own.count() ? own.first() : p.locator('.tr').nth(3)).click(); await p.waitForTimeout(9000); await pic('2weg');
    await c.close();
  } catch (e) { console.log('FEHLER', loc, String(e).slice(0, 200)); } });
