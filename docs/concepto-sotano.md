# Concepto visual: «El Sótano»

Definido el 2026-11-15. **Reemplaza al estilo «arcilla suave»** de la entrevista inicial.

## ⭐ Concepto definitivo (2026-11-16): la escalera con los objetos

> **Esta sección manda sobre todo lo que viene después.** Se descartan la casa en corte, el exterior (tierra, noche y árboles) y bajar *dentro* de la escalera. La referencia visual principal es **`inspiracion/referencias/sotano-escalera-referencia-calida.jpg`**: la versión cálida, aprobada el 2026-11-16, con bombillas colgantes y lámparas de mesa y de pie. **Hay que parecerse lo más posible a ella.** La primera versión, más verdosa, es `inspiracion/referencias/sotano-escalera-referencia.jpg`, una imagen que el autor considera «casi exactamente» su idea. **Hay que mantener su composición y su nivel de detalle, pero con una paleta más cálida:** ámbar y amarillo en lugar de verde.

**La escena.** Es un sótano de estudio indie con mucho detalle: paredes de ladrillo, tuberías en el techo y vigas de madera. Hay pósters de conciertos, un sofá, estanterías llenas de discos, un escritorio con un monitor y altavoces de estudio, una lámpara de pie, cables por el piso y guitarras apoyadas. **En el centro está la escalera de caracol de metal**, que sube hacia una abertura iluminada del techo.

**Los objetos sobre la escalera.** En distintos escalones hay un objeto que representa cada estación, a distintas alturas:

| Estación | Objeto sobre la escalera | Adónde lleva el clic (rincón del cuarto) |
|---|---|---|
| Elige tus acordes | Teclado MIDI | **El escritorio con la computadora**: ahí se abre la pantalla de trabajo |
| Guarda tus canciones | Pila de casetes | **La estantería del fondo**, con los discos y los casetes |
| Arma la canción | Tablero de corcho pequeño | **El corcho grande de la pared** |
| Encuentra el ánimo | Tocadiscos | **El rincón del sofá**, con el tocadiscos grande |
| Pon un ritmo | Caja de ritmos o tambor | **La batería** del rincón |
| Ajustes | La radio, con la etiqueta «⚙ Ajustes», al pie de la escalera; además, un botón ⚙ fijo arriba | Panel lateral de ajustes |

**La navegación:**
1. **Plano general («el inicio»):** se ve todo el cuarto con la escalera al centro. A la derecha, en tipografía serif grande, va el nombre de la estación, con una frase corta en mayúsculas debajo. A la derecha también hay una barra vertical de progreso con un marcador.
2. **Scroll o ← →:** la cámara **se acerca al objeto** de la siguiente estación sobre la escalera, sin perder el fondo amplio, como las calabazas de Halloween. El texto de la derecha cambia: dice qué hace esa estación.
3. **Clic en el objeto:** la cámara hace **un recorrido hasta su rincón del cuarto** (la computadora, la estantería…). Aparece el panel corto de introducción y, con «Empezar», la pantalla de trabajo a pantalla completa (ver «Pantallas de trabajo» abajo).
4. **Esc:** se vuelve a la escalera.

**Don Tempo está en todas las estaciones.** Salta de escalón en escalón hasta el objeto de la estación actual, con un salto con rebote. En los rincones aparece en un sitio natural: encima de la estantería, junto a la computadora o sobre el amplificador. Desde ahí explica qué hace cada cosa.

**El movimiento:** acercamientos y alejamientos suaves con **un pequeño rebote al llegar**; los títulos entran con rebote y las etiquetas aparecen con un pequeño pop. Hay chispas, como partículas de fuego, pero **pocas y discretas**. El cursor es la punta de flecha tipo brújula, ya aprobada.

**Nada de relleno.** Ningún objeto debe verse como placeholder: nada de libros hechos con cajas de colores, estanterías vacías, cuadros encimados ni figuras geométricas que imitan instrumentos. Si un objeto no tiene modelo real, se genera (Gemini, luego Tripo o Meshy, luego Blender) o se usa uno CC0. La lista está en `docs/modelos-3d.md`.

## La idea

Muchas bandas grandes empezaron en un sótano o un garaje: un lugar oscuro, viejo, algo polvoriento, que huele a amplificador y a madera, donde se invitaba a los amigos a tocar aunque no supieran. ToneToste recrea ese lugar: **un sótano en 3D, amplio y acogedor, donde todo está a disposición del músico** y donde las ideas pasan del instrumento a la canción.

