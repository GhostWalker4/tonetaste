# ToneToste — Decisiones de producto (entrevista del 2026-11-15)

> «ToneToste» es un nombre de trabajo; el definitivo se elige con `/replica-brand` antes de publicar.

## Visión
App gratuita y de código abierto para músicos principiantes e intermedios con un teclado MIDI, que elimina el bloqueo creativo al componer: cuando una canción se estanca, la app propone por dónde seguir y explica por qué funciona.

## Problemas que resuelve (del uso real del autor)
- ChordieApp es externa al DAW: hay que salir de Ableton y se olvidan los acordes que gustaron (terminaban en un bloc de notas).
- Chordbutter: rústica y con acordes bloqueados (novenas como m9).
- Scaler 2: interfaz amontonada, solo en inglés, funciones difíciles de descubrir.

## Decisiones

| Tema | Decisión |
|---|---|
| Plataforma | Web primero (React). Después, plugin VST3/AU/CLAP con JUCE 8 y su interfaz WebView, reutilizando la misma interfaz y el mismo motor. |
| Experiencia central | Tres flujos conectados: ánimo → modo y tónica → explorar acordes → continuar la progresión. |
| Motor de sugerencias | Teoría con explicación (reglas propias) + ranking estadístico a partir de datos reales. |
| Datos | Datasets de Spotify en Kaggle (de la tesis) para relacionar tonalidad y modo con el ánimo (valencia y energía), y un dataset de acordes (Chordonomicon, McGill Billboard u otro) para las progresiones. **Licencias verificadas el 2026-11-15:** [Spotify Tracks (maharshipandya)](https://www.kaggle.com/datasets/maharshipandya/-spotify-tracks-dataset) es **ODbL** (atribución y compartir igual la base derivada); [Spotify Global Music 2009–2025 (wardabilal)](https://www.kaggle.com/datasets/wardabilal/spotify-global-music-dataset-20092025) y [Spotify Tracks Audio Features (saichaitanyareddyai)](https://www.kaggle.com/datasets/saichaitanyareddyai/spotify-tracks-dataset-audio-features) son **CC0**. Como los datos vienen originalmente de la API de Spotify, **solo se publican estadísticas agregadas**, nunca los CSV, con atribución a las tres fuentes. Al reconstruir el dataset, el Camelot de las menores se recalcula bien (ver `docs/tesis-evaluacion.md`). |
| Explicación visual | Animaciones interactivas dentro de la app (rueda de quintas, teclado y audio sincronizados) + videos generados con Manim para el README y las redes. Se descarta open-higgsfield (generar cuesta dinero, no tiene licencia y comete errores musicales). |
| Idioma | Bilingüe (español e inglés) desde el inicio; el código y los commits en inglés; README en los dos idiomas. |
| Notación | **Solo anglosajona (C, D, E; Cmaj7)**, decidido el 2026-11-16. Reemplaza al selector entre latina y anglosajona. |
| Sonido | Sonido propio dentro de la app (Tone.js). El MIDI out en vivo y el arrastre al DAW quedan para la fase del plugin. |
| Exportar MIDI | **Exportación .mid simple desde la v0.1** (decidido el 2026-11-15): descargar la progresión o el proyecto como archivo MIDI para Ableton, a 120 BPM por defecto. Es poco trabajo en la web y la categoría lo valora mucho (97 elogios en reseñas). |
| Capturar ideas | Historial automático, favoritos con un toque y proyectos organizados por canción y sección. |
| Guardado | Local, sin cuentas (IndexedDB), con exportación e importación de proyectos como archivo. |
| Técnicas cromáticas v1 | Intercambio modal y dominantes secundarias. Más adelante: mediantes cromáticas y sustitución tritonal. |
| Modos | Los 7 modos griegos, cada uno con su ánimo, su nota característica y ejemplos. |
| Acordes | Tríadas, séptimas, novenas (maj9, m9, 9), **oncenas, treceavas y 6/9** (añadidas el 2026-11-16), sus2, sus4, add9 e inversiones. Todo desbloqueado. Los voicings sin fundamental, en la v0.2. |
| Ánimo y modos | Los modos se presentan como **tendencias o colores emocionales, no como reglas**: en los datos de la tesis, la valencia de las canciones mayores (0.529) y menores (0.531) es casi igual. El ánimo se combina siempre con tempo y energía. |
| Ánimo | Mapa 2D de valencia y energía, muy animado y juguetón (inspiración: la sensación de los menús de N64), guiado por objetos y no por texto. |
| 3D y navegación | **«El Sótano»** (2026-11-15, reemplaza a lo anterior): un sótano o garaje en 3D, amplio y acogedor. El menú principal baja por la escalera con scroll o flechas y se detiene en cada estación (teclado y amplificador, corcho, tocadiscos, batería, grabadora, estante de casetes). Al hacer clic, la cámara se acerca y aparece un panel de trabajo claro en 2D. Los submenús son carruseles 3D (casetes, vinilos). Habrá un modo ligero sin 3D. Detalle en `docs/concepto-sotano.md`. |
| Estilo visual | **Vintage cálido realista**: madera gastada, tela, metal con remaches, latón, luz ámbar, polvo en los rayos de luz. Iluminación horneada en Blender. Reemplaza a «arcilla suave». |
| Mascota | **Metrónomo antiguo de madera**, habitante del sótano. Habla moviendo el péndulo y con un globo de texto. Aparece en explicaciones, tutoriales y cuando el usuario se bloquea. **Personalidad (2026-11-15): cínico, pero el mejor profesor**; el sarcasmo nunca apunta al usuario. **Sin modo serio (2026-11-17):** un solo carácter, siempre el mismo. Se llama **Don Tempo** (2026-11-16) y lleva sombrero de mago. Ver `docs/metronomo.md`. |
| Motor de teoría: contrato | `docs/especificacion-musical.md` (borrador del 2026-11-15, pendiente de validar): vocabulario, reglas de detección y desempate, tonalidad en dos pasos (escala madre + centro), sugerencias en tres niveles y casos de prueba. |
| Cursor | Flecha propia inspirada en la de Bryan Garage: sigue al mouse con inercia, se inclina hacia donde se mueve y se estira con la velocidad. Ver `docs/concepto-sotano.md`. |
| Alcance v0.1 | **Aprobado el 2026-11-15** (ver `docs/estaciones.md`): casa con escalera de caracol, estación de acordes (teclado y amplificador) y estación de proyectos (casetes) completas; corcho, tocadiscos y batería tapados con sábanas; piano roll descartado. |
| Quién construye | **Fable**, si alcanzan sus créditos, siguiendo `docs/brief-fable.md`. |
| Stack | React, Vite, TypeScript, **Tailwind + shadcn/ui** (añadidos el 2026-11-15), componentes sueltos de cojeev-ui, React Three Fiber, Framer Motion, Tone.js y Web MIDI API. Pruebas de extremo a extremo con Playwright. |
| Herramientas de agente | impeccable (diseño, crítica y auditoría; instalado en el proyecto) y earshot (escuchar y crear sonidos; MCP del proyecto). ui-ux-pro-max solo una vez, al definir el sistema de diseño. |
| Motor de teoría | Propio, sobre Tonal.js, publicado como paquete npm aparte. |
| Sin MIDI | Teclado del computador y piano en pantalla. El micrófono queda para el futuro. |
| Licencia | Motor con MIT; app y plugin con GPLv3/AGPLv3 (compatibles con JUCE). |
| Ingresos | Donaciones voluntarias (GitHub Sponsors y Ko-fi). Todas las funciones gratis. |
| Repositorio | Privado hasta la v0.1; luego lanzamiento con demo, GIFs y videos (Reddit, HN, Product Hunt). |
| Roles | El autor dirige, valida la teoría, prueba con su MIDI y crea el arte 3D; Claude programa, prueba y documenta. |

## Hoja de ruta
- **v0.1** — Explorador + rueda de quintas: detección de acordes (MIDI o teclado), tónica siempre visible, modo, acordes compatibles con explicación, celdas de progresión, favoritos e historial, y **exportación .mid**.
- **v0.2** — Continuar la progresión: sugerir el siguiente acorde (seguro, arriesgado o fuera de la tonalidad). Además, **pasar de una sección a otra** (estrofa → pre-coro → coro) y **variar una sección repetida** (inversiones, sustituciones dentro de la tonalidad, acordes de paso) para que la estrofa 2 no sea un copia y pega de la 1. Viene del bloqueo real del autor. **Idea del autor (2026-11-16): «Empieza a crear»**, un mini DAW de dos carriles (acordes y notas sueltas) dentro de «Elige tus acordes», como modo aparte y ordenado (ver `docs/concepto-sotano.md`).
- **v0.3** — Mapa de ánimo 2D animado (estación del tocadiscos).
- **v0.4 (propuesta)** — Estación de batería: secuenciador por pasos en 4/4 con estilos listos («four on the floor», boom bap, reguetón, balada), ritmos euclidianos dibujados como círculos y polígonos, y exportación .mid a Ableton. Pensado para quien empieza en la producción.
- **Después** — Bajo automático, piano roll de melodías, plugin JUCE (VST3/AU/CLAP), MIDI out y arrastre al DAW, más técnicas cromáticas, micrófono.

## Siguiente paso
Investigación cerrada salvo detalles (ver `docs/tareas-investigacion.md`). Lo siguiente, cuando el autor dé el visto bueno, es construir la v0.1.

- **2026-11-17 · Sonido de interfaz:** sonidos cortos del banco de earshot y ambiente generado por script; todo se apaga con un botón visible y la preferencia se guarda en el navegador. Don Tempo: cada frase se parte en «útil» y «comentario» para que la explicación vaya siempre primero.
- **2026-11-17 · Sin sonidos de interfaz:** el autor quita el ambiente del sótano, los efectos de los botones y el tic del péndulo (no le gustaron). La app solo suena con notas musicales: el piano. Desaparece también el botón «Sonido», que solo controlaba eso.
- **2026-11-17 · Sin modo serio:** el autor lo quita. Confundía («¿qué es el modo serio?») y era una opción más para el principiante. Don Tempo tiene un solo carácter y siempre dice la frase útil seguida del comentario. Menos opciones, mejor.
- **2026-11-17 · Esqueleto de «Elige tus acordes»:** columnas izquierda y derecha, diapasón y rueda al centro, piano en relieve y cinta abajo; buscador en la barra; la derecha solo con recomendados y sus versiones de color; arpegio con pasos silenciables que entra al siguiente compás sobre la cinta. Detalle en `docs/diseno/layout-acordes.md`.
- **2026-11-23 · Cierre del proyecto (entrevista con el autor):** ToneToste se queda en lo que quita el bloqueo creativo, sin llegar a DAW. Lo que viene después (melodía, mezcla, sonido propio) se hace en el DAW o con el instrumento.
  - **Alcance final:** solo «Elige tus acordes» y «Guarda tus canciones». Sin piano roll. Las estaciones Estructura, Ánimo y Ritmos se quitan.
  - **Arpegios guardados:** un patrón por parte de la canción (8 pasos, mudos y octava), guardado con el botón «Guardar arpegio».
    - Cada casilla de la cinta tiene un interruptor que decide si el arpegio suena sobre ese acorde. Así se puede hacer, por ejemplo, un arreglo solo en la segunda mitad del coro.
    - El arpegio suena con la cinta, sale como segunda pista en el .mid, se recupera al abrir la parte y se puede borrar.
    - En el piano, el botón va en el hueco junto a «Al azar». En la guitarra sustituye a «Añadir a la cinta».
    - Boceto aprobado el 2026-11-23: el mismo botón dice «Quitar arpegio» cuando el arpegio en pantalla es el guardado, sin cambios. Las lucecitas de la cinta solo aparecen en las partes con arpegio y se encienden todas al guardarlo por primera vez. Una parte con arpegio lleva un ♪ en su pestaña.
  - **Piano:** se queda en 5 octavas (C2–B6). La octava se elige de 2 a 6.
  - **Pedal:** el interruptor «Pedal» sale de la cuña. El pedal físico sigue alargando el sonido.
  - **Sótano:** el modelo 3D no cambia. El recorrido baja solo a las dos estaciones y la parte baja de la escalera queda como fondo, sin etiquetas.
  - **Pulido:**
    - letras del teclado del PC legibles;
    - el ♭ que roza el aro de las lámparas;
    - pruebas estables con el PC cargado;
    - revisión de todas las pantallas con el juez visual.
  - **Publicación:**
    - README en español e inglés, con capturas y un GIF;
    - despliegue web (GitHub Pages);
    - limpieza del repositorio (el .ipa, el .exe, la inspiración y los repos clonados ya están en .gitignore y nunca se subieron);
    - LICENSE (MIT para el motor, GPLv3 para la app) y créditos.
  - **Orden de trabajo:** arpegios → sótano → pulido → publicación. Cada bloque termina con pruebas en verde, boceto aprobado si hay cambio visual y revisión del autor.
- **2026-12-05 · Pruebas del autor y últimos pedidos antes de publicar:**
  - **Fallo de octava en la cinta, corregido:** al reproducir, los últimos acordes subían una octava; al pulsar su celda sonaban bien. Ahora la cinta conduce las voces sin salirse del registro de cada acorde (especificación, §11.6).
  - **Octava del arpegio, corregida:** «octava 4» sonaba en la 5 y la 6. Ahora las notas se apilan juntas desde la octava elegida (§11.7).
  - **Pedidos con boceto pendiente de aprobación** (`docs/diseno/capturas-2026-12-05/`):
    - desplegable «Mis arpegios», con los arpegios guardados en la tonalidad actual (cambiar de tonalidad los oculta);
    - icono de bucle junto al interruptor de la cinta;
    - cuña con botones dorados en «Guarda tus canciones», para ir y volver entre las dos pantallas.
  - **Sin internet:** la app tiene que funcionar sin conexión. Hace falta servir las fuentes y las muestras del piano desde la propia app e instalarla como app web (PWA).
  - **Nombre propuesto:** «Tonetaste», por confirmar.
- **2026-12-05 (tarde) · Preparar el lanzamiento:**
  - **Nombre: Tonetaste.** La base de datos local pasa a llamarse `tonetaste`. Las canciones guardadas con el nombre anterior eran de prueba.
  - **Solo modo ligero.** Con dos estaciones, la escalera 3D tiene poco que recorrer. La app arranca en la ilustración del sótano y no descarga el 3D. El código del sótano 3D se queda en `app/src/basement/` por si algún día hay más estaciones.
  - **Sin pestañas en la cabecera.** Se va de una pantalla a otra con los botones dorados de las cuñas. El nombre de la app vuelve al inicio.
  - **Bocetos aprobados**, con dos matices: el icono de bucle va pegado a su interruptor y la cuña de canciones va dentro de la pantalla.
  - **Botones sin líneas:** bajo cada pieza 9-slice va la misma imagen estirada, para que las costuras no dejen ver el fondo.
  - **Sin internet:** las fuentes y las 17 muestras del piano van dentro de la app. Un service worker guarda todo (unos 4,6 MB) tras la primera visita, y la app se puede instalar (PWA).
  - **Publicación:**
    - repositorio público con historia nueva, preparado con `scripts/publicar.ps1`;
    - quedan fuera las herramientas de IA, el primer boceto y las capturas de trabajo;
    - GitHub Pages con `.github/workflows/pages.yml`.
- **2026-12-05 (noche) · Latencia del teclado MIDI:**
  - El retraso al tocar venía de Tone.js: por defecto programa cada nota 100 ms en el futuro (`lookAhead`). Las notas en vivo ahora suenan con `immediate()`, sin esa espera. La cinta y el arpegio siguen con `now()`, porque se programan de antemano.
  - Lo que queda: unos 10 ms del audio del navegador (WASAPI compartido en Windows; el navegador no puede usar ASIO) y unos 14 ms de silencio al principio de cada muestra del piano.
  - El render de la sala y de cada estación se hace en Blender con `construir.py fijas`. Los pósters y el letrero de neón salen de la app con `scripts/escenario/carteles.mjs`.
- **2026-12-05 (noche) · Inicio de cinco tiras y arreglos aprobados:**
  - **Inicio:** la ilustración pixelada se sustituye por un render de Blender de la sala, oscurecido, con cinco tiras verticales delante, una por estación. Solo la 01 y la 02 abren pantalla; las otras tres se ven dormidas, en gris.
  - **Las tiras:** cada una lleva un primer plano del objeto, renderizado con una focal larga y algo más ancho que la tira. Al pasar el puntero, la tira crece y la foto se desplaza muy despacio de lado a lado; con `prefers-reduced-motion`, la foto queda quieta.
  - **Escalera:** en los renders va sin pasamanos ni balaustres, que estorbaban (decisión del autor).
  - **Arreglos aprobados:**
    - los cuatro lados del marco con el mismo tono;
    - el cuero sin costura;
    - la cinta sin surcos;
    - la ventana de bobinas con las esquinas transparentes;
    - las bobinas con el borde nítido.
  - **Bobinas:** giran al reproducir y también al mover la cinta con la rueda del ratón.
  - **Latencia:** se recorta el casi-silencio del principio de cada muestra del piano (entre 5 y 13 ms).
- **2026-12-05 (noche, 2) · Cinta grande, arpegio y fotos del inicio:**
  - **Cinta más grande** (boceto aprobado): ventana de 160 px, bobinas de 96 px y fichas de 72 × 112. La última ficha se desvanece bajo la bobina derecha.
  - **Ventana de la cinta:** se borraron de la pieza la bobina pintada y el panel más claro que quedaba detrás de cada bobina; se veía como un rectángulo opaco junto a la rueda.
  - **Nombres largos en las fichas:** un acorde con bajo pone el bajo en una segunda línea («Cmaj7» y debajo «/B»); los nombres de cinco letras o más van con letra más pequeña. Antes se cortaban («Cma…»).
  - **Arpegio:** la nota más grave de cada acorde cae a menos de media octava del Do de la octava elegida (de Fa♯3 a Fa4 con la octava 4). Antes siempre iba por encima de ese Do, así que un bajo en Si subía casi una octava: Cmaj7/B llegaba a Sol6. Efecto: los acordes con bajo de Fa♯ a Si (G, Am, Bm…) suenan una octava más abajo que antes.
  - **Fotos del inicio:** los primeros planos pasan a 1320 × 2200 (proporción 0,6), más anchos que cualquier tira, así que siempre la cubren. En pantallas bajas, como la de 19″ del autor, la foto era más estrecha que la tira y dejaba franjas oscuras a los lados.
  - **Paneo:** la foto se mueve como mucho lo que le sobra a cada lado. Antes se pasaba, y su borde entraba en la tira como una línea oscura que parpadeaba junto al marco.
- **2026-12-05 (noche, 3) · Bocetos aprobados: inicio, créditos, estación 2 y nombre de la 03:**
  - **Inicio sin scroll:** las cinco tiras se reparten todo el ancho y el alto que deja la cabecera, en cualquier pantalla de ordenador (probado en 2560×1440, 1920×1080 y 1280×600). En móvil, debajo de 900 px, las tiras siguen bajando con scroll.
  - **Créditos:** salen del pie del inicio y pasan a un icono de pergamino junto al idioma, en la cabecera de todas las pantallas. Al pasar el ratón dice «Créditos y licencias»; al hacer clic se abre una ventanita, que se cierra con Escape, con la × o con un clic fuera.
  - **«Guarda tus canciones»** usa los materiales de «Elige tus acordes»:
    - el fondo de nogal y la cuña sobre él;
    - el casete y los dos bloques en marcos de madera con cuero;
    - los acordes en fichas de papel como las de la cinta;
    - los botones con las piezas de la cinta.
  - **Estación 03:** pasa a llamarse «Une las partes» (en inglés, «Connect the parts»), porque armar la canción por partes ya se hace en la 01.
- **2026-12-05 (noche, 4) · Cuña, animación de entrada y casetes nuevos vacíos:**
  - **Cuña de «Guarda tus canciones»:** la pantalla se dibuja en el mismo escenario escalado que «Elige tus acordes», así que la cuña y los marcos tienen el mismo tamaño en las dos. Antes, en pantallas grandes, la de canciones se veía más delgada.
  - **Entrar en una estación:** la tira elegida crece y brilla, las demás se apagan de la más cercana a la más lejana y la sala se oscurece; después la pantalla de la estación aparece creciendo. Con `prefers-reduced-motion` se entra directamente.
  - **Casetes:** uno nuevo empieza con la cinta y todas las partes vacías. Al borrar un casete, sus acordes salen de la cinta; antes se quedaban y pasaban al casete siguiente. Al cambiar de casete, la cinta muestra el del casete nuevo.
  - **Estación 2:**
    - se igualó el tono de los cuatro lados del marco del casete (`marco-nogal.webp`);
    - «Borrar casete» desactivado se lee bien: se apaga el cuero, no las letras.
  - **Paneo del inicio:** vuelve a ser una animación de `transform`, que corre en el compositor (la propiedad animada con `@property` se calculaba en cada fotograma en el hilo principal).

- **2026-12-05 (noche, 5) — Sonido de guitarra.**
  - ~~El interruptor cambia también el sonido~~ → cambiado el mismo día (noche, 6): por defecto suena siempre el piano y el interruptor solo cambia lo que se ve.
  - Muestras: guitarra acústica de acero de los Musical Instrument Samples de la Universidad de Iowa, en la edición de `nbrosowsky/tonejs-instruments` (CC BY 3.0). Se eligieron frente a otros bancos porque cubren todo el rango de la guitarra (E2–D5) con notas sueltas limpias y su licencia está clara.
  - Se guardan 13 notas (una cada tercera menor), recortadas a 4,5 s con desvanecido, en mono a 112 kbps: 796 KB en `app/public/audio/guitarra`. Se comprobó la altura de cada nota con un análisis de frecuencia (todas dentro de ±0,05 semitonos).
  - El rasgueo de la guitarra es más lento que el del piano (28 ms entre cuerdas frente a 12 ms). Mientras la guitarra carga, suena el piano.

- **2026-12-05 (noche, 6) — Ajustes.** Botón con icono de deslizadores junto al de créditos (boceto `docs/diseno/bocetos-ajustes/`, aprobado). Se guardan en el navegador (`tonetaste.settings`):
  - **Sonido:** Piano (por defecto: suena aunque se mire el mástil, para tocar en una guitarra de verdad oyendo el piano), Guitarra, o El que muestre la estación 1.
  - **Volumen:** 0–100 %, 80 % por defecto.
  - **Animaciones:** Como el sistema (por defecto) o Reducidas, que equivale a `prefers-reduced-motion` en toda la app (clase `reducir` en `<html>`).
  - **Guía de Don Tempo:** abrirla sola la primera vez en cada estación (activado por defecto).
  - De paso, el desplegable de tonalidad se ensanchó para que quepa «Sin tonalidad» (se leía «Sin ton:»).
- **2026-12-05 (noche, 7) — Desplegables que se despliegan** (boceto `docs/diseno/bocetos-desplegables/`, aprobado). Los `select` de madera y latón abren una hoja de papel como «Mis arpegios» que baja desde el botón en 180 ms (`appearance: base-select`: Chrome y Edge; los demás navegadores muestran su lista). La lista de casetes sube, porque se abre hacia arriba. «Mis arpegios», Ajustes y Créditos se despliegan igual. Sin animación con movimiento reducido.
- **2026-12-05 (noche, 8) — La rueda ya no cambia D por D7.** Al pulsar otra vez el acorde que suena, salía D7: la variante de color D → D7 es una sugerencia y la rueda la colocaba en el sector de D. El sector del acorde que suena ya no recibe sugerencias; las variantes siguen en la lista de «Qué puede seguir».
- **2026-12-05 (noche, 9) — Foto de la estación 01.** Se recortó la franja oscura de arriba (el canto de un peldaño) de `app/public/inicio/estacion-1.webp`, manteniendo la proporción 0,6 (recorte de 130 px arriba y lo justo a los lados, reescalado a 1320×2200). Si se vuelve a renderizar con `construir.py fijas`, hay que subir el encuadre de esa cámara.
- **2026-12-05 (noche, 10) — Las frases largas de Don Tempo caben** (boceto `docs/diseno/bocetos-don-tempo/`, aprobado). La letra se achica de medio en medio píxel hasta que la frase entera cabe en el papel, nunca por debajo de 11 px. Antes el final se perdía bajo la esquina doblada (en inglés y, con la frase más larga, también en español).
- **2026-12-05 (noche, 11) — Versión portátil para Releases.** `npm run portable` (en `app/`) genera `app/release/Tonetaste-portable.zip`: una carpeta con `Tonetaste.html` (un solo archivo, ~10 MB, con el código, las imágenes, las fuentes y el sonido dentro), `LEEME.txt` en español e inglés y la licencia. Se abre con doble clic, sin instalar nada ni conexión. Probada como `file://` en Chromium: el MIDI funciona (los archivos locales cuentan como contexto seguro) y lo guardado se conserva tras recargar. Sin PWA en esta versión: quien quiera instalarla como app usa la web.
- **2026-12-05 (noche, 12) — Nombres largos en la cinta, en dos líneas** (boceto `docs/diseno/bocetos-cinta-nombres/`, aprobado; idea del autor). «Am(add9)» se cortaba en el borde de la ficha. Ahora un nombre de más de 5 letras deja la raíz con su «m» arriba, en el tamaño de siempre, y el resto debajo, más pequeño: Am sobre (add9), B♭ sobre add9, F♯m sobre 7♭5. La segunda línea tiene el mismo tamaño que el bajo de los acordes con barra. Los nombres cortos no cambian.
- **2026-12-05 (noche, 13) — Las estaciones ya no salen en blanco en el móvil.** Por debajo de 1000 px de ancho el marco dejaba de medir la altura de la ventana (regla pensada para las pantallas antiguas, que crecían hacia abajo), así que el escenario escalado medía 0 y la estación quedaba vacía. Ahora el marco de las pantallas fotográficas conserva la altura de la ventana. En un teléfono en horizontal se usa entera (pequeña); en vertical se estira hacia abajo y se lee mal: queda pendiente decidir qué hacer ahí.
- **Pruebas contra la web publicada:** `npx playwright test -c playwright.live.config.ts` (en `app/`) corre los mismos flujos contra GitHub Pages a través de un proxy local (`app/scripts/live-proxy.mjs`).
- **2026-12-06 — Teléfono en horizontal** (boceto `docs/diseno/bocetos-movil-horizontal/`, aprobado). La app sigue siendo para computador, pero en un teléfono girado se puede probar: la portada muestra las cinco tiras una al lado de otra con letras más pequeñas y una cabecera más baja (`@media (orientation: landscape) and (max-height: 500px)`), y las estaciones son el escenario de escritorio escalado (se amplía con dos dedos). Las reglas para pantallas estrechas, que hacían crecer las pantallas hacia abajo, quedan solo para el teléfono en vertical, que no se adapta (decisión del autor). Se tocan la rueda, los botones y el piano; arrastrar fichas no funciona con el dedo, pero están los botones de añadir.
  - **Sin modo oscuro del navegador:** `color-scheme: only dark` (en la etiqueta `meta` y en `:root`) para que Chrome en Android o Samsung Internet no repinten la página. Probado con el oscurecido forzado de Chromium: la app no cambia.
