import { defineConfig } from '@playwright/test';

/** End-to-end tests of the main flows (docs/brief-fable.md, acceptance criteria). `npm run e2e -w app`. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  // Opening a station now plays a short animation first; with four software-rendered browsers at once a
  // screen can take longer than the default 5 s to appear.
  expect: { timeout: 10_000 },
  fullyParallel: true,
  // Every browser renders in software; more than four at once starve each other and the timing-based
  // checks (debounced saves, the guide that opens a moment later) fail at random.
  workers: 4,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5173',
    viewport: { width: 1600, height: 900 },
    // Headless Chromium draws the 3D scene in software; that is enough to check that it works.
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  // The latency test runs alone first, so other browsers do not slow it down; the 3D test (software
  // rendering, heavy) runs last for the same reason.
  projects: [
    { name: 'latency', testMatch: /flows\.spec/, grep: /appears at once/ },
    { name: 'flows', testMatch: /flows\.spec/, grepInvert: /appears at once/, dependencies: ['latency'] },
    { name: 'edge-cases', testMatch: /(edge-cases|tape-sections|arpeggio)\.spec/, dependencies: ['flows'] },
  ],
  webServer: { command: 'npm run dev', url: 'http://127.0.0.1:5173', reuseExistingServer: true, timeout: 60_000 },
});
