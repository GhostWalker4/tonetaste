# Tonetaste

**Español** · [English](README.en.md)

App web gratuita y de código abierto para músicos principiantes e intermedios, con o sin teclado MIDI. Te ayuda a salir del bloqueo creativo: **detecta lo que tocas, sugiere cómo seguir y explica por qué funciona**. Don Tempo, un metrónomo cínico, te acompaña.

**Pruébala:** https://ghostwalker4.github.io/tonetaste/

![Tonetaste en marcha: abrir la estación 1, elegir tonalidad, armar una progresión con la rueda y las sugerencias, y reproducir la cinta](docs/capturas/demo.webp)

![Elige tus acordes: la rueda de quintas, las sugerencias, el piano y la cinta](docs/capturas/acordes.webp)

## Qué hace

- **Elige tus acordes:** puedes tocar con un teclado MIDI (en Chrome o Edge), con el teclado del computador o con el piano en pantalla. Ves el acorde, su grado y su función. La rueda de quintas ilumina qué puede seguir (seguro, con sabor o arriesgado) y por qué.
- **Buscador de acordes:** escribe `Esus4` o `F#m7` y parte de ahí. Te dice en qué tonalidades caben tus acordes.
- **Guitarra y pentagrama:** el mismo acorde en el mástil, con varias posturas, y en el pentagrama con su armadura.
- **Arpegios:** crea uno al azar, silencia los pasos que no quieras y guárdalo en «Mis arpegios». Suena con la cinta.
- **La cinta:** arma una progresión y escúchala, también en bucle. Guárdala en un casete, por partes (intro, estrofa, coro…), y expórtala a `.mid` para tu DAW, con el arpegio como segunda pista.
- **Sin cuentas y sin conexión:** todo se guarda en tu navegador. Después de la primera visita funciona sin internet, y se puede instalar como app.
- **En español y en inglés.** Los acordes van siempre en notación anglosajona (C, Cm, Cmaj7).

![Guarda tus canciones: cada canción es un casete](docs/capturas/canciones.webp)

## Descárgala para usarla sin internet

En [Releases](https://github.com/GhostWalker4/tonetaste/releases) está `Tonetaste-portable.zip`. Descomprímelo y abre `Tonetaste.html` con doble clic en Chrome o Edge: no se instala nada y funciona sin conexión, también con el teclado MIDI. Lo que guardes se queda en ese navegador.

Desde la web también puedes instalarla como app: en Chrome o Edge, con el icono de instalar de la barra de direcciones.

## Cómo usarla en tu equipo

Hace falta [Node.js](https://nodejs.org) 20 o posterior.

```bash
npm install
npm run dev
```

Se abre en `http://localhost:5173`.

## Pruebas

```bash
npm test
npm run e2e
```

- `npm test` corre las pruebas del motor de teoría y de la app (Vitest).
- `npm run e2e` corre los flujos principales en un navegador (Playwright). La primera vez hay que instalar el navegador con `npx playwright install chromium`.

## Cómo está organizado

| Carpeta | Qué hay |
|---|---|
| `packages/theory` | El motor de teoría, sin dependencias del navegador: detección de acordes, tonalidad, sugerencias, explicaciones, voicings, guitarra, pentagrama y exportación MIDI. |
| `app` | La app: React, Vite, TypeScript y Tone.js. |
| `assets` | La ilustración del sótano, y los modelos y el escenario 3D (el sótano en 3D descansa en `app/src/basement` hasta que haya más estaciones). |
| `scripts` | Cómo se procesan los modelos y se monta el escenario (Blender). |
| `docs` | La especificación musical, las decisiones y lo pendiente. |

## Licencias

- **La app** (`app/`) y el resto del repositorio: [GPL-3.0-or-later](LICENSE).
- **El motor de teoría** (`packages/theory/`): [MIT](packages/theory/LICENSE). Úsalo en tus propios proyectos.

## Créditos

- Piano: muestras **Salamander Grand Piano**, de Alexander Holm (CC BY 3.0), incluidas en la app.
- Guitarra: muestras de guitarra acústica de los **Musical Instrument Samples de la Universidad de Iowa**, editadas en [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) de Nicholaus Brosowsky (CC BY 3.0), incluidas en la app.
- Modelos y texturas: **Poly Haven** (CC0) y modelos propios.
- Ilustraciones de la interfaz (madera, papel, cuero, fotos de las estaciones): creadas con herramientas de IA generativa (Gemini y GPT Image) para este proyecto.
- Tipografías: Fraunces, IBM Plex Mono y Caveat (SIL Open Font License), incluidas en la app.
- Hecho con React, Tone.js y Tonal.js.

Los pósters del sótano son inventados: ningún nombre, texto ni dibujo es de un disco o de un artista real.
