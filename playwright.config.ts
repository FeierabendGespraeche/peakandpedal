import { defineConfig } from '@playwright/test';
// CI installs Chromium; elsewhere an installed Chrome can be used with CHROME=/path/to/chrome.
export default defineConfig({
  testDir: 'e2e', timeout: 90_000, retries: process.env.CI ? 1 : 0, workers: 2, reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://127.0.0.1:4173', viewport: { width: 390, height: 844 }, locale: 'de-AT', timezoneId: 'Europe/Vienna', hasTouch: true, permissions: ['geolocation'], geolocation: { latitude: 47.3, longitude: 13.78, accuracy: 5 }, trace: 'retain-on-failure', launchOptions: { executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } },
  webServer: { command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI },
  projects: [{ name: 'app', testIgnore: /live/ }, { name: 'live', testMatch: /live/ }]
});
