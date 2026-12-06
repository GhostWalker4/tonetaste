# Tonetaste

[Español](README.md) · **English**

A free, open-source web app for beginner and intermediate musicians, with or without a MIDI keyboard. It helps you out of writer's block: **it finds what you play, suggests where to go next and explains why it works**. Don Tempo, a cynical metronome, keeps you company.

**Try it:** https://ghostwalker4.github.io/tonetaste/

![Tonetaste at work: open station 1, pick a key, build a progression from the wheel and the suggestions, and play the tape](docs/capturas/demo-en.webp)

![Choose your chords: the circle of fifths, the suggestions, the piano and the tape](docs/capturas/acordes-en.webp)

## What it does

- **Choose your chords:** play a MIDI keyboard (in Chrome or Edge), your computer keyboard or the on-screen piano. You see the chord, its degree and its function. The circle of fifths lights up what can follow (safe, flavourful or risky) and why.
- **Chord finder:** type `Esus4` or `F#m7` and start from there. It tells you which keys fit your chords.
- **Guitar and staff:** the same chord on the fretboard, in several shapes, and on the staff with its key signature.
- **Arpeggios:** make a random one, mute the steps you don't want and keep it in «My arpeggios». It plays with the tape.
- **The tape:** build a progression and listen to it, on a loop too. Save it to a cassette by song part (intro, verse, chorus…) and export it as `.mid` for your DAW, with the arpeggio as a second track.
- **No accounts, no connection needed:** everything stays in your browser. After the first visit it works offline, and it can be installed as an app.
- **In Spanish and English.** Chords are always written in letter notation (C, Cm, Cmaj7).

![Save your songs: every song is a cassette](docs/capturas/canciones-en.webp)

## Download it to use offline

`Tonetaste-portable.zip` is in [Releases](https://github.com/GhostWalker4/tonetaste/releases). Unzip it and double-click `Tonetaste.html` to open it in Chrome or Edge: nothing to install, and it works offline, MIDI keyboard included. What you save stays in that browser.

From the website you can also install it as an app: in Chrome or Edge, with the install icon in the address bar.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or later.

```bash
npm install
npm run dev
```

It opens at `http://localhost:5173`.

## Tests

```bash
npm test
npm run e2e
```

- `npm test` runs the tests of the theory engine and the app (Vitest).
- `npm run e2e` runs the main flows in a browser (Playwright). The first time, install the browser with `npx playwright install chromium`.

## How it is organised

| Folder | What is there |
|---|---|
| `packages/theory` | The theory engine, with no browser dependencies: chord detection, keys, suggestions, explanations, voicings, guitar, staff and MIDI export. |
| `app` | The app: React, Vite, TypeScript and Tone.js. |
| `assets` | The basement picture, plus the 3D models and scene (the 3D basement rests in `app/src/basement` until there are more stations). |
| `scripts` | How the models are processed and the scene is built (Blender). |
| `docs` | The music spec, the decisions and what is pending (in Spanish). |

## Licences

- **The app** (`app/`) and the rest of the repository: [GPL-3.0-or-later](LICENSE).
- **The theory engine** (`packages/theory/`): [MIT](packages/theory/LICENSE). Use it in your own projects.

## Credits

- Piano: **Salamander Grand Piano** samples by Alexander Holm (CC BY 3.0), included in the app.
- Guitar: acoustic guitar from the **University of Iowa Musical Instrument Samples**, as edited in Nicholaus Brosowsky's [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) (CC BY 3.0), included in the app.
- Models and textures: **Poly Haven** (CC0) and our own models.
- Interface artwork (wood, paper, leather, station photos): made with generative AI tools (Gemini and GPT Image) for this project.
- Fonts: Fraunces, IBM Plex Mono and Caveat (SIL Open Font License), included in the app.
- Built with React, Tone.js and Tonal.js.

The basement posters are made up: no name, text or drawing belongs to a real record or artist.
