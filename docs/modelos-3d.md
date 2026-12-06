# Modelos 3D: qué hace falta y cómo pedirlos

Del 2026-11-15. Flujo: **prompt en Gemini → imagen de referencia → Tripo o Meshy (imagen a 3D) → Blender (limpiar, reducir, hornear la luz) → GLB comprimido.**

## ¿Hacen falta modelos 3D?

**Para la versión final, sí.** El concepto del sótano depende de ellos.

**Para el boceto, no.** Se hace con figuras simples (cajas, cilindros) del tamaño y en el lugar correctos, que es lo que en videojuegos se llama *greybox*. Sirve para probar la cámara, la escalera de caracol, las reacciones al mouse y los paneles. Los modelos reales se cambian después sin tocar el código, siempre que **conserven los nombres y la escala acordados** (abajo).

**Qué no conviene hacer con IA:** la arquitectura (las paredes del sótano, el piso, el techo, la escalera de caracol). Tripo y Meshy fallan con escaleras y espacios grandes: salen deformes y pesados. Eso se modela en Blender con figuras simples, y yo puedo hacerlo por MCP. La IA se usa para los **objetos sueltos**.

## Lista para la v0.1

| Prioridad | Objeto | Uso | Origen |
|---|---|---|---|
| 1 | Teclado electrónico vintage en su soporte | Estación 1 | IA |
| 1 | Amplificador de válvulas | Estación 1 (su perilla grande es la rueda de quintas) | IA |
| 1 | Estante de madera con casetes | Estación 2 | IA (estante) + Blender (casetes repetidos) |
| 1 | Casete | Proyectos (el carrusel) | IA o Blender (es una caja simple) |
| 1 | **Metrónomo antiguo de madera (mascota)** | En todas partes | IA, con el **péndulo como pieza aparte** para animarlo |
| 2 | Tablero de corcho | Estación 3 (tapada) | IA |
| 2 | Tocadiscos + caja de vinilos | Estación 4 (tapada) | IA |
| 2 | Batería pequeña | Estación 5 (tapada) | IA |
| 2 | Sábana que cubre objetos | Estaciones tapadas | Blender (simulación de tela) |
| 3 | Bombilla colgante con cable | Ambiente y reacción al mouse | Blender (simple) |
| 3 | Sofá viejo, alfombra, cajas de cartón, pósters | Ambiente | IA (sofá) + texturas 2D generadas (pósters inventados, sin bandas reales) |
| 3 | Vigas de metal con remaches | Separadores, en el 3D y en la interfaz | Blender + textura |
| — | Casa: recibidor, escalera central, escalera de caracol y sótano | Escenario | **Blender, no IA** |

## Cómo escribir el prompt para Gemini (reglas para todos)

Para que Tripo y Meshy entiendan bien la imagen:
- **Un solo objeto**, centrado y completo, sin cortar.
- **Fondo blanco liso**, sin piso visible ni sombras fuertes.
- **Vista en tres cuartos** (de frente y un poco de lado, desde un poco arriba).
- **Luz pareja y suave**, sin brillos fuertes ni reflejos.
- **Sin texto, logotipos ni marcas.**
- **Realismo estilizado con poco detalle**: formas simples y limpias, materiales reconocibles.

## Prompts (copia y pega en Gemini)

Todos terminan con el mismo **bloque de estilo**; cópialo al final de cada uno:

> **Bloque de estilo:** Stylized realism, simple clean shapes, low detail, believable worn materials, warm vintage 1970s basement feeling. Single object, centered, fully visible, three-quarter front view from slightly above, plain pure white background, soft even studio lighting, no harsh shadows, no reflections, no text, no logos, no brand names. Game asset reference image for 3D modeling.

