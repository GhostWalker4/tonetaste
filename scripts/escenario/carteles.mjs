// Draws the invented posters and the neon sign exactly as the 3D app does (app/src/basement/textures.ts)
// and saves them as PNG, so the Blender stills (construir.py fijas) show them too.
//   node scripts/escenario/carteles.mjs <out dir>      with the dev server running on port 5173
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2] ?? 'carteles';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://127.0.0.1:5173/');
const images = await page.evaluate(async () => {
  const fonts = ['700 40px Caveat', '800 40px Fraunces', '500 16px "IBM Plex Mono"'];
  await Promise.allSettled(fonts.map((font) => document.fonts.load(font)));
  const { POSTERS, posterTexture, neonTexture } = await import('/src/basement/textures.ts');
  const { POSTER_COUNT } = await import('/src/basement/geometry.ts');
  const png = (texture) => texture.image.toDataURL('image/png');
  // Same order as Scene.tsx, so the random details match the app.
  const posters = Array.from({ length: POSTER_COUNT }, (_, i) => png(posterTexture(POSTERS[i % POSTERS.length])));
  return { posters, neon: png(neonTexture('ensayando…')) };
});
const save = (name, url) => writeFileSync(join(out, name), Buffer.from(url.split(',')[1], 'base64'));
images.posters.forEach((url, i) => save(`poster-${i}.png`, url));
save('neon.png', images.neon);
console.log(`${images.posters.length} posters and the neon sign in ${out}`);
await browser.close();
