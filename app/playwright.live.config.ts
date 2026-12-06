import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** The same flows against the published site: `npx playwright test -c playwright.live.config.ts`. */
export default defineConfig({
  ...base,
  use: { ...base.use, baseURL: 'http://127.0.0.1:5199' },
  webServer: { command: 'node scripts/live-proxy.mjs', url: 'http://127.0.0.1:5199', reuseExistingServer: false, timeout: 30_000 },
});
