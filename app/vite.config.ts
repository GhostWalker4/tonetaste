import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// On GitHub Pages the app lives under /<repository>/; the workflow passes it in BASE_PATH.
const pagesBase = process.env.BASE_PATH ?? '/';

// `vite build --mode portable` (npm run portable) makes the one-file version for the release zip: one
// script, fonts inside the CSS, no service worker; scripts/portable.mjs then packs everything into one HTML.
export default defineConfig(({ mode }) => {
  const portable = mode === 'portable';
  const base = portable ? './' : pagesBase;
  return {
  base,
  build: portable
    ? { outDir: 'dist-portable', assetsInlineLimit: 100_000_000, cssCodeSplit: false, rollupOptions: { output: { inlineDynamicImports: true } } }
    : undefined,
  plugins: [
    react(),
    tailwindcss(),
    // Installable, and everything it needs is kept on the device after the first visit (author, 2026-12-05).
    !portable && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'audio/salamander/*.mp3', 'audio/guitarra/*.mp3', 'piezas/*.webp'],
      manifest: {
        name: 'Tonetaste',
        short_name: 'Tonetaste',
        description: 'Detecta tus acordes, sugiere cómo seguir y explica por qué funciona. / Finds your chords, suggests where to go next and explains why it works.',
        lang: 'es',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#120a06',
        theme_color: '#120a06',
        icons: [
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,webp,png,mp3,woff2}'],
        // Only the Latin letters of the fonts; the 3D basement is not part of the app for now.
        globIgnores: ['**/*-{cyrillic,greek,vietnamese}*', '**/*.glb'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  // One copy of React and Three.js, whoever imports them.
  resolve: { dedupe: ['react', 'react-dom', 'three'] },
  optimizeDeps: { include: ['react', 'react-dom', 'react-dom/client', 'three', '@react-three/fiber', 'tone'] },
  server: { port: 5173, strictPort: true, host: '127.0.0.1' },
  };
});
