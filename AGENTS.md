# Tonetaste — notes for AI coding agents

Free, open-source web app for beginner and intermediate musicians, with or without a MIDI keyboard. It detects what you play, suggests how to continue and **explains why it works**. Don Tempo, a cynical metronome, is the guide.

## Read first
- `docs/especificacion-musical.md` — the musical contract (in Spanish). **It overrides intuition and library defaults**: if Tonal.js or your own reasoning disagrees, the spec wins.
- `docs/decisiones.md` — why things are the way they are. Check it before changing behaviour.
- `docs/pendientes.md` — what is still open.
- `CONTRIBUTING.md` — how to propose a change.

The docs are written in Spanish. Code, identifiers, comments and commit messages are in English.

## Layout
- `packages/theory` — the theory engine: chord detection, keys, suggestions, explanations, voicings, guitar, staff and MIDI export. **No browser APIs here.** MIT licence.
- `app` — React + Vite + TypeScript + Tone.js. GPL-3.0-or-later.
  - `src/screens` — the two stations: «Elige tus acordes» (chords) and «Guarda tus canciones» (songs).
  - `src/components` — wheel, piano, fretboard, staff, tape.
  - `src/i18n/es.json`, `src/i18n/en.json` — **every UI string**. Never hard-code text in a component; add the key to both files.
  - `src/audio` — samplers (piano, guitar). `src/state` — stores, saved in the browser (no accounts, no server).
  - `src/basement` — the 3D basement, resting until there are more stations.
  - `public/` — pictures, fonts and samples served by the app. Use `asset()` from `src/lib/asset.ts` for their URLs (the portable build needs it).
- `assets`, `scripts/modelos`, `scripts/escenario` — 3D models and the Blender pipeline.

## Commands (from the repository root)
```bash
npm install
npm run dev          # http://localhost:5173
npm test             # Vitest: engine + app
npm run e2e          # Playwright flows (first time: npx playwright install chromium)
npm run typecheck
npm run portable     # single-file offline build -> app/release/
```
A change is done when typecheck, `npm test` and `npm run e2e` are green.

## Rules
1. **Engine changes start with a test** in `packages/theory`, written against the spec.
2. **Chord names use English notation only** (C, Cm, Cmaj7, F#m7b5), in both languages.
3. **Accessibility:** everything works with the keyboard, and `prefers-reduced-motion` (or the in-app «Reduced» setting, class `reducir` on `<html>`) turns animations off.
4. **No placeholder art.** Don't draw UI pieces or 3D objects with simple shapes or emoji to fill a gap; the look comes from the pictures in `app/public`. If something is missing, say so in the pull request.
5. **Licences:** don't copy code, text, images or fonts from other sites. Posters and album art in the app are invented: no real bands or artists.
6. **Few options.** Don't add settings, modes or toggles that weren't asked for.
7. **Performance:** first view under 3 s and smooth animation on an ordinary laptop. Keep new assets small (WebP, mono MP3).
8. If something isn't specified, ask in the issue or pull request instead of inventing features, copy or designs.