1. **Teclado:** *A vintage electronic keyboard (synthesizer) with 61 keys on a simple X-shaped metal stand, wooden side panels, a few round knobs on the top panel, slightly worn edges.* + bloque de estilo
2. **Amplificador:** *A vintage tube guitar amplifier combo, rectangular wooden cabinet covered in dark brown tolex, beige woven speaker grille cloth, a brass control panel on top with five small knobs and ONE large round dial clearly bigger than the others, a small red pilot light.* + bloque de estilo
3. **Estante de casetes:** *A small freestanding wooden shelf unit with four shelves holding rows of audio cassette tapes in plastic cases, simple worn pine wood.* + bloque de estilo
4. **Casete:** *A single audio cassette tape, clear smoky plastic shell with visible reels, a blank cream-colored paper label with no writing.* + bloque de estilo
5. **Metrónomo (mascota):** *An antique pyramid-shaped mechanical metronome made of warm dark wood, a brass pendulum rod with a sliding brass weight, the front cover open showing the pendulum, a small brass winding key on the side, friendly proportions, slightly rounded edges, pendulum in the vertical center position.* + bloque de estilo
   - Pide también una **segunda imagen igual, pero de frente**, para ayudar al modelado.
6. **Tablero de corcho:** *A rectangular cork bulletin board with a simple wooden frame, a few blank paper notes and index cards pinned with colored pushpins, no writing on the papers.* + bloque de estilo
7. **Tocadiscos y vinilos:** *A vintage record player turntable in a wooden case with the lid open, a vinyl record on the platter, next to a small wooden crate filled with vinyl records in blank plain sleeves.* + bloque de estilo
8. **Batería:** *A small vintage drum kit: kick drum, snare, one tom, a hi-hat and one cymbal, natural wood finish shells, slightly worn chrome hardware, no logos on the drum heads.* + bloque de estilo
9. **Sofá:** *An old worn two-seat sofa with mustard-brown fabric upholstery and wooden legs, slightly sagging cushions.* + bloque de estilo

## Estado: modelos recibidos (2026-11-15)

El autor los dejó en `modelos3d/`. Están los 9 objetos pedidos; del casete, el corcho y el sofá hay dos versiones.

| Archivo recibido | Nombre final | Triángulos | Peso |
|---|---|---|---|
| amplificador.glb | amplificador.glb | 3 963 720 | 145 MB |
| baterias.glb | bateria.glb | 961 986 | 55 MB |
| casete1.glb / casete2.glb | casete.glb (elegir uno) | 376 862 / 807 414 | 31 / 39 MB |
| estanteria.glb | estante-casetes.glb | 264 198 | 38 MB |
| metronomoamigo.glb | metronomo.glb | 323 418 | 26 MB |
| piano.glb | teclado.glb | 333 526 | 33 MB |
| pizarron con pines.glb / pizarron en blanco.glb | corcho.glb (elegir uno) | 88 328 / 67 674 | 24 / 47 MB |
| sofa1.glb / sofa2.glb | sofa.glb (elegir uno) | 381 290 / 307 862 | 33 / 28 MB |
| tocadiscos.glb | tocadiscos.glb | 665 472 | 43 MB |

**Procesados el 2026-11-16** (de 530 MB a **23 MB** en total), en `assets/modelos/`:

| Modelo | Triángulos | Peso | Tamaño real (ancho × fondo × alto) |
|---|---|---|---|
| amplificador.glb | 99 082 | 4,7 MB | 0,51 × 0,30 × 0,55 m |
| bateria.glb | 70 216 | 3,8 MB | 1,79 × 0,90 × 1,30 m |
| teclado.glb | 60 030 | 2,9 MB | 1,00 × 0,52 × 0,88 m |
| tocadiscos.glb | 59 716 | 3,0 MB | 0,70 × 0,56 × 0,50 m |
| metronomo.glb (cuerpo + `pendulo`) | 45 277 | 2,0 MB | 0,21 × 0,18 × 0,30 m |
| estante-casetes.glb | 44 910 | 2,7 MB | 1,11 × 0,37 × 1,50 m |
| corcho.glb (con notas) | 20 311 | 1,6 MB | 0,90 × 0,06 × 0,70 m |
| casete-a.glb / casete-b.glb | 15 072 / 15 326 | 0,8 / 0,7 MB | 0,10 × 0,01 × 0,08 m |
| sofa-a.glb / sofa-b.glb | 35 078 / 35 094 | 0,7 / 0,6 MB | 1,60 × 0,89 × 0,93 m |

