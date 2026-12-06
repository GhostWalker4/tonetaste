// Packs the portable build (dist-portable/, from `vite build --mode portable`) into ONE file,
// release/Tonetaste/Tonetaste.html, and zips it with a short read-me: unzip, double-click, and it works
// with no internet and no install. The script and the styles go inside the page; every picture and sound
// of public/ goes in as a data: URL, found through `asset()` (src/lib/asset.ts) or rewritten in the CSS.
//   npm run portable
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const dist = 'dist-portable';
const out = join('release', 'Tonetaste');
const TYPES = { '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : [path];
});
const dataUrl = (path) => `data:${TYPES[extname(path)]};base64,${readFileSync(path).toString('base64')}`;

// Every picture and sound the app asks for by path (the 3D models are not part of the app for now).
const assets = {};
for (const path of walk(dist)) {
  const rel = relative(dist, path).replaceAll('\\', '/');
  if (rel.startsWith('assets/') || !TYPES[extname(path)]) continue;
  assets[rel] = dataUrl(path);
}

let html = readFileSync(join(dist, 'index.html'), 'utf8');
const scriptPath = html.match(/<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/)[1];
const cssPath = html.match(/<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/)[1];

// The CSS names its pieces as /piezas/x.webp: each becomes its data: URL.
const css = readFileSync(join(dist, cssPath), 'utf8').replace(/url\((['"]?)(?:\.{0,2}\/)?((?:piezas|inicio|audio)\/[^'")]+)\1\)/g, (whole, quote, rel) =>
  assets[rel] ? `url("${assets[rel]}")` : whole,
);
// A script inside the page must not contain the text that would close its tag.
const js = readFileSync(join(dist, scriptPath), 'utf8').replaceAll('</script', '<\\/script');

html = html
  .replace(/<script type="module" crossorigin src="[^"]+"><\/script>/, () => `<script>window.__TONETASTE_ASSETS__=${JSON.stringify(assets)}</script>\n<script type="module">${js}</script>`)
  .replace(/<link rel="stylesheet" crossorigin href="[^"]+">/, () => `<style>${css}</style>`)
  .replace(/<link rel="icon"[^>]*>/, () => `<link rel="icon" type="image/png" href="${assets['favicon.png']}" />`)
  .replace(/<link rel="apple-touch-icon"[^>]*>\s*/, '');

const missing = [...css.matchAll(/url\((['"]?)(?:\.{0,2}\/)?((?:piezas|inicio|audio)\/[^'")]+)\1\)/g)].map((m) => m[2]);
if (missing.length) throw new Error(`Pieces the CSS names but the build does not have: ${missing.join(', ')}`);

rmSync('release', { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'Tonetaste.html'), html);
writeFileSync(join(out, 'LEEME.txt'), `Tonetaste — versión portátil
==============================

1. Descomprime esta carpeta donde quieras.
2. Abre «Tonetaste.html» con doble clic (mejor en Chrome, Edge o Brave).

Funciona sin internet y sin instalar nada. Tus canciones se guardan en ese navegador.
Para usar un teclado MIDI, conéctalo y pulsa «Conectar teclado MIDI».

Código y licencias: https://github.com/GhostWalker4/tonetaste

---

Tonetaste — portable version

1. Unzip this folder anywhere.
2. Double-click «Tonetaste.html» (best in Chrome, Edge or Brave).

It works with no internet and nothing to install. Your songs are kept in that browser.
To use a MIDI keyboard, plug it in and press «Connect MIDI keyboard».
`.replaceAll('\n', '\r\n'));
for (const legal of ['../LICENSE']) if (existsSync(legal)) writeFileSync(join(out, 'LICENSE.txt'), readFileSync(legal));

const zip = join('release', 'Tonetaste-portable.zip');
execFileSync('tar', ['-a', '-c', '-f', 'Tonetaste-portable.zip', 'Tonetaste'], { cwd: 'release' });
const mb = (path) => `${(statSync(path).size / 1048576).toFixed(1)} MB`;
console.log(`${join(out, 'Tonetaste.html')}: ${mb(join(out, 'Tonetaste.html'))} · ${zip}: ${mb(zip)}`);
