# Pendientes

> 📌 **Plan Activo en curso:** [Plan Maestro de Optimización y Rediseño UX](plan-optimizacion-y-rediseño-ux.md) (Fluidez estilo Ferayna Halloween en 4 secciones y simplificación de la interfaz).

> **Alcance cerrado el 2026-11-23** (`docs/decisiones.md`): solo «Elige tus acordes» y «Guarda tus canciones». Lo que habla de las estaciones 03–05 (Estructura, Ánimo, Ritmos), sus sábanas o su animación de entrada **ya no se hace**.

Lista de lo que queda por hacer fuera del hito en curso. Se anota aquí en cuanto aparece y se tacha cuando se implementa. El plan general sigue en `docs/brief-fable.md`.

## Del hito 3 (pantallas de trabajo)

- [ ] **Duración de una celda:** hoy todas duran un compás. Falta un control para 1, 2, 4 u 8 tiempos (§12 de la especificación). El motor y la exportación .mid ya lo soportan.
- [ ] **Exportar e importar el proyecto como archivo** (decisión de `docs/decisiones.md`, «Guardado»).
- [ ] **Guía dibujada a mano:** recolocar las notas y flechas; alguna pisa un rótulo. Revisar también en pantallas pequeñas.
- [ ] **Favorito con un toque en el historial y en una progresión entera** (§12): hoy solo se marca el acorde actual.
- [ ] **Quitar un favorito** desde la hoja de la canción (la acción existe en el almacén, falta el botón).
- [ ] **Opción «Cø7»** para escribir la m7♭5 (§1.4) y botón para la otra escritura de F♯/G♭ mayor, G♯/A♭ menor y D♯/E♭ menor (§1.3).
- [ ] **Confirmación de borrado propia**, en vez del cuadro del navegador.
- [ ] **shadcn/ui:** está en el stack, pero las pantallas usan los estilos del boceto. Decidir en el pulido si hace falta.
- [ ] **Fuentes y muestras del piano servidas desde la propia app** (hoy vienen de Google Fonts y de tonejs.github.io): necesario para la meta de 3 s y para usarla sin conexión.
- [ ] **Atribución de los datasets:** el piano, los modelos, los sonidos y las tipografías ya salen en «Créditos y licencias»; falta la de los datasets cuando se usen sus estadísticas.

## Del hito 4 (el sótano en 3D)

El escenario se rehízo el 2026-11-16 **desde cero, según la imagen de referencia** (no desde el boceto): se monta, se revisa y se hornea con `scripts/escenario/hornear.ps1` (ver `docs/modelos-3d.md`, «El escenario horneado»).

- [ ] **Medir el rendimiento en un portátil normal:** 60 fps y primera vista en menos de 3 s. No se pudo medir al construirlo (el navegador de pruebas iba limitado a 1–2 fotogramas por segundo).
- [ ] **Peso de los archivos del escenario:** 12 MB la primera vista y 40,5 MB el resto del cuarto tras añadir bombillas, relleno, parquet y plantas (la app compilada pesa unos 57 MB). La meta del concepto es de 5 a 10 MB; falta reducir más texturas y polígonos, o pasar las texturas a KTX2.
- [ ] **Revisar en la app** las cinco estaciones y los cinco rincones uno por uno (en la app se vieron el inicio, las estaciones 01, 02 y 05 y los rincones 02 y 05; faltan 03 y 04 y sus rincones).
- [ ] **Luz horneada por vértice:** la luz se guarda en los vértices, no en mapas de luz. Las sombras salen suaves; si se quieren más definidas, hornear mapas de luz para piso y paredes.
- [ ] **Don Tempo** es lo único que se mueve, así que usa una luz fija cálida y no recibe sombras del cuarto.
- [ ] **Animación de entrada en las estaciones 03, 04 y 05:** la cámara ya entra en la pantalla (01) y en el estante de casetes (02) al pulsar «Empezar»; las otras tres la tendrán cuando existan sus pantallas de trabajo.
- [ ] **Pósters:** son inventados (regla 6). Si el autor quiere otros, que sean ilustraciones propias o más diseños inventados; nada de portadas reales.
- [ ] **Poly Haven no tiene** `decorative_book_set_01` en glTF; quedó fuera del relleno del cuarto.
- [ ] **Sábanas** sobre las estaciones que aún no existen (corcho, tocadiscos, batería), como dice el concepto.