Cómo se hizo (reproducible con `scripts/modelos/procesar.sh`):
1. **Blender:** escala real, origen en el centro de la base y **el péndulo separado** como nodo `pendulo`, con su origen en el pivote.
2. **gltfpack:** reducción de polígonos (*meshoptimizer*), que conserva las UV.
3. **Blender (Cycles):** **horneado de normales** del modelo original de millones de triángulos sobre el reducido. Así el detalle perdido (perillas, rejilla, costuras) vuelve como textura y no se ve «derretido».
4. **gltfpack:** texturas a WebP (color 2048 px en los objetos principales y 1024 en los secundarios) y compresión *meshopt*.

Comparaciones en `assets/revision/`. Los originales siguen intactos en `modelos3d/`.

**Para usarlos en Three.js:** `GLTFLoader` + `MeshoptDecoder` (formato `EXT_meshopt_compression`). El péndulo gira alrededor del eje **(0, 0,159, 0,987)** en coordenadas de Three.js, porque la varilla está inclinada como la placa.

**Placa del metrónomo retocada (2026-11-16):** se quitó la sombra de la varilla pintada en la textura, aclarando la franja según su posición real sobre la placa (antes y después en `assets/revision/metronomo-placa-antes-despues.png`).

## Al pasarlo a Tripo o Meshy

- Pide una **versión de pocos polígonos** («low poly» o «game-ready», unos 5 000 a 20 000 triángulos por objeto; el metrónomo y el casete, menos).
- Texturas de **1024 × 1024** como máximo (2048 solo para el teclado y el amplificador).
- Descárgalos en **GLB** y guárdalos en `assets/modelos/` con estos nombres exactos: `teclado.glb`, `amplificador.glb`, `estante-casetes.glb`, `casete.glb`, `metronomo.glb`, `corcho.glb`, `tocadiscos.glb`, `bateria.glb`, `sofa.glb`.
- Yo me encargo después de limpiarlos, separar el péndulo del metrónomo, hornear la luz y comprimirlos en Blender.
- **Licencia:** revisa que tu plan de Tripo y Meshy permita **uso comercial y redistribución**, porque los modelos irán en un repositorio público. Si lo permite, los publicaremos con licencia CC-BY, aparte del código.

## Modelos gratuitos con licencia libre (búsqueda del 2026-11-16)