## Decisiones

| Tema | Decisión |
|---|---|
| Acabado | **Vintage cálido con aire realista, pero sin exceso de detalle** (aclarado el 2026-11-15): formas simples y limpias, pocas texturas, materiales que se reconocen (madera, metal, tela, latón) y luz ámbar. Realismo estilizado, como los juegos indie modernos, no fotorrealismo. |
| La casa | Una casa con una **escalera en el centro**: una sube al piso de arriba y otra, **de caracol**, baja al sótano. El sótano es grande y espacioso. En la v0.1, la escalera que sube está tapada o cerrada con una cuerda. |
| Menú principal | **Actualizado el 2026-11-16 tras revisar el boceto v0** (bajar *dentro* de la escalera mareaba). Ahora: **1)** se ve la casa entera **en corte**, como una casa de muñecas, con el sótano abajo y la escalera de caracol en el centro; **2)** con el scroll, la cámara entra al sótano por el corte y **rodea la escalera desde afuera**, como la montaña de calabazas de Halloween, deteniéndose en cada estación (giros cortos de 36°, sin cambios bruscos); **3)** al hacer clic, la cámara **hace un recorrido** curvo hasta el objeto y aparece el panel. Postes de madera, bombillas y cajas pasan por delante para dar efecto parallax. |
| Submenús que llevan a lugares | Cada opción de un submenú **lleva la cámara a un rincón concreto del sótano** (una esquina, detrás de la escalera, junto a la pared), donde vive esa herramienta. Por ejemplo, dentro de «Acordes», «Rueda de quintas» lleva al amplificador y «Modos» al estante de vinilos. En la v0.1, pocos rincones (3 o 4) para no inflar el modelado. |
| Mascota | **Un metrónomo antiguo de madera** (elegido el 2026-11-15). Cuando quiere decir algo, **mueve el péndulo** y aparece un **globo de texto**. En reposo hace un tic lento y discreto; cuando una progresión suena bien, el péndulo se acelera contento; cuando detecta que te quedaste parado, ofrece ayuda. Falta definir su nombre y personalidad. |
| Regla de usabilidad | **El 3D es el escenario, no el obstáculo.** Al entrar en una estación, la cámara encuadra el objeto y aparece un panel de trabajo claro, con letra grande y controles en 2D. Mientras tocas, nada se mueve sin motivo. |

## Lo que tomamos de cada referencia

Se toman ideas, no diseños: no se copian imágenes, textos, fuentes ni código de esos sitios. Los análisis de skillui están en `inspiracion/` solo como consulta.