## De la pantalla de acordes (mástil y pentagrama, 2026-11-16)

- [ ] **Claves de sol y de fa:** se dibujan con la fuente de símbolos del sistema. Para que se vean igual en todos los equipos, incluir una fuente musical libre (Bravura o Noto Music, licencia OFL).
- [ ] **Sonido de guitarra:** «Rasguear» y «Arpegio» suenan con el piano; falta un instrumento de guitarra.
- [ ] **Afinaciones y zurdos:** el motor acepta otras afinaciones (`guitarShapes(chord, { tuning })`), pero la pantalla solo ofrece la estándar y el mástil para diestros.
- [ ] **Más usos del mástil** (ideas, a decidir con el autor): escala de la tonalidad sobre el mástil, cejilla (capo), tocar en la guitarra en pantalla para detectar acordes, bajo de 4 cuerdas y ukelele.

## De la tercera ronda (2026-11-17)

- [ ] **Plantas colgantes:** Poly Haven no tiene ninguna (ni hiedra ni macetas de colgar). Se pusieron tres jardineras con helechos y calateas contra las paredes. Para colgantes de verdad hace falta un modelo propio o de otra fuente con licencia libre.
- [ ] **Desenfoque de la estación elegida:** es un filtro del navegador sobre la escena (`backdrop-filter`), no profundidad de campo real. Medir su coste en un portátil normal junto con los fps.
- [ ] **Buscador de acordes:** entiende símbolos anglosajones (Esus4, F#m7, Bb/D). Falta: buscar por las notas («mi la si»), y que sugiera mientras se escribe.
- [ ] **Tonalidades donde caben los acordes:** solo mira mayor y menor; los demás modos se eligen a mano.
- [ ] **Arpegio al azar:** suena y se ve en el piano, pero no se puede guardar ni mandar a la cinta.
- [ ] **Cinta:** arrastrar una celda sobre otra las intercambia. Falta poder cambiar la duración de cada celda desde aquí.
- [ ] **Pósters:** 14 diseños inventados, con guiños genéricos a tipos de portada conocidos (prisma, paso de cebra, ondas). Ningún nombre, texto ni dibujo es de un disco real; si el autor quiere acercarse más a portadas concretas, revisarlo antes con cuidado por derechos de autor.

## Del hito 5 (modelos, sonido y Don Tempo, 2026-11-17)

- [x] **Sonidos de interfaz:** quitados el 2026-11-17 por decisión del autor; solo suena el piano.
- [ ] **Ambiente del sótano** (`assets/sonidos/ambiente.wav`, hecho con `scripts/sonidos/ambiente.py`): zumbido de amplificador muy bajo. earshot lo describe como «zumbido de ventilador / zumbido eléctrico». Falta el crujido de madera del concepto y que el autor decida si gusta.
- [ ] **Licencia de los sonidos de earshot:** confirmar que el banco se puede redistribuir en un proyecto GPL y anotarlo en los créditos.
- [ ] **Tic del péndulo:** suena en cada paso por el centro; revisar que no canse (se apaga con el botón de sonido).
- [ ] **Frases:** revisar el tono de las 33 frases con comentario (`docs/metronomo.md`). La regla de «un comentario cada dos minutos» hace que las cadencias se comenten pocas veces; ajustar si se quiere más presencia.
- [ ] **Péndulo «contento» y «con desdén»** (`docs/metronomo.md`): hoy solo cambia de velocidad al hablar.
- [ ] **Modelos que faltan** (ver `docs/modelos-3d.md`): sábana para tapar las estaciones 03–05 y plantas colgantes.
- [ ] **Don Tempo:** revisar el nombre con `/replica-brand`.

## Del hito 6 (pulido, 2026-11-17)

- [ ] **Primera vista en menos de 3 s: no se cumple todavía en una conexión normal.** Ver los pesos abajo. Siguientes pasos posibles: texturas KTX2, bajar a 512 px las de objetos pequeños, y cargar las estaciones 02–05 después de la primera vista.
- [ ] **60 fps en un portátil normal:** sin medir. Las pruebas automáticas dibujan el 3D por software y no sirven para esto; hay que medirlo en un equipo real (pestaña Rendimiento de Chrome).
- [ ] **Accesibilidad:** se revisó con el teclado (Tab, flechas, Enter, Esc) y hay prueba automática del foco visible. Falta una pasada con lector de pantalla (NVDA) y revisar el contraste de los textos pequeños.
- [ ] **La ilustración del modo ligero** es una captura de la escena (`scripts/escenario/ilustracion.mjs`): hay que volver a sacarla cuando cambie el cuarto.
- [ ] **Firefox y Safari:** las pruebas automáticas solo corren en Chromium.
- [ ] **Latencia del acorde:** unos 20 ms con el teclado del computador (antes del mástil y el pentagrama eran 3 ms). Dentro de los 50 ms pedidos, pero si se añaden más paneles conviene vigilarla.
- [x] **Git:** iniciado el 2026-11-17 con primer commit (`.gitignore` actualizado para ignorar modelos hi-poly de 530MB, binarios y cachés).

## Fases para igualar la imagen de referencia visual (`sotano-escalera-referencia-calida.jpg`)

Guardado para implementar en futuras sesiones:
- [ ] **Fase 1: Post-processing en R3F (`@react-three/postprocessing`)** (~85% de parecido, impacto alto / esfuerzo bajo)
  - `<Bloom luminanceThreshold={0.6} luminanceSmoothing={0.7} intensity={0.4} />` para que las bombillas florezcan y sangren luz cálida.
  - `<Vignette eskil={false} offset={0.15} darkness={0.7} />` para oscurecer las esquinas cinematográficamente.
  - `<DepthOfField focusDistance={0.02} focalLength={0.05} bokehScale={2} />` para desenfoque óptico de profundidad.
  - `<Noise opacity={0.035} />` para grano de película analógico / vintage.
- [ ] **Fase 2: Partículas de polvo en suspensión en la luz** (~88% de parecido)
  - Instanced points / sprites de motas de polvo cálidas (`#ffa54a`, ~200 partículas) flotando con movimiento browniano lento en los haces de luz.
- [ ] **Fase 3: Texturas PBR de pared y compresión KTX2** (~92% de parecido)
  - Reemplazar textura procedural de ladrillo por PBR de Poly Haven (`brick_wall_001` o `red_brick_03` con normal map y roughness).
  - Conversión a KTX2/Basis Universal para aligerar carga y VRAM.
- [ ] **Fase 4: Lightmaps dedicados en Blender** (~95% de parecido)
  - Hornear mapas de luz UV (lightmaps) para paredes y piso en lugar de solo vertex color baking, permitiendo sombras de contacto mucho más nítidas.
- [ ] **Fase 5: Color grading con LUT y film grain fino** (~97% de parecido)
  - Aplicar LUT de grading cálido de 35mm calibrado contra la imagen de referencia.

## Pruebas pendientes del autor

- [ ] Abrir un .mid exportado en Ableton Live: cae en la rejilla y suena igual (§13).
- [ ] Validar de oído los pesos de las sugerencias (§15, punto 6).
- [ ] Probar en Safari el aviso de «sin MIDI».

## Antes de publicar (2026-12-05)

- [x] Fallo de octava al reproducir la cinta (§11.6) y octava del arpegio (§11.7).
- [x] «Mis arpegios», icono de bucle y cuña en «Guarda tus canciones» (bocetos aprobados el 2026-12-05).
- [x] Sótano: la app es solo modo ligero, con las dos estaciones que existen.
- [x] Sin internet: fuentes y piano dentro de la app, y PWA.
- [x] Nombre: Tonetaste.
- [x] GitHub Pages: `BASE_PATH` en Vite y `.github/workflows/pages.yml`.
- [x] README en español e inglés, con capturas. Falta un GIF.
- [ ] **Historia de git:** `docs/tesis-evaluacion.md` y las rutas personales siguen en los commits viejos. Publicar con una historia nueva o limpiarla.
- [ ] **Decidir qué se publica:**
  - herramientas de IA (`.agents/`, `.claude/`, `.codex/`, `AGENTS.md`, `CLAUDE.md`, `docs/brief-fable.md`);
  - `Iniciar ToneToste.bat`;
  - capturas de diseño (`docs/diseno/`, 62 MB; `assets/diseno/`, 82 MB sin subir).
