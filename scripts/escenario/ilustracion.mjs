// Takes the still picture of the basement that the light mode shows instead of the 3D scene.
// It is a capture of the real scene from the overview, without the interface on top.
//   1. npm run dev -w app          (the app on http://localhost:5173)
//   2. node scripts/escenario/ilustracion.mjs
//   3. ffmpeg -y -i <tmp>/sotano.png -quality 82 assets/ilustracion/sotano.webp   (the script prints the line)
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2] ?? 'http://localhost:5173';
const out = join(tmpdir(), 'tonetaste-ilustracion');
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
await page.addInitScript(() => {
  localStorage.setItem('tonetaste.light', '0');
  localStorage.setItem('tonetaste.prefs', JSON.stringify({ serious: true, sound: false }));
});
await page.goto(url);
const enter = page.locator('.carga button').first();
await enter.waitFor({ state: 'visible' });
await page.waitForFunction(() => !document.querySelector('.carga button')?.disabled, null, { timeout: 180_000 });
await enter.click();
// Let the camera settle and the rest of the room arrive, then take everything that is not the scene away.
await page.waitForTimeout(25_000);
await page.addStyleTag({ content: '.hud, .carga, .cursor, .cursor-3d { display: none !important; }' });
await page.mouse.move(800, 450);
await page.waitForTimeout(3_000);
const file = join(out, 'sotano.png');
await page.locator('canvas').screenshot({ path: file });
await browser.close();
console.log(file);
console.log(`ffmpeg -y -i "${file}" -quality 82 assets/ilustracion/sotano.webp`);