| Referencia | Lo que nos llevamos |
|---|---|
| [Halloween · Ferayna](https://halloween.ferayna.com/) | **El menú por scroll**: la cámara recorre un camino en espiral y se detiene en cada objeto (las calabazas). Cada parada muestra «01 / 09», un título corto y una frase con personalidad. Tiene una **barra de progreso vertical** a la derecha y un botón de sonido. → La escalera del sótano con sus estaciones. |
| [Lola Wilde](https://lolawilde.com/) | **El carrusel 3D de tarjetas inclinadas** con la del centro destacada, numeración «01 / 12», flechas y la indicación «arrastra para explorar, toca la del medio para reproducir». → Los submenús: casetes de tus proyectos, vinilos de los modos, cajas de ritmos. |
| [Bryan Garage](https://bryangarage.dev/showcase) | **Navegar con scroll o con ← →, clic para enfocar, clic para sonido**, tarjetas 3D sobre una línea de tiempo, textura de grano y letra monoespaciada. Los objetos responden al mouse. → Controles con teclado y mouse, y objetos que reaccionan al cursor. |
| [Le Garage Bar](https://www.le-garage-bar.fr/) | **Separadores de metal oxidado con tuercas** entre secciones, fondos de madera y el ambiente de bar viejo de rock. → Los paneles de trabajo se separan con barras de metal con remaches. |
| [Vintage Studio Tools · Dribbble](https://dribbble.com/shots/27689865-Vintage-Studio-Tools-for-Piano-Practice-macOS-App-Suite) | **Interfaz de estudio vintage**: madera oscura, VU-metros, perillas, brillo ámbar sobre fondo casi negro. Su paleta es casi negro, marrón rojizo, cuero, naranja óxido, beige papel, mostaza y un verde de piloto encendido. → La paleta y los controles de los paneles. |
| [MacMillan Studio](https://macmillan.studio/) | **Instalaciones interactivas físicas**: pantallas dentro de muebles y objetos reales, con tipografía grande y sobria. → Los paneles de trabajo «viven» dentro de objetos del sótano (la pantalla de una grabadora, el visor de un amplificador). |
| Music Pattern Generator (tu captura) | **Ritmos dibujados con figuras geométricas simples**: círculos de pasos, polígonos que unen los golpes y una aguja que gira; minimalista y legible. → La estación de batería: cada instrumento es un círculo y sus golpes forman una figura. |

## Las estaciones

> **Actualizado:** el análisis de necesidad y valor de cada estación, y el alcance de la v0.1, están en `docs/estaciones.md`. Allí se recomienda **quitar la grabadora/piano roll** y adelantar el corcho como la estación más diferenciadora (v0.2). La tabla de abajo es la versión original.

Con el scroll, la cámara baja la escalera y se detiene en cada una:

| # | Objeto en el sótano | Función | Submenú (carrusel) | Versión |
|---|---|---|---|---|
| 01 | **Teclado + amplificador** (la perilla del amplificador es la rueda de quintas) | Explorar acordes: qué tocas, en qué tonalidad estás y qué acordes combinan, con su explicación | Vinilos de los 7 modos | v0.1 |
| 02 | **Tablero de corcho** con hojas y chinchetas | Componer: celdas de progresión por sección (estrofa, coro, puente), transiciones y variaciones | Secciones de la canción | v0.1 (celdas) y v0.2 (transiciones y variaciones) |
| 03 | **Tocadiscos** y caja de vinilos | Ánimo: el mapa de valencia y energía, cada vinilo un estado de ánimo | Vinilos de ánimos | v0.3 |
| 04 | **Batería** | Ritmos: secuenciador por pasos en 4/4 con estilos listos («four on the floor», boom bap, reguetón, balada) y ritmos euclidianos | Estilos de ritmo | v0.4 (propuesto) |
| 05 | **Grabadora de cinta / piano roll** | Melodías: dibujar o tocar notas en un piano roll | — | más adelante |
| 06 | **Estante de casetes** | Proyectos: cada canción es un casete; exportar .mid a Ableton u otro DAW | Carrusel de casetes | v0.1 |

**Idea para las versiones:** las estaciones que aún no existen están **cubiertas con una sábana polvorienta**. Cuando sale la versión que las trae, la sábana se cae. El usuario ve que el sótano crece, y eso da ganas de volver.

## Interacciones

- **Scroll y ← →** para moverse entre estaciones; **Enter o clic** para entrar; **Esc** para volver a la escalera.
- **Los objetos reaccionan al mouse**: la bombilla se mece, las perillas giran un poco, el polvo se aparta del cursor.
- **Cursor propio** (v1: la flecha **gira sobre su punta con inercia** cuando la arrastras, se estira a lo largo de sí misma con la velocidad y crece sobre lo clicable; antes solo se inclinaba) (el que le gustó al autor en [Bryan Garage](https://bryangarage.dev/showcase), estudiado el 2026-11-15). Allí es una flecha SVG blanca con borde oscuro (se invierte en el tema claro) que reemplaza al cursor del sistema. **Sigue al mouse con un poco de inercia, se inclina en la dirección del movimiento y se estira con la velocidad** (efecto *squash and stretch*), y vuelve a su forma al detenerse. En los campos de texto vuelve el cursor normal. En ToneToste se programa desde cero (sin copiar su código), con estos ajustes:
  - Flecha color papel (#D1B79A) con borde casi negro (#060201).
  - Sobre un objeto interactivo, brillo ámbar.
  - Desactivado en pantallas táctiles y con «reducir movimiento»; en ese caso se usa el cursor del sistema.
- **Sonido de ambiente opcional** (zumbido de amplificador, crujido de madera) con un botón visible de silencio, como en Halloween. Los sonidos de interfaz se crean y se revisan con earshot.
- **Cada estación** muestra «01 / 06», un título y una frase con personalidad, en español o inglés.

## Cómo se construye sin que pese

- **Modelos**: de Tripo y Meshy, limpiados y reducidos en Blender (conectado por MCP), en formato GLB comprimido (Draco/Meshopt).
- **Iluminación horneada** en Blender: la luz cálida y las sombras se «pintan» en las texturas, así el navegador no tiene que calcularlas. Es el truco para que se vea realista y vaya fluido.
- **Carga por partes**: primero la escalera y la estación 01; el resto, mientras el usuario explora. Objetivo: la primera vista en menos de 3 segundos, con unos 5 a 10 MB en total.
- **Modo ligero** para equipos lentos y para quien tenga activado «reducir movimiento»: una ilustración fija del sótano con las mismas estaciones como botones. Debe funcionar completo sin el 3D.
- **Tecnología**: React Three Fiber (Three.js) con scroll controlado por la cámara; los paneles de trabajo, en React + Tailwind + shadcn/ui con estilo vintage.

## Pendiente de definir

- El habitante del sótano: qué personaje es.
- La paleta definitiva y las tipografías (con licencia libre), usando impeccable y, una vez, ui-ux-pro-max.
- Si la estación de batería entra antes que el mapa de ánimo.

## Pantallas de trabajo (decidido con el autor el 2026-11-16)

| Tema | Decisión |
|---|---|
| Entrada | Clic en la estación → **panel lateral corto de introducción** (qué hace, en una frase) con un botón **«Empezar»** → **pantalla de trabajo a pantalla completa**; el sótano se desvanece detrás. |
| Estética | **Vintage sobrio:** marco de madera, fondo casi negro y letras cálidas. Solo **uno o dos objetos con encanto** por pantalla (un vúmetro, una perilla de latón); todo lo demás, plano y limpio. **Nada de «cabina de avión».** |
| Acordes | **La rueda de quintas al centro**, con el acorde actual iluminado. **Las sugerencias se iluminan sobre la rueda** con el color de su nivel (verde «Seguro», ámbar «Con sabor», rojo «Arriesgado») y explican el porqué al pasar el mouse. Al lado, una lista corta de tres por nivel. Abajo, el teclado y la cinta de la canción, con ▶ y «Exportar .mid». |
| Mis canciones | **Carrusel de casetes arriba** y, abajo, **la hoja de la canción elegida**: secciones con sus acordes, favoritos, historial y «Exportar .mid». |
| Alcance de las maquetas | Primero las dos estaciones de la v0.1 (Acordes y Mis canciones); las tapadas, cuando les toque su versión. |
| Sonido del boceto | Piano de muestras **Salamander** (CC-BY, desde Tone.js) al hacer clic en los acordes, para validar las sugerencias de oído. |
| Nombres de las estaciones | **Con verbo:** «Elige tus acordes», «Guarda tus canciones», «Une las partes» (antes «Arma la canción», cambiado el 2026-12-05), «Encuentra el ánimo», «Pon un ritmo». El objeto va en pequeño. Los ajustes van en la radio, con la etiqueta «⚙ Ajustes». |
| Navegación | Resuelta con la imagen de referencia: ver «⭐ Concepto definitivo». |
| Modelos CC0 | Aprobada la descarga de Poly Haven: radio y electrónica, asientos, luces, cuadros, estantes y plantas (ver `docs/modelos-3d.md`). |

### Boceto de las pantallas (2026-11-16): `boceto/trabajo.js` y `boceto/trabajo.css`

Principio rector, en palabras del autor: **«intuitivo y amigable, que nadie se pierda; sencillo de usar, pero preciso y conciso»**. Cada pantalla responde a una sola pregunta y todo lo que se ve tiene una etiqueta en palabras.

**Elige tus acordes** (tres columnas y un pie):

| Zona | Qué hay | Por qué |
|---|---|---|
| Barra superior | **Tonalidad** (una lista de 24, por ejemplo «C mayor»), **Tempo** (120 BPM), interruptor **Pedal** y estado del MIDI («Teclado MIDI conectado» o la guía del teclado del PC) | Lo que define todo está siempre a la vista y en un solo lugar |
| Izquierda: «Estás tocando» | El acorde en grande, su **grado y función** («vi7 de C mayor · función: tónica»), «también se puede leer como…», un **vúmetro** (el objeto con encanto), los botones **＋ Añadir a la cinta**, **▶ Escuchar** y **☆ favorito**, y **Don Tempo** con un consejo | Responde a «¿qué estoy tocando?» sin buscar |
| Centro | **La rueda de quintas**: los mayores afuera y sus relativos menores adentro. La zona de la tonalidad está iluminada, la tónica marcada y el acorde actual en ámbar brillante. **Las sugerencias se pintan en verde, ámbar o rojo.** Clic = escuchar y elegir | Muestra el mapa completo: dónde estás y adónde puedes ir |
| Derecha: «Qué puede seguir» | Tres grupos (**Seguro**, **Con sabor**, **Arriesgado**) con hasta tres acordes cada uno. Muestran el nombre y el grado, y tienen un botón **＋**. Al pasar el mouse, **el porqué** aparece abajo y el acorde se resalta en la rueda | Responde a «¿qué sigue?» con razones, sin teoría de más |
| Pie | **Piano de tres octavas** que ilumina el acorde (el bajo en un tono más fuerte) y se puede tocar con clic. Debajo, **la cinta**: celdas que se escuchan con clic y se quitan con ×, **▶ Reproducir**, **⬇ .mid** y «**Guardar en** [canción] **como** [sección] 💾» | De la idea a la canción guardada en un solo gesto |

- **Entrada:** teclado MIDI (Web MIDI, con pedal CC64 si «Pedal» está activo), teclado del PC (A W S E D F T G Y H U J K, y Z/X para cambiar de octava) o clic en el piano o la rueda.
- **Detección:** lo que tocas se detecta con las reglas de §3.4 y queda en el **historial** si se mantiene 300 ms.
- **Las sugerencias** siguen la §7 de la especificación (pesos, préstamos, dominantes secundarias y variantes de color) y **suenan**: piano Salamander con conducción de voces (§11).

**Guarda tus canciones:**

| Zona | Qué hay |
|---|---|
| Barra | Una frase de ayuda y **＋ Nueva canción** |
| Arriba | **Carrusel de casetes** dibujados (no 3D), con la etiqueta escrita a mano en el color de cada canción. El del centro gira sus carretes. Se navega con ‹ › o con clic |
| Hoja (izquierda) | Título editable con clic, tonalidad · BPM · número de secciones, y **secciones con sus acordes**, cada una con ▶ y ⬇ .mid. Botones **⬇ Exportar canción completa**, **Abrir en «Elige tus acordes»** y **Borrar casete** (pide confirmación) |
| Derecha | **★ Favoritos** e **Historial**, con lo último que tocaste y la hora al pasar el mouse |

**Ajustes tras la revisión del autor (2026-11-16):**
- La ventana de trabajo ocupa **toda la pantalla** (98 × 96 % de la ventana) y **no tiene barras de scroll**. Todo cabe a la vista.
- **Los casetes se eligen arrastrando** (también con la rueda del mouse). Ya no hay flechas.
- **Guía dibujada a mano:** la primera vez que se abre cada pantalla aparecen notas manuscritas con flechas que explican cada zona («Tu tonalidad y tu tempo», «La rueda de quintas», «Qué puede seguir», «Toca aquí», «La cinta de tu canción»…). Después se vuelve a ver con el botón **«? Guía»**. Sustituye a la idea de dibujar en el fondo desenfocado, que ya no existe porque la ventana ocupa la pantalla.
- **El autor validó:** el sonido del piano («muy dulce» en los acordes al unísono), la exportación .mid y el guardado de canciones funcionan.

**Idea del autor para después (v0.2, no para la v0.1): «Empieza a crear».** Es un **mini DAW** dentro de «Elige tus acordes»: una franja que divide la pantalla en dos carriles, uno de **acordes** (arrastrados desde la cinta o la rueda) y otro de **notas sueltas** (tocadas o arrastradas desde el piano), para oír cómo suena una melodía sobre los acordes. Condición del autor: **todo ordenado, sin mezcolanza**. Debe ser un modo aparte («Empieza a crear»), no más botones en la pantalla actual.

- **Animaciones** en ambas pantallas: el marco entra con un pequeño rebote. El acorde, las celdas nuevas y el consejo de Don Tempo aparecen con un «pop». Los sectores de la rueda y los botones crecen con rebote al pasar el mouse, la celda que suena se ilumina y se eleva, y los carretes giran. Con «reducir movimiento», todo eso se apaga.