**Fuente principal: [Poly Haven](https://polyhaven.com/models)**, con 522 modelos y **todo en CC0**: se puede usar para cualquier fin, también comercial, sin atribución obligatoria. Son escaneos de calidad, se descargan en GLB/glTF y Blender, y se procesan igual que los nuestros (`scripts/modelos/procesar.sh`). Candidatos para el sótano de estudio indie:

| Para qué | Modelos de Poly Haven |
|---|---|
| Más asientos | `Sofa_01`, `sofa_02`, `sofa_03`, `mid_century_lounge_chair`, `ArmChair_01`, `Ottoman_01`, `wooden_stool_01`, `bar_chair_round_01` |
| Luces | `hanging_industrial_lamp`, `caged_hanging_light`, `industrial_wall_lamp`, `industrial_caged_sconce`, `lightbulb_01`, `pull_chain_light_socket`, `desk_lamp_arm_01` |
| Música y electrónica | `Ukulele_01`, `boombox`, `cassette_player`, `portable_cassette_player`, `Television_01`, **`vintage_radio_transceiver`** (para la radio de **Ajustes**) |
| Estantes y almacenamiento | `steel_frame_shelves_01`, `wooden_bookshelf_worn`, `wooden_display_shelves_01`, `vintage_cabinet_01`, `cardboard_box_01`, `wooden_crate_01`, `plastic_crate_01` |
| Cuadros y decoración | `hanging_picture_frame_01`, `hanging_picture_frame_02`, `hanging_picture_frame_03`, `fancy_picture_frame_01`, `standing_picture_frame_01`, `potted_plant_01`, `potted_plant_02`, `potted_plant_04`, `wall_clock` |
| Mesas | `industrial_coffee_table`, `coffee_table_round_01`, `side_table_01` |
| Tuberías y cables | `modular_pipes`, `modular_electric_cables` |

**Lo que Poly Haven no tiene:** guitarras eléctricas, micrófonos, amplificadores extra ni espuma acústica.
- En OpenGameArt hay una [guitarra eléctrica en CC0](https://opengameart.org/content/electric-guitar). Hay que revisar el archivo antes de usarla.
- El resto se genera con IA, como los otros modelos, o se modela simple en Blender. La espuma acústica, por ejemplo, ya está hecha con figuras simples en el boceto.
- **No usar** los modelos «gratis» de CGTrader: su licencia no es libre y exige revisión caso por caso.

**Descargas:** pendientes de tu permiso.

## Modelos que faltan para igualar la referencia (prompts, 2026-11-16)

Para que no quede ningún objeto de relleno (ver `docs/concepto-sotano.md`, «Concepto definitivo»). Usa el mismo **bloque de estilo** de arriba, pero cambia `warm vintage 1970s basement feeling` por **`warm amber-lit indie studio basement feeling`**.

| # | Archivo | Para qué | Prompt para Gemini (+ bloque de estilo) |
|---|---|---|---|
| 10 | `controlador-midi.glb` | Objeto de «Elige tus acordes» sobre la escalera | *A compact USB MIDI keyboard controller with 25 mini keys, 8 square drum pads and a few knobs, matte black body with wooden side cheeks, slightly worn.* |
| 11 | `caja-ritmos.glb` | Objeto de «Pon un ritmo» sobre la escalera | *A vintage drum machine with a grid of 16 colored step buttons, small knobs and a tiny display, brushed metal and black plastic, slightly worn.* |
| 12 | `computadora-estudio.glb` | Rincón de «Elige tus acordes»: donde se abre la pantalla de trabajo | *A home recording desk setup: one desktop computer monitor, a computer keyboard and mouse, and two small studio monitor speakers on a simple wooden desk with metal legs.* |
| 13 | `audifonos.glb` | Detalle sobre la escalera y el escritorio | *Closed-back studio headphones with a coiled cable, black with worn leather ear pads.* |
| 14 | `microfono.glb` | Detalle junto a la batería | *A large-diaphragm studio condenser microphone with a round pop filter on a black boom stand.* |
| 15 | `guitarra-electrica.glb` | Apoyada en la pared y en un soporte | *A vintage solid-body electric guitar with a sunburst finish, cream pickguard and rosewood fretboard, standing on a simple guitar stand.* |
| 16 | `bajo-electrico.glb` | Apoyado en la pared | *A vintage electric bass guitar with a natural wood finish and a black pickguard, leaning slightly.* |
| 17 | `estante-vinilos.glb` | Rincón de «Encuentra el ánimo» y del fondo | *A low wooden shelf unit full of vinyl records in colorful worn sleeves, with a few records leaning on top.* |
| 18 | `lampara-pie.glb` | Ambiente (como la de la referencia) | *A vintage floor lamp with a brass pole and a fabric drum lampshade, warm light.* |

Mismo flujo: GLB a `modelos3d/` y luego `scripts/modelos/procesar.sh`. Con `controlador-midi` y `caja-ritmos` se reemplazan el teclado recortado y la batería en miniatura que hoy están sobre la escalera.

## Modelos del autor recibidos el 2026-11-16 (procesados)

Mismo proceso: escala real, reducción con horneado de normales y WebP y meshopt con texturas de 1024 px. Están en `assets/modelos/`.

| Archivo | Original | Triángulos antes | Peso final | Dónde está en el boceto |
|---|---|---|---|---|
| controlador-midi.glb | midi vintage.glb | 333 536 | 0,7 MB | Escalera, estación 01 (reemplaza al teclado recortado) |
| caja-ritmos.glb | machine drum.glb | 140 256 | 0,9 MB | Escalera, estación 05 (reemplaza a la batería en miniatura) |
| computadora-estudio.glb | setup pc.glb | 369 372 | 1,0 MB | Rincón de «Elige tus acordes» (reemplaza escritorio, TV y laptop) |
| audifonos.glb | headphones.glb | 1 460 574 | 0,8 MB | Escalera (junto al controlador) y escritorio |
| microfono.glb | microfono.glb | 968 900 | 1,4 MB | Rincón de la batería |
| guitarra-electrica.glb / -2.glb | guitarra1/2.glb | 456 424 / 468 816 | 1,1 MB c/u | Pared izquierda y pared del fondo |
| bajo-electrico.glb | bajo.glb | 350 402 | 1,3 MB | Pared izquierda |
| estante-vinilos.glb | estante1.glb | 1 002 060 | 1,2 MB | Fondo, junto al sofá |
| lampara-pie.glb | lampara.glb | 179 038 | 0,6 MB | Escritorio y rincones (tres veces) |

**Lista completa:** ya no falta ningún modelo de la lista de prompts.

## El escenario horneado (2026-11-16)

El sótano que carga la app **no se arma en el navegador**: se construye en Blender a partir de los modelos de `assets/modelos/` y sale ya con la luz horneada. El boceto (`boceto/`) no interviene.

```
powershell -File scripts/escenario/hornear.ps1           # montar, revisar solapes, hornear y exportar
powershell -File scripts/escenario/hornear.ps1 -Vistas   # además, un render por cada pose de cámara
```

Qué hace `scripts/escenario/construir.py`:
1. **Monta el cuarto** (paredes, techo con la abertura, vigas, tuberías y la escalera de caracol) y **coloca cada modelo** con su posición escrita en el propio guion. Las texturas de ladrillo, cemento, madera y alfombra se generan ahí mismo.
2. **Revisa los solapes** antes de seguir: cada objeto de la escalera debe caber dentro de su escalón, ningún objeto puede atravesar a otro ni salirse del cuarto, y Don Tempo debe tener sitio libre en cada estación y en cada rincón. Si algo falla, lo dice por su nombre y no se hornea.
3. **Hornea la luz** con Cycles (claraboya, lámparas de pie, colgantes y apliques) y la guarda en los vértices de cada malla. En la app no hay ninguna luz en tiempo real.
4. **Exporta** `assets/escenario/sotano-inicio.glb` (cuarto, escalera, objetos de las estaciones y radio: la primera vista) y `assets/escenario/sotano-cuarto.glb` (el resto), comprimidos con gltfpack, y escribe `app/src/basement/escenario.json` con las poses de cámara, los puntos de las etiquetas y los sitios de Don Tempo.

Para mover o añadir un objeto se edita su línea en `construir.py` y se vuelve a ejecutar; la app toma las posiciones de `escenario.json`, así que no hay que tocar su código.
### Segunda ronda (2026-11-16)

- **Modelos nuevos de Poly Haven (CC0)**, con permiso del autor: `lightbulb_01` y `pull_chain_light_socket` (las bombillas colgantes), `throw_pillows_01`, `vintage_suitcase`, `alarm_clock_01` y `vintage_video_camera`. Se bajan y empaquetan con `scripts/modelos/descargar-ph.ps1 <nombre>…` (texturas de 1k, gltfpack).
- **Recorrido de la cámara revisado:** `construir.py` recorre las mismas rutas que vuela la app (parada a parada, parada a rincón y rincón a primer plano) y falla el horneado (`CAMARA …`) si alguna pasa a menos de 55 cm de una lámpara, a menos de 14 cm de un mueble, o roza la escalera o una pared. Para cada rincón elige el punto de control de la curva que lo evita todo y lo escribe en `escenario.json` (`vias`); `Rig.tsx` lo usa tal cual.

### Tercera ronda (2026-11-17)

- **Piso:** parquet en espiga, textura `herringbone_parquet` de Poly Haven (CC0), en `assets/texturas/`.
- **Verde:** `planter_box_01` con `fern_02` y `calathea_orbifolia_01` (CC0). Estos dos modelos son conjuntos de varias plantas; `construir.py` saca una sola con `put("fern_02#1", …)`.
- **Pósters:** 14 hojas en las paredes; la app dibuja cada una con un diseño inventado (`app/src/basement/textures.ts`).

### Modelos que faltan tras el hito 5 (2026-11-17)

No hay modelo libre para estas dos cosas, y no se improvisan con figuras simples (regla 3). Prompts para generarlos, con el mismo bloque de estilo que los demás:

1. **Sábana sobre un objeto** (tapa las estaciones 03, 04 y 05 hasta que existan): *A dusty off-white cotton dust sheet draped over a waist-high boxy object, soft natural folds reaching the floor, slightly yellowed with age.* Harían falta dos tamaños: uno bajo y ancho (tocadiscos, caja de ritmos) y uno alto y plano (tablero de corcho).
2. **Planta colgante:** *A hanging macrame plant holder with a terracotta pot and a long trailing pothos plant, vines hanging down about one metre.* Y una variante de pared: *A trailing ivy plant in a small wall-mounted wooden planter, vines hanging down.*

## Modelos añadidos el 2026-11-18

El autor los bajó para llenar más el sótano. Los originales están en `modelos3d/` (fuera de Git) y se procesaron con `scripts/modelos/procesar.sh`.

| Archivo recibido | Nombre final | Tamaño real (alto) | Peso | Dónde va |
|---|---|---|---|---|
| refri.glb | refri.glb | 1,40 m | 0,8 MB | Fondo a la izquierda, entre el ampli pequeño y la lámpara; se ve entera desde la escalera |
| estante.glb | estante-rustico.glb | 1,16 m | 0,4 MB | Pared derecha, en la esquina detrás del sofá, con una plantita encima |
| lampara2.glb | lampara-tripode.glb | 1,55 m | 0,8 MB | Lado izquierdo, entre los vinilos y el escritorio, con su luz horneada |
| guitarra3.glb | ampli-con-guitarra.glb | 1,17 m (al 94 %) | 2,5 MB | Pared derecha, entre la mesa de la tele y el estante rústico, donde estaba la planta de piso (que se quitó). Al principio iba delante de la nevera y la tapaba (corregido el 2026-11-18) |
| guitarra4.glb | guitarra-acustica.glb | 1,02 m | 0,9 MB | Pared del fondo, apoyada junto a la guitarra 2 |
| guitarra5.glb | guitarra-electrica-3.glb | 0,98 m | 1,2 MB | Pared izquierda, apoyada entre la guitarra 1 y los vinilos |

Para hacer sitio al ampli, la mesa redonda de la sala (con su tocadiscos y su lámpara colgante) se corrió 32 cm a la izquierda, y la mesa de la pared derecha avanzó medio metro hacia el frente, con la tele en su extremo delantero, el portátil y el despertador al fondo, el cajón de la enciclopedia corrido detrás de ella y el taburete junto a la jardinera del corcho. Así, desde la escalera, nada tapa el ampli.

### Cómo probar cambios sin hornear cada vez

El horneado tarda unos 11 minutos. Para mover cosas no hace falta hornear en cada intento:
1. `construir.py <modelos> <salida> revisar planta` (unos 10 s): solapes, objetos fuera del cuarto, recorrido de la cámara y `planta.json` con la huella de cada objeto.
2. `construir.py <modelos> <salida> vistas solo=home,corner-4` (unos 25 s): renders rápidos sin hornear desde las cámaras que se pidan, para ver si algo tapa a algo.
3. Cuando todo cuadra, `hornear.ps1` una sola vez. El horneado deja dos núcleos libres y corre con prioridad baja, para que el equipo siga usable.
