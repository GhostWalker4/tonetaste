# Cómo contribuir · How to contribute

**Español** — ¡Gracias por querer ayudar! Tonetaste es un proyecto pequeño y personal, así que:

1. **Abre primero un issue** contando qué quieres cambiar y por qué. Para fallos, di qué hiciste, qué esperabas y qué pasó (navegador y, si usas MIDI, qué teclado).
2. Haz tu cambio en una rama, con pruebas: `npm run typecheck`, `npm test` y `npm run e2e` en verde.
3. Los textos de la interfaz van en `app/src/i18n/es.json` y `en.json`, nunca directamente en los componentes.
4. La teoría musical sigue `docs/especificacion-musical.md`. Si crees que la especificación se equivoca, dilo en el issue antes de cambiar el código.
5. Los cambios visuales se discuten con una captura o un boceto antes de implementarlos.

Si usas un agente de IA, apúntalo a [`AGENTS.md`](AGENTS.md).

---

**English** — Thanks for wanting to help! Tonetaste is a small personal project, so:

1. **Open an issue first** saying what you want to change and why. For bugs, say what you did, what you expected and what happened (browser and, if you use MIDI, which keyboard).
2. Make your change on a branch, with tests: `npm run typecheck`, `npm test` and `npm run e2e` green.
3. UI text goes in `app/src/i18n/es.json` and `en.json`, never straight into components.
4. Music theory follows `docs/especificacion-musical.md` (in Spanish). If you think the spec is wrong, say so in the issue before changing the code.
5. Visual changes are discussed with a screenshot or mock-up before they are built.

If you use an AI coding agent, point it at [`AGENTS.md`](AGENTS.md).

By contributing you agree that your work is published under the repository's licences: MIT for `packages/theory`, GPL-3.0-or-later for the rest.
