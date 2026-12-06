# Especificación musical de ToneToste

Borrador del 2026-11-15. **Es el contrato del motor de teoría:** lo que el motor debe hacer, cómo desempata y qué resultado se espera en cada caso de prueba. Fable lo implementa tal cual; si algo no está aquí, pregunta antes de improvisar.

> **Estado (2026-11-16): el autor respondió las 12 preguntas** (resumen en §15). Las marcas **[VALIDAR]** que quedan en el texto ya están resueltas por §15; donde haya contradicción, manda §15.

Alcance: todo es para la **v0.1**, salvo lo marcado como **(v0.2)** o posterior, que se deja escrito para que el diseño del motor no lo impida.

---

## 1. Convenciones

### 1.1 Notas y octavas
- Altura científica: **Do4 = C4 = MIDI 60** (Do central). La4 = 440 Hz.
- Clase de nota (*pitch class*): el número de 0 a 11 (Do = 0, Do♯/Re♭ = 1… Si = 11).
- Nombres:

| pc | Anglosajona | Latina |
|---|---|---|
| 0 | C | Do |
| 2 | D | Re |
| 4 | E | Mi |
| 5 | F | Fa |
| 7 | G | Sol |
| 9 | A | La |
| 11 | B | Si |

- Alteraciones con los símbolos **♯ ♭ 𝄫** en pantalla (en el código y en los archivos, `#` y `b`).

### 1.2 Deletreo (cómo se escribe cada nota)
Una tecla negra se puede llamar de dos formas (Do♯ o Re♭). La regla:
1. **Con tonalidad elegida:** cada nota de la escala se escribe con **una letra distinta** (en Fa mayor es Si♭, nunca La♯; en Mi mayor es Sol♯m, nunca La♭m).
2. **Acordes fuera de la tonalidad:** se deletrean desde su origen. El acorde prestado ♭VI de Do mayor es **La♭** (viene de Do menor), no Sol♯. La dominante secundaria V/vi de Do mayor es **Mi7** con **Sol♯** (la sensible de La).
3. **Las notas de un acorde** se deletrean desde su fundamental por intervalos (Mi mayor = Mi–Sol♯–Si; Do disminuido 7 = Do–Mi♭–Sol♭–Si𝄫). Si eso produce un doble sostenido o doble bemol en un acorde que no es dim7, se cambia por su enarmónico simple solo en los nombres de las notas sueltas, nunca en el nombre del acorde.
4. **Sin tonalidad:** Do♯, Mi♭, Fa♯, La♭, Si♭ (la convención más común).

### 1.3 Tonalidades y su armadura
- Mayores: C, G, D, A, E, B, **F♯ / G♭**, D♭, A♭, E♭, B♭, F.
- Menores: A, E, B, F♯, C♯, **G♯ / A♭**, **D♯ / E♭**, B♭, F, C, G, D.
- En las tres que empatan (F♯/G♭ mayor, G♯/A♭ menor y D♯/E♭ menor), por defecto **F♯ mayor, G♯ menor y E♭ menor**, con un botón para ver la otra escritura. **[VALIDAR]**
- Un modo se deletrea como su escala madre mayor (Re dórico usa las notas de Do mayor; Mi frigio, también).

### 1.4 Símbolos de acorde
**Decisión del 2026-11-16: los acordes se escriben solo en notación anglosajona** (C, Cm, Cmaj7…). La columna «Corto ES» queda descartada. En las explicaciones en español se usa el nombre largo («Do menor séptima»), y las notas sueltas pueden nombrarse en latino dentro del texto.

| Tipo (id interno) | Intervalos | Corto EN | Corto ES **[VALIDAR]** | Largo ES | Largo EN |
|---|---|---|---|---|---|
| `maj` | 1 3 5 | C | Do | Do mayor | C major |
| `min` | 1 ♭3 5 | Cm | Dom | Do menor | C minor |
| `dim` | 1 ♭3 ♭5 | Cdim | Dodim | Do disminuido | C diminished |
| `aug` | 1 3 ♯5 | Caug | Doaum | Do aumentado | C augmented |
| `sus2` | 1 2 5 | Csus2 | Dosus2 | Do con segunda suspendida | C suspended second |
| `sus4` | 1 4 5 | Csus4 | Dosus4 | Do con cuarta suspendida | C suspended fourth |
| `5` | 1 5 | C5 | Do5 | Do quinta (*power chord*) | C power chord |
| `6` | 1 3 5 6 | C6 | Do6 | Do sexta | C sixth |
| `m6` | 1 ♭3 5 6 | Cm6 | Dom6 | Do menor sexta | C minor sixth |
| `maj7` | 1 3 5 7 | Cmaj7 | Domaj7 | Do séptima mayor | C major seventh |
| `7` | 1 3 5 ♭7 | C7 | Do7 | Do séptima (dominante) | C dominant seventh |
| `m7` | 1 ♭3 5 ♭7 | Cm7 | Dom7 | Do menor séptima | C minor seventh |
| `m7b5` | 1 ♭3 ♭5 ♭7 | Cm7♭5 | Dom7♭5 | Do semidisminuido | C half-diminished |
| `dim7` | 1 ♭3 ♭5 𝄫7 | Cdim7 | Dodim7 | Do disminuido séptima | C diminished seventh |
| `mMaj7` | 1 ♭3 5 7 | CmMaj7 | Dom(maj7) | Do menor con séptima mayor | C minor-major seventh |
| `7sus4` | 1 4 5 ♭7 | C7sus4 | Do7sus4 | Do séptima con cuarta suspendida | C seventh suspended fourth |
| `add9` | 1 3 5 9 | Cadd9 | Doadd9 | Do con novena añadida | C add nine |
| `madd9` | 1 ♭3 5 9 | Cm(add9) | Dom(add9) | Do menor con novena añadida | C minor add nine |
| `maj9` | 1 3 5 7 9 | Cmaj9 | Domaj9 | Do novena mayor | C major ninth |
| `9` | 1 3 5 ♭7 9 | C9 | Do9 | Do novena (dominante) | C dominant ninth |
| `m9` | 1 ♭3 5 ♭7 9 | Cm9 | Dom9 | Do menor novena | C minor ninth |
| `69` | 1 3 5 6 9 | C6/9 | — | Do seis nueve | C six-nine |
| `11` | 1 (3) 5 ♭7 9 11 | C11 | — | Do oncena | C eleventh |
| `m11` | 1 ♭3 5 ♭7 9 11 | Cm11 | — | Do menor oncena | C minor eleventh |
| `maj7#11` | 1 3 5 7 (9) ♯11 | Cmaj7(♯11) | — | Do séptima mayor con oncena aumentada | C major seven sharp eleven |
| `13` | 1 3 5 ♭7 9 13 | C13 | — | Do treceava | C thirteenth |
| `m13` | 1 ♭3 5 ♭7 9 11 13 | Cm13 | — | Do menor treceava | C minor thirteenth |
| `maj13` | 1 3 5 7 9 (♯11) 13 | Cmaj13 | — | Do treceava mayor | C major thirteenth |

- La m7♭5 también se puede mostrar como **Cø7** (opción de la interfaz, por defecto m7♭5).
- `mMaj7`, `7sus4` y `5` son **solo de detección**: se nombran si los tocas, pero no se sugieren en la v0.1.
- **Oncenas, treceavas y 6/9 entran en la v0.1** (decisión del 2026-11-16). Siguen fuera: alteraciones (7♭9, 7♯9, 7♯5…), add11 y aug7.

### 1.5 Grados (números romanos)
- Mayúscula = acorde mayor (IV), minúscula = menor (ii), ° = disminuido (vii°), ø = semidisminuido (viiø7), + = aumentado (III+).
- El sufijo indica el tipo: `I` `Imaj7` `V7` `V9` `ii7` (= m7) `ii9` (= m9) `I6` (= acorde de sexta, **no** la cifra de inversión del bajo cifrado) `Isus4` `Iadd9`.
- Grados alterados con ♭ o ♯ delante: `♭VII`, `♭VI`, `♭III`, `♯iv°`.
- **Las inversiones nunca se escriben con bajo cifrado** (I6, I64). Se escriben con barra (Do/Mi) y en palabras («1.ª inversión»).
- Dominantes secundarias: `V/vi`, `V7/V`.

---

## 2. Vocabulario: notas obligatorias y opcionales

Para reconocer un acorde, deben sonar **la fundamental** y todas sus **notas obligatorias**. Las **opcionales** pueden faltar sin cambiar el nombre.

| Tipo | Obligatorias | Pueden faltar |
|---|---|---|
| maj, min, dim, aug, sus2, sus4 | todas | — |
| 5 | 1 y 5 | — |
| 6, m6 | 1, 3/♭3, 6 | 5 |
| maj7, 7, m7, mMaj7 | 1, 3/♭3, 7/♭7 | 5 |
| m7b5, dim7 | todas (la ♭5 define el acorde) | — |
| 7sus4 | todas (sin la quinta, Re–Sol–Do se confundiría con Gsus4/D) | — |
| add9, madd9 | 1, 3/♭3, 9 | 5 |
| maj9, 9, m9 | 1, 3/♭3, 7/♭7, 9 | 5 |
| 6/9 | 1, 3, 6, 9 | 5 |
| 11 | 1, ♭7, 9, 11 | 5, 3 (la 3.ª suele omitirse porque choca con la 11) |
| m11 | 1, ♭3, ♭7, 11 | 5, 9 |
| maj7♯11 | 1, 3, 7, ♯11 | 5, 9 |
| 13 | 1, 3, ♭7, 13 | 5, 9 (la 11 natural no se usa: choca con la 3.ª) |
| m13 | 1, ♭3, ♭7, 13 | 5, 9, 11 |
| maj13 | 1, 3, 7, 13 | 5, 9, ♯11 |

- La novena se reconoce en cualquier octava (un Re debajo del Mi también cuenta como 9).
- **La fundamental es obligatoria** en la v0.1. Los voicings sin fundamental (*rootless*, típicos del jazz) **quedan para la v0.2** (decisión del 2026-11-16). No es fácil: multiplican las ambigüedades. Por ejemplo, Mi–Sol–Si♭–Re sin Do es C9 sin fundamental, pero también Em7♭5.
- La omisión no aparece en el nombre (Do–Mi–Si♭ se muestra como **C7**, no como C7(no5)), pero el panel puede indicar «sin quinta» en letra pequeña.

---

## 3. Detección de acordes

### 3.1 Entrada
- Notas sostenidas en ese momento (Web MIDI `noteon`/`noteoff`; un `noteon` con velocidad 0 es un `noteoff`), o el teclado del PC, o el piano en pantalla.
- **Pedal de sustain (CC64 ≥ 64):** las notas que se sueltan con el pedal pisado **siguen contando** hasta que se levanta el pedal. Así se reconoce un acorde arpegiado con pedal. **Se activa con un botón «Pedal»** junto a la detección (decisión del 2026-11-16), y viene apagado por defecto. El 2026-11-23 el autor quitó ese botón de «Elige tus acordes»: sin pedal físico no hacía nada. El pedal físico sigue alargando el sonido; que cuente para la detección queda apagado.
- La velocidad no influye.

### 3.2 Normalización
1. Conjunto de clases de nota (sin repetidas: Do3 y Do5 cuentan como un solo Do).
2. **Bajo** = la nota más grave que suena.
3. Orden de abajo arriba de la primera aparición de cada clase de nota (sirve para el último desempate).

### 3.3 Qué se muestra según el número de notas
- **0 notas:** se mantiene el último acorde en pantalla, atenuado, hasta que se toque otro.
- **1 nota:** el nombre de la nota.
- **2 notas:** si es una quinta justa (o una cuarta con la quinta arriba), **power chord** (C5). Si no, el intervalo: «Do–Mi: tercera mayor».
- **3 a 6 clases de nota:** el algoritmo de 3.4.
- **7 o más:** «Demasiadas notas para nombrar un acorde» y se muestran las notas.

### 3.4 Algoritmo
1. **Candidatos:** para cada clase de nota presente como posible fundamental, calcular los intervalos de las demás respecto a ella y buscar los tipos del vocabulario que **expliquen todas las notas**: ninguna sobra y están todas las obligatorias.
2. **Si hay candidatos, se ordenan con estas reglas, en este orden:**
   - **a. Menos notas omitidas** gana (Do–Mi–La es Lam/Do, no Do6 sin quinta).
   - **b. La fundamental está en el bajo** (posición fundamental) gana.
   - **c. Diatónico a la tonalidad elegida** gana (si hay tonalidad; ver §5).
   - **d. Familia más simple:** tríada y *power chord* < séptima (incluida m7♭5 y dim7) < sexta < sus/add9 < novena y 6/9 < oncena y treceava.
   - **e. La fundamental que suena más grave** en el voicing gana.
3. **Si no hay candidatos, se prueba el acorde con bajo ajeno:** se quita el bajo y se repite el paso 1 con las demás notas. Si se encuentra un acorde, se muestra con barra: **C/F♯**, con la etiqueta «bajo fuera del acorde».
4. **Si aún no hay nada:** se muestran las notas y «Acorde no reconocido». *(v0.2: sugerir el más parecido, «≈ Cmaj7 + Fa♯».)*
5. **Ambigüedad visible:** si el segundo candidato también explica todas las notas sin omitir ninguna, se muestra debajo: «También se puede leer como Do6/Mi». Es una oportunidad para enseñar, no un error. **Excepción:** en los acordes simétricos (aumentado y disminuido 7) no se muestra la alternativa, porque es el mismo acorde con otro nombre (Caug = Eaug = G♯aug).

### 3.5 Inversiones
- Bajo = fundamental: posición fundamental.
- Bajo = 3.ª: **1.ª inversión** · Bajo = 5.ª: **2.ª inversión** · Bajo = 7.ª: **3.ª inversión**.
- Bajo = 6.ª, 9.ª, 2.ª o 4.ª (sus): se muestra la barra (Cadd9/D) sin número de inversión.
- El nombre lleva la barra: **C/E** · **Do/Mi**.

### 3.6 Rendimiento y estabilidad
- El cálculo se hace **en cada cambio de notas**, en menos de 5 ms; el acorde debe aparecer en pantalla en **menos de 50 ms** desde el `noteon`.
- **Al historial** solo pasa un acorde que se mantiene **estable al menos 300 ms** y que es distinto del último guardado (así no se llena de acordes a medio tocar).

---

## 4. Escalas y modos

### 4.1 Los 7 modos

| Modo | Intervalos | Nota característica | Color emocional (tendencia, no regla) | Ejemplos citados a menudo **[VALIDAR]** |
|---|---|---|---|---|
| Jónico (mayor) | 1 2 3 4 5 6 7 | 7 (la sensible, que quiere subir a la tónica) | Luminoso, estable, «de casa» | *Let It Be* (The Beatles) |
| Dórico | 1 2 ♭3 4 5 6 ♭7 | **6 mayor** (lo distingue del menor natural) | Menor pero con esperanza; *groove* | *Oye Como Va* (Santana), *So What* (Miles Davis), *Scarborough Fair* |
| Frigio | 1 ♭2 ♭3 4 5 ♭6 ♭7 | **♭2** | Oscuro, tenso, flamenco, metal | El flamenco; *Symphony of Destruction* (Megadeth) |
| Lidio | 1 2 3 ♯4 5 6 7 | **♯4** | Soñador, flotante, de película | El tema de *Los Simpson*; *Flying in a Blue Dream* (Joe Satriani) |
| Mixolidio | 1 2 3 4 5 6 ♭7 | **♭7** | Mayor relajado, rock, folk | *Sweet Home Alabama* (Lynyrd Skynyrd), *Norwegian Wood* (The Beatles) |
| Eólico (menor natural) | 1 2 ♭3 4 5 ♭6 ♭7 | **♭6** | Melancólico, introspectivo | *Losing My Religion* (R.E.M.), *Zombie* (The Cranberries) |
| Locrio | 1 ♭2 ♭3 4 ♭5 ♭6 ♭7 | **♭5** | Inestable, casi sin tónica; se usa poco | Riffs de metal; *Army of Me* (Björk) |

> Según los datos de la tesis, la valencia de las canciones en mayor (0.529) y en menor (0.531) es casi igual. Por eso los colores emocionales se presentan como **tendencias** y siempre junto al tempo y la energía.

### 4.2 Acordes diatónicos de cada modo (tónica Do)

Tríadas:

| Modo | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Jónico | I C | ii Dm | iii Em | IV F | V G | vi Am | vii° B° |
| Dórico | i Cm | ii Dm | ♭III E♭ | IV F | v Gm | vi° A° | ♭VII B♭ |
| Frigio | i Cm | ♭II D♭ | ♭III E♭ | iv Fm | v° G° | ♭VI A♭ | ♭vii B♭m |
| Lidio | I C | II D | iii Em | ♯iv° F♯° | V G | vi Am | vii Bm |
| Mixolidio | I C | ii Dm | iii° E° | IV F | v Gm | vi Am | ♭VII B♭ |
| Eólico | i Cm | ii° D° | ♭III E♭ | iv Fm | v Gm | ♭VI A♭ | ♭VII B♭ |
| Locrio | i° C° | ♭II D♭ | ♭iii E♭m | iv Fm | ♭V G♭ | ♭VI A♭ | ♭vii B♭m |

Cuatriadas (séptimas):

| Modo | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Jónico | Imaj7 | ii7 | iii7 | IVmaj7 | V7 | vi7 | viiø7 |
| Dórico | i7 | ii7 | ♭IIImaj7 | IV7 | v7 | viø7 | ♭VIImaj7 |
| Frigio | i7 | ♭IImaj7 | ♭III7 | iv7 | vø7 | ♭VImaj7 | ♭vii7 |
| Lidio | Imaj7 | II7 | iii7 | ♯ivø7 | Vmaj7 | vi7 | vii7 |
| Mixolidio | I7 | ii7 | iiiø7 | IVmaj7 | v7 | vi7 | ♭VIImaj7 |
| Eólico | i7 | iiø7 | ♭IIImaj7 | iv7 | v7 | ♭VImaj7 | ♭VII7 |
| Locrio | iø7 | ♭IImaj7 | ♭iii7 | iv7 | ♭Vmaj7 | ♭VI7 | ♭vii7 |

### 4.3 Regla general de «diatónico»
**Un acorde es diatónico si todas sus notas pertenecen a la escala.** El motor no guarda listas fijas: recorre los 7 grados y todos los tipos del vocabulario, y se queda con los que caben en la escala. Así salen solas las sus2, sus4, add9, 6 y novenas diatónicas (en Do mayor: Cmaj9, Dm9, Fmaj9, G9 y Am9; en el iii y el vii no hay novena del vocabulario porque la novena sería menor).

- En la interfaz, por defecto se muestran **tríadas y séptimas**; un interruptor «Más color» añade sus, add9, 6 y novenas.

### 4.4 Excepción del menor: la menor armónica (decidido el 2026-11-16)
En **eólico** también se aceptan como **seguros** los acordes de la menor armónica más usados: **V** (Mi en La menor), **V7** (Mi7) y **vii°7** (Sol♯dim7). Se etiquetan «de la menor armónica». Sin esta excepción, Am–Dm–E–Am saldría marcado como «fuera de la tonalidad», lo cual sería falso para cualquier músico.

---

## 5. Tonalidad

### 5.1 Quién la decide
- **La elige el usuario** (tónica + modo) y queda **siempre visible** arriba.
- **La app la sugiere,** pero **nunca la cambia sola**: «Parece que estás en Sol mayor. ¿Cambiar?».
- Al empezar no hay tonalidad: «Elige tu tonalidad o toca unos acordes y te la sugiero». Mientras tanto se detectan acordes con el deletreo por defecto, y no hay sugerencias ni grados.

### 5.2 Cómo se sugiere (en dos pasos)
Los 7 modos comparten notas con una escala mayor «madre» (Re dórico = notas de Do mayor). Por eso:

1. **Escala madre:** para cada una de las 12 escalas mayores, puntuar los últimos acordes estables (máximo 16 o los últimos 60 s):
   - +2 por cada acorde que cabe en la escala (§4.3).
   - −3 por cada acorde que no cabe, salvo el V, V7 o vii°7 de su relativo menor (excepción de §4.4), que suma +1.
   - Cada acorde pesa según cuánto duró (relativo a la media).
2. **Centro tonal:** dentro de la escala madre ganadora, puntuar cada fundamental:
   - +3 si es el **primer** acorde, +3 si es el **último** de la frase.
   - +1 por cada aparición (ponderada por su duración).
   - +2 cada vez que se llega a él **desde su quinta** (G→C) o desde su ♭VII (B♭→C).
3. **El modo sale de qué grado de la escala madre es el centro:** 1 → jónico, 2 → dórico, 3 → frigio, 4 → lidio, 5 → mixolidio, 6 → eólico, 7 → locrio.
4. **Cuándo sugerir:** con al menos **4 acordes** y una ventaja del primer resultado sobre el segundo de al menos el 20 %.
5. **Empate entre relativos** (Do mayor y La menor, o Re dórico y Do mayor): se muestran los dos, «Do mayor o La menor (comparten las mismas notas)», con el primero preseleccionado. Es otra oportunidad para enseñar.

---

## 6. Funciones y cadencias

### 6.1 Funciones (para las explicaciones)

| | Tónica (reposo) | Predominante (prepara) | Dominante (tensión) |
|---|---|---|---|
| Mayor | I, vi, (iii) | ii, IV | V, vii° |
| Menor | i, ♭III | ii°, iv, ♭VI | V, v, vii°7, ♭VII (suave) |

### 6.2 Cadencias con nombre

| Nombre ES | Nombre EN | Movimiento |
|---|---|---|
| Cadencia auténtica (perfecta) | Authentic cadence | V(7) → I / i |
| Cadencia plagal («amén») | Plagal cadence | IV → I / iv → i |
| Semicadencia | Half cadence | cualquiera → V |
| Cadencia rota (engañosa) | Deceptive cadence | V → vi (mayor) / V → ♭VI (menor) |
| Cadencia mixolidia | Mixolydian cadence | ♭VII → I |
| Cadencia andaluza | Andalusian cadence | i → ♭VII → ♭VI → V |

Movimientos característicos de cada modo (se usan para ordenar las sugerencias en modos que no son mayor ni menor):

| Modo | Movimiento | En Do |
|---|---|---|
| Dórico | i ↔ IV | Cm ↔ F |
| Frigio | ♭II → i | D♭ → Cm |
| Lidio | II → I | D → C |
| Mixolidio | ♭VII → I | B♭ → C |
| Eólico | ♭VI → ♭VII → i | A♭ → B♭ → Cm |

---

## 7. Sugerencias de acordes

### 7.1 Qué se sugiere en cada versión
- **v0.1 — «Acordes que combinan»:** a partir del **acorde actual** (el último detectado o la última celda) y la tonalidad, una lista ordenada de acordes que pueden seguir, cada uno con su explicación.
- **(v0.2) — «Continuar la progresión»:** se mira toda la progresión (no solo el último acorde), y se suma el ranking estadístico de un corpus de acordes, además de las transiciones entre secciones y las variaciones.

### 7.2 Los tres niveles

| Nivel | ES | EN | Qué entra |
|---|---|---|---|
| 1 | **Seguro** | Safe | Diatónico, con peso de transición 4–5: lo que casi siempre funciona |
| 2 | **Con sabor** | Flavorful | Acordes de la tonalidad a los que se va menos (peso 2–3): no son lo primero que se espera y por eso suenan frescos. *(Hasta el 2026-11-17 también entraban aquí las variantes de color; ahora van en §7.2b.)* |
| 3 | **Arriesgado** | Bold | Lo poco común: dominantes secundarias, intercambio modal (§7.5) y diatónicos con peso 1. Lleva la etiqueta «fuera de la tonalidad» cuando lo está |

- **Máximo 3 por nivel** (9 en total) para no amontonar como Scaler.
- Nombres decididos el 2026-11-16: «Seguro», «Con sabor» (suena bonito) y «Arriesgado» (poco común). Se mantienen (2026-11-17), cada uno con un botón «ⓘ» que se abre con clic o con el teclado y explica el nivel en una frase: **ningún nivel significa que el acorde suene mal**; mide qué tan esperado es el paso.

### 7.2b Versiones de color de cada sugerencia (2026-11-17)

Cada sugerencia lleva **hasta 3 versiones de color** de su propio acorde, que la pantalla muestra como fichas bajo el acorde base (por ejemplo, **C → Cmaj7 · Cmaj9 · Cadd9**). Ya no compiten con los acordes base en la lista.

- **Orden de preferencia** (se toman las 3 primeras que valgan, una por grupo):

  | Base | 1.º séptima | 2.º novena | 3.º añadida | después |
  |---|---|---|---|---|
  | Mayor | maj7, si no 7 | maj9, si no 9 | add9 | 6/9, 6, maj13 o 13, 11, maj7♯11, sus2, sus4 |
  | Menor | m7 | m9 | m(add9) | m6, m13, m11, sus2, sus4 |
  | Disminuido | m7♭5, si no dim7 | — | — | — |
  | Dominante (7) | — | 9 | — | 13 |

- **Cuándo vale una versión:** las notas que **añade** al acorde base están en la escala de referencia: la tonalidad, o la tonalidad paralela si el acorde es un préstamo (§7.5 b). Así, en Sol mayor, D da **D7** (no Dmaj7: el Do♯ no está) y, en Sol mayor, el préstamo Cm da **Cm7** (el Si♭ está en Sol menor).
- Nunca se ofrece como color el acorde que suena ahora.
- Cada versión lleva su explicación con la plantilla 12 (§8.2), con los añadidos nuevos «la séptima menor» y «la séptima mayor».
- Desaparece «Ver más» en la pantalla: lo que escondía eran casi siempre estas variantes.

### 7.3 Pesos de transición (tríadas; las séptimas heredan el peso de su tríada)

**Mayor (jónico).** Fila = acorde actual; número = qué tan común es ir al de la columna (5 = muy común).

| desde \ hacia | I | ii | iii | IV | V | vi | vii° |
|---|---|---|---|---|---|---|---|
| **I** | — | 3 | 2 | 5 | 5 | 4 | 1 |
| **ii** | 2 | — | 1 | 2 | 5 | 2 | 3 |
| **iii** | 2 | 3 | — | 4 | 2 | 5 | 0 |
| **IV** | 5 | 3 | 2 | — | 5 | 3 | 2 |
| **V** | 5 | 1 | 2 | 3 | — | 4 | 0 |
| **vi** | 3 | 4 | 3 | 5 | 4 | — | 0 |
| **vii°** | 5 | 0 | 3 | 0 | 1 | 2 | — |

**Menor (eólico + V de la armónica).**

| desde \ hacia | i | ii° | ♭III | iv | v | V | ♭VI | ♭VII |
|---|---|---|---|---|---|---|---|---|
| **i** | — | 2 | 4 | 5 | 3 | 4 | 5 | 4 |
| **ii°** | 2 | — | 1 | 1 | 3 | 5 | 1 | 0 |
| **♭III** | 3 | 1 | — | 4 | 2 | 2 | 4 | 4 |
| **iv** | 4 | 2 | 2 | — | 3 | 5 | 3 | 4 |
| **v** | 4 | 0 | 1 | 3 | — | — | 4 | 2 |
| **V** | 5 | 0 | 1 | 1 | — | — | 4 | 0 |
| **♭VI** | 3 | 1 | 3 | 4 | 2 | 4 | — | 5 |
| **♭VII** | 5 | 0 | 5 | 2 | 1 | 1 | 3 | — |

(vii°7 en menor: → i con peso 5.)

**Otros modos (dórico, frigio, lidio, mixolidio, locrio): regla general por movimiento de la fundamental** (en semitonos hacia arriba, de 0 a 11):

| Movimiento | Peso |
|---|---|
| +5 (sube una cuarta = baja una quinta) | 5 |
| +7 (sube una quinta) | 4 |
| +8 o +9 (baja una tercera) | 3 |
| +2 o +10 (grado conjunto) | 3 |
| +3 o +4 (sube una tercera) | 2 |
| +1 o +11 (semitono) | 1 |
| +6 (tritono) | 1 |

Más estos ajustes:
- **+2** si el acorde de destino contiene la **nota característica** del modo (§4.1).
- **+2** si el movimiento es el característico del modo (§6.2).
- **+1** si el destino es la tónica.
- Máximo 5.

### 7.4 Desempate dentro de un nivel
Primero el peso; después **más notas en común** con el acorde actual; y al final, el orden de los grados (I, V, IV, vi, ii, iii, vii).

### 7.5 Fuera de la tonalidad: las dos técnicas de la v0.1

**a) Dominantes secundarias.** Para cada acorde diatónico mayor o menor X (no disminuido), su dominante es el acorde de séptima (7) cuya fundamental está una quinta justa arriba de X.
- En Do mayor: **V7/ii = A7**, **V7/iii = B7**, **V7/IV = C7**, **V7/V = D7**, **V7/vi = E7**.
- En La menor: **V7/iv = A7**, **V7/♭VI = C7**, **V7/♭VII = D7**, **V7/V = B7**. (V7/♭III = G7 ya es diatónico como ♭VII7, así que no se muestra como «fuera».)
- **Cuándo se sugiere:** como «camino hacia X» cuando X es una de las 3 mejores continuaciones del acorde actual. Peso = peso de X − 1.
- **Se descarta** si el acorde ya es diatónico.

**b) Intercambio modal (acordes prestados del modo paralelo).**
- **En mayor** (prestados de la menor paralela). Pesos base:

| Prestado | En Do | Peso | Funciona mejor después de |
|---|---|---|---|
| iv | Fm | 4 | IV, I |
| ♭VII | B♭ | 4 | I, IV |
| ♭VI | A♭ | 3 | I, IV, iv |
| ♭III | E♭ | 2 | I |
| v | Gm | 2 | I |
| iiø7 | Dm7♭5 | 2 | I, ♭VI |

  Se suma +1 si el acorde actual es uno de los de la columna «funciona mejor después de».
- **En menor** (prestados de la mayor paralela): **IV mayor** (D en La menor, sabor dórico; peso 3) y **I mayor** como final (A en La menor, la «tercera de picardía»; peso 2, solo si el acorde actual es V).
- **(v0.2 o después):** ♭II napolitano, II lidio, préstamos de otros modos, mediantes cromáticas y sustitución tritonal.

### 7.6 Qué datos lleva cada sugerencia
`{ acorde, grado, nivel, peso, técnica ('diatónico' | 'dominante secundaria' | 'intercambio modal'), notasEnComún[], plantillaExplicación, variables, colores[] }`, donde cada color es `{ acorde, añadido, explicación }` (§7.2b).

---

## 8. Explicaciones

### 8.1 Reglas
- **Una línea**, máximo unas 20 palabras. Primero el **porqué musical** y después **cómo suena**.
- Se nombran las notas concretas (no solo los grados): «su Sol♯ empuja hacia La».
- **Tono neutro y claro.** La personalidad del metrónomo va aparte, en su globo de texto (ver `docs/metronomo.md`), y nunca reemplaza a la explicación.
- Se elige la plantilla de mayor prioridad que aplique (orden de la tabla).

### 8.2 Plantillas
Variables: `{A}` acorde actual, `{B}` sugerido, `{gA}` `{gB}` grados, `{n}` número de notas en común, `{comunes}` lista, `{nota}` nota clave, `{tonica}`, `{modo}`, `{paralelo}`.

| # | Cuándo | ES | EN |
|---|---|---|---|
| 1 | V(7) → I/i | «{A} → {B} es la cadencia más fuerte: la tensión de la dominante se resuelve en casa.» | "{A} → {B} is the strongest cadence: the dominant's tension resolves home." |
| 2 | V → vi / ♭VI | «Cadencia rota: el oído espera {tonica} y recibe {B}. Sorprende sin romper nada.» | "Deceptive cadence: your ear expects {tonica} and gets {B}. Surprising, but it still fits." |
| 3 | IV → I / iv → i | «Cadencia plagal, el "amén" de los himnos: un final más suave que el de la dominante.» | "Plagal cadence, the hymn "amen": a softer ending than the dominant one." |
| 4 | dominante secundaria | «{B} es la dominante de {X}: su {nota} empuja hacia {X}. Te saca un momento de {tonica} para llegar con más fuerza.» | "{B} is the dominant of {X}: its {nota} pulls toward {X}. It leaves {tonica} for a moment to land harder." |
| 5 | intercambio modal | «{B} viene de {tonica} {paralelo}. Su {nota} cambia el color: más {color} sin salir de casa.» | "{B} is borrowed from {tonica} {paralelo}. Its {nota} shifts the color: more {color} without leaving home." |
| 6 | movimiento característico del modo | «{A} → {B} es el movimiento típico del {modo}: es lo que hace que suene a {modo} y no a mayor o menor.» | "{A} → {B} is the signature move of {modo}: it's what makes it sound {modo} rather than major or minor." |
| 7 | ♭VII → I | «Cadencia mixolidia: llegar a casa desde un tono abajo. Muy de rock.» | "Mixolydian cadence: arriving home from a whole step below. Very rock." |
| 8 | quinta descendente (otras) | «La fundamental baja una quinta, de {raizA} a {raizB}: el movimiento más natural de la armonía.» | "The root falls a fifth, from {raizA} to {raizB}: the most natural move in harmony." |
| 9 | relativos (I↔vi, i↔♭III) | «{A} y {B} son relativos: comparten {n} notas ({comunes}). Cambia el ánimo, no el paisaje.» | "{A} and {B} are relatives: they share {n} notes ({comunes}). The mood changes, the landscape doesn't." |
| 10 | tercera descendente | «Comparten {n} notas ({comunes}); solo cambia una. Es un paso suave.» | "They share {n} notes ({comunes}); only one moves. A smooth step." |
| 11 | grado conjunto | «La fundamental sube un tono, de {raizA} a {raizB}: da sensación de avanzar.» (o «baja… de bajar o relajar») | "The root steps up from {raizA} to {raizB}: it feels like moving forward." |
| 12 | variante de color | «Es {base} con {añadido}. Misma función, más color.» | "It's {base} with {añadido}. Same function, more color." |
| 13 | nota característica | «{B} contiene {nota}, la nota que define el {modo}.» | "{B} contains {nota}, the note that defines {modo}." |
| 14 | por defecto | «{A} y {B} comparten {n} notas: {comunes}.» | "{A} and {B} share {n} notes: {comunes}." |

`{color}` del intercambio modal: ♭3 o ♭6 → «melancolía / melancholy»; ♭7 → «aire de rock / a rock edge»; ♭5 (iiø7) → «tensión oscura / dark tension».

### 8.3 Explicación del acorde detectado (no de la sugerencia)
«{Acorde}: {grado} de {tonalidad}. Función: {función}.» Ejemplo: «Mi7: V7 de La menor. Función: dominante; quiere ir a Lam.» Si es prestado o secundario: «Fam: iv prestado de Do menor.»

---

## 9. Rueda de quintas

- Anillo exterior: mayores en quintas (C, G, D, A, E, B, F♯/G♭, D♭, A♭, E♭, B♭, F). Anillo interior: sus relativas menores (Am, Em, Bm…).
- **Da la vuelta completa:** después de F viene C (el error de la tesis, que no unía 12 con 1, no debe repetirse).
- Resaltado: la tonalidad elegida y sus **acordes diatónicos** (I, IV, V en el exterior; ii, iii, vi en el interior; vii° marcado aparte). El **acorde actual** brilla. Las sugerencias del nivel 3 se ven en otro color, para mostrar que «salen» de la zona.
- En modos que no son mayor ni menor, se resalta la escala madre y se marca cuál es el centro.
- Al hacer clic en un acorde de la rueda, suena y se puede añadir a las celdas.

---

## 10. Notas iluminadas en el teclado

Sobre el acorde actual, en el teclado en pantalla:
- **Notas del acorde:** color principal.
- **Tensiones disponibles:** notas de la escala que no son del acorde y que **no están un semitono por encima** de una nota del acorde.
- **Con cuidado (*avoid notes*):** notas de la escala que están **un semitono por encima** de una nota del acorde (por ejemplo, Fa sobre Cmaj7 en Do mayor, porque choca con Mi). Se muestran atenuadas, no prohibidas.
- Es lo único que se conserva de la idea de la grabadora o piano roll (ver `docs/estaciones.md`).

---

## 11. Reproducción y voicings

Cuando un acorde **no viene de lo que tocaste** (sale de una sugerencia, de la rueda o de una celda creada a mano), el motor genera el voicing:
1. **Voces de arriba:** las notas del acorde en posición cerrada, dentro de **Mi3–Mi5** (MIDI 52–76).
   - **1b. Acordes con tensiones (9, 11, 13; corrección del 2026-11-17):** no se aprietan en una octava, porque salía un racimo (Am9 sonaba La3 · Si3 Do4 Mi4 Sol4 La4). Se apilan por terceras como en los libros: 3.ª, 5.ª y 7.ª (o 6.ª), y las tensiones encima. La fundamental la da el bajo. La 5.ª opcional se omite cuando estorba: con una 6.ª o con dos tensiones o más. La voz más grave va desde Mi3; las tensiones pueden subir hasta **La5** (MIDI 81). Así, Am9 suena **La3 · Do4 Mi4 Sol4 Si4**.
   - **1c. Acordes de cuatro notas (7, maj7, m7, m7♭5, dim7, mMaj7, 6, m6, 7sus4; corrección del 2026-11-17):** la fundamental la da el bajo y **no se repite arriba**; las voces de arriba son las otras tres notas en posición cerrada, como la mano derecha de los libros. Antes salía Cmaj7 como Do3 · Si3 Do4 Mi4 Sol4 (Si y Do rozando) y Dm7 como Re3 · Do4 Re4 Fa4 La4. En un acorde con barra se quita de arriba la nota del bajo, no la fundamental.
   - **1d. Sin semitonos entre voces vecinas:** si alguna colocación posible no deja dos voces de arriba a un semitono, se elige entre esas. Solo si todas lo dejan se acepta el roce.
2. **Conducción de voces:** de todas las inversiones posibles (o de las octavas posibles del apilado de 1b), la que **menos semitonos mueve** en total respecto al acorde anterior (cada voz va a la nota más cercana). Sin acorde anterior: la inversión cuya nota más grave está más cerca de Do4.
3. **Bajo:** la fundamental (o la nota de la barra, si tiene) en la octava 3 (MIDI 48–59), por debajo de las voces de arriba. Si chocara con ellas, una octava más abajo.
4. Si el acorde **viene de lo que tocaste**, se guarda y se reproduce **exactamente tu voicing**.
5. **Registro fijo al elegir (decisión del autor, 2026-11-19):** un acorde elegido suelto en la pantalla de acordes (sugerencia, rueda, grado, buscador o celda pulsada) se voicea siempre **sin acorde anterior** (regla 2, segunda frase). Conducir las voces desde lo último que sonó hacía que el registro subiera una octava y se quedara arriba. La conducción de voces de la regla 2 sigue valiendo al **reproducir la cinta** y al **oír un paso** de un acorde a otro.
6. **La cinta no sube de registro (fallo encontrado por el autor, 2026-12-05):** al reproducir la cinta, cada acorde se conduce desde el anterior, pero se queda cerca de su registro propio, el de la regla 5. Si la media de las voces conducidas se aleja más de un tritono de la media de su voicing suelto, se prueban las mismas voces una octava más abajo o más arriba. Solo valen si quedan cerca, por encima del bajo y desde Mi3. Si ninguna vale, el acorde suena como suelto. Antes, en Aadd9 → Dm9 → Fadd9 → Fm9, los dos últimos sonaban una octava más arriba que al pulsar su celda (Fadd9: F3 · A4 C5 G5 en vez de F3 · A3 C4 G4). El .mid usa el mismo cálculo.
7. **Octava del arpegio:** las notas del arpegio son las del acorde en el orden del voicing (bajo y voces de arriba), apiladas juntas desde la más grave, que va en la octava elegida, y repetidas una octava más arriba. Antes se movía el voicing entero, con el hueco entre el bajo y las voces de arriba, y en «octava 4» el arpegio de Dm9 llegaba a C7.

---

## 12. Celdas, historial y favoritos (datos)

- **Acorde guardado:** `{ fundamental (pc), tipo, bajo (pc | null), deletreo, voicing (notas MIDI), origen ('tocado' | 'sugerido' | 'rueda'), duración en tiempos }`.
- **Celda:** un acorde con una duración (por defecto, **1 compás de 4/4** = 4 tiempos; se puede cambiar a 2 o 1 tiempos u 8).
- **Historial:** se añade automáticamente cada acorde estable (§3.6) con su hora y la tonalidad del momento. Máximo 500 entradas por proyecto; las más viejas se borran, salvo las favoritas.
- **Favorito:** marca con un toque sobre un acorde del historial, una celda o una progresión entera.

---

## 13. Exportación .mid

- **SMF tipo 1**, **480 PPQ**, compás **4/4**, tempo del proyecto (por defecto **120 BPM**, decidido el 2026-11-16).
- Pista 0: metadatos (tempo, compás y nombre del proyecto). Pista 1, «Acordes» / «Chords»: las notas del voicing de cada celda, en el canal 1, con velocidad 90.
- Cada celda empieza exactamente en su tiempo y termina 1 tick antes de la siguiente (para que en Ableton no se pisen).
- Un evento de texto (*marker*) con el nombre del acorde al inicio de cada celda.
- Nombre del archivo: `{proyecto}-{seccion}.mid`, sin acentos ni espacios (`mi-cancion-coro.mid`).
- **Prueba de aceptación:** el archivo se abre en Ableton Live, cae en la rejilla y suena igual que en la app.

---

## 14. Casos de prueba

Formato: notas en altura científica (C4 = Do central). «Esperado» indica el nombre en los dos sistemas, el grado y, si aplica, la inversión o la alternativa. **Todos deben pasar** como pruebas automáticas del motor.

> Los 33 casos de detección (y los E1–E5 el 2026-11-16, ya con oncenas y treceavas) se comprobaron con un prototipo desechable que aplica las reglas de §3.4 al pie de la letra: todos dan el resultado esperado. Los de tonalidad y sugerencias se calcularon a mano con las fórmulas de §5 y §7.

### 14.1 Detección

| # | Tonalidad | Notas | Esperado |
|---|---|---|---|
| D1 | C mayor | C4 E4 G4 | **C · Do** — I — posición fundamental |
| D2 | C mayor | E3 G3 C4 | **C/E · Do/Mi** — I — 1.ª inversión |
| D3 | C mayor | G3 C4 E4 | **C/G · Do/Sol** — I — 2.ª inversión |
| D4 | C mayor | A3 C4 E4 | **Am · Lam** — vi |
| D5 | C mayor | C4 E4 G4 A4 | **C6 · Do6** — I6 — también: Am7/C (regla b) |
| D6 | C mayor | A3 C4 E4 G4 | **Am7 · Lam7** — vi7 — también: C6/A (regla b) |
| D7 | C mayor | E3 G3 A3 C4 | **Am7/E · Lam7/Mi** — vi7, 2.ª inversión — también: C6/E (regla d: la séptima gana a la sexta) |
| D8 | G mayor | G3 B3 D4 F♯4 | **Gmaj7 · Solmaj7** — Imaj7 |
| D9 | C mayor | G3 B3 D4 F4 | **G7 · Sol7** — V7 |
| D10 | C mayor | F3 G3 B3 D4 | **G7/F · Sol7/Fa** — V7, 3.ª inversión |
| D11 | F mayor | C4 E4 B♭4 | **C7 · Do7** (sin quinta) — V7 — se escribe Si♭, no La♯ |
| D12 | C mayor | D4 F4 A4 C5 E5 | **Dm9 · Rem9** — ii9 |
| D13 | C mayor | C3 E4 G4 B4 D5 | **Cmaj9 · Domaj9** — Imaj9 |
| D14 | C mayor | G2 B3 F4 A4 | **G9 · Sol9** (sin quinta) — V9 |
| D15 | C mayor | C4 D4 G4 | **Csus2 · Dosus2** — Isus2 — también: Gsus4/C |
| D16 | C mayor | G3 C4 D4 | **Gsus4 · Solsus4** — Vsus4 — también: Csus2/G |
| D17 | C mayor | D4 G4 C5 | **Gsus4/D · Solsus4/Re** — también: Csus2/D (empate hasta la regla e: Sol suena más grave que Do) |
| D18 | sin tonalidad | C4 E4 G♯4 | **Caug · Doaum** |
| D19 | C menor | B3 D4 F4 A♭4 | **Bdim7 · Sidim7** — vii°7 (de la menor armónica) — se escribe La♭ |
| D20 | C mayor | B3 D4 F4 A4 | **Bm7♭5 · Sim7♭5** — viiø7 |
| D21 | sin tonalidad | C3 G3 | **C5 · Do5** (power chord) |
| D22 | sin tonalidad | C4 E4 | Sin acorde: **«Do–Mi: tercera mayor»** |
| D23 | C mayor | F♯3 C4 E4 G4 | **C/F♯ · Do/Fa♯** — «bajo fuera del acorde» (§3.4 paso 3) |
| D24 | C mayor | D3 C4 E4 G4 | **Cadd9/D · Doadd9/Re** — Iadd9 (D11 no está en el vocabulario de la v0.1) |
| D25 | C mayor | C3 C4 E4 G4 C5 E5 | **C · Do** (las notas repetidas no cambian nada) |
| D26 | F mayor | B♭3 D4 F4 | **B♭ · Si♭** — IV (nunca A♯) |
| D27 | E mayor | G♯3 B3 D♯4 | **G♯m · Sol♯m** — iii (nunca A♭m) |
| D28 | C menor | E♭4 G4 B♭4 | **E♭ · Mi♭** — ♭III |
| D29 | C mayor | C4 D4 E4 F4 G4 A4 B4 | 7 clases de nota → **«Demasiadas notas para nombrar un acorde»** |
| D30 | C mayor | C4 E4 G4 B4 F♯5 | **Cmaj7(♯11)**, Imaj7(♯11) (ahora que las oncenas están en el vocabulario) |
| D31 | C mayor | C4 E4 G4 con el pedal pisado; se sueltan las teclas; se toca A3 sin soltar el pedal | **Am7 · Lam7** (La–Do–Mi–Sol suenan juntas por el pedal y La es el bajo) |
| D32 | C mayor | C4 E4 A4 | **Am/C · Lam/Do** — vi, 1.ª inversión — no C6 sin quinta (regla a) |
| D33 | C mayor | D3 G3 C4 | **Gsus4/D** — no D7sus4: la 7sus4 exige la quinta (§2) |
| E1 | C mayor | G2 B3 F4 A4 E5 | **G13** (sin quinta ni novena), V13 |
| E2 | C mayor | D3 F3 C4 E4 G4 | **Dm11** (sin quinta), ii11 |
| E3 | C mayor | C3 E3 A3 D4 | **C6/9** (sin quinta), I6/9 |
| E4 | C mayor | F3 A3 E4 B4 | **Fmaj7(♯11)** (sin quinta), IVmaj7(♯11): el color lidio |
| E5 | C mayor | G2 F3 A3 C4 | **Fadd9/G**: el acorde completo gana a G11, al que le faltan dos notas (regla a). En pantalla: «también: G11». Los músicos lo escriben a menudo F/G. |

### 14.2 Tonalidad

| # | Acordes (1 compás cada uno) | Esperado |
|---|---|---|
| T1 | C – Am – F – G – C | **Do mayor** (escala madre Do; centro Do: primero, último y llegada desde Sol) |
| T2 | Am – F – C – G – Am | **La menor** (misma escala madre; el centro es La) |
| T3 | Am – Dm – E – Am | **La menor**; Mi suma +1 como V del relativo menor y no se marca como «fuera» (§4.4) |
| T4 | D – C – G – D | **Re mixolidio** (escala madre: Sol mayor; centro: Re) |
| T5 | Am7 – D7 – Am7 – D7 – Am7 | **La dórico** (escala madre: Sol mayor; centro: La, 9 puntos contra 6 de Re). Si el *vamp* terminara en D7, Re mixolidio quedaría cerca: se muestran los dos. |
| T6 | G – B – C – Cm – G (*Creep*) | **Sol mayor** (4 puntos contra 0 de Do mayor): B suma +1 por ser el V del relativo menor (Mi menor), Cm resta 3 |
| T7 | C – G (solo 2 acordes) | Sin sugerencia (faltan acordes: mínimo 4) |

### 14.3 Grados y técnicas de acordes fuera de la tonalidad

| # | Tonalidad | Progresión | Esperado |
|---|---|---|---|
| G1 | G mayor | G – B – C – Cm (*Creep*) | G = **I**; B = **V/vi** (dominante secundaria de Em, que resuelve de forma inesperada en IV); C = **IV**; Cm = **iv**, intercambio modal de Sol menor (su Mi♭ baja medio tono desde el Mi de C) |
| G2 | C mayor | C – A♭ – B♭ – C | A♭ = **♭VI** y B♭ = **♭VII**, prestados de Do menor; B♭ → C = cadencia mixolidia |
| G3 | C mayor | C – E7 – Am | E7 = **V7/vi** |
| G4 | A menor | Am – G – F – E | **Cadencia andaluza**: i – ♭VII – ♭VI – V |

### 14.4 Sugerencias

| # | Tonalidad | Acorde actual | Esperado |
|---|---|---|---|
| S1 | G mayor | G | Seguros, en este orden: **D (V), C (IV), Em (vi)** (D y C empatan en peso y en notas comunes; gana el orden de grados). Con sabor: Am (ii) y Bm (iii); ninguna variante de color como sugerencia suelta (§7.2b). Fuera: **Cm (iv)** y **F (♭VII)** con peso 5 (Cm primero: comparte Sol), luego **G7 (V7/IV)** con peso 4 y 3 notas en común. |
| S2 | C mayor | G7 | 1.º **C** con la plantilla 1 (cadencia auténtica); entre los seguros, **Am** con la plantilla 2 (cadencia rota). |
| S3 | A menor | E7 | 1.º **Am** (plantilla 1); 2.º **F** (plantilla 2, cadencia rota). |
| S4 | C mayor | F | Seguros: **C** (plantilla 3, plagal) y **G**. Fuera: **Fm (iv)** con +1 porque viene de IV. |
| S5 | D dórico | Dm | Seguro: **G (IV)** con la plantilla 6 (movimiento característico del dórico) y la 13 (contiene Si, la nota característica). |
| S6 | C mayor | C | Ninguna sugerencia del nivel 3 es diatónica; ninguna del nivel 1 está fuera de la escala. *(Prueba de propiedades sobre las 84 combinaciones de tónica y modo.)* |
| S7 | G mayor | G | Colores (§7.2b): **D → D7 · D9 · Dadd9**; **C → Cmaj7 · Cmaj9 · Cadd9**; **Em → Em7 · Em9 · Em(add9)**; **Bm → Bm7 · Bsus4** (el Do♯ y el Sol♯ no están). Préstamos con la escala de Sol menor: **Cm → Cm7 · Cm9 · Cm(add9)**, **F → F7 · F9 · Fadd9**. Dominante secundaria: **G7 → G9 · G13**. |
| S8 | G mayor | Am | **F♯dim → F♯m7♭5**. Ningún color repite el acorde actual. *(Prueba de propiedades sobre las 84 combinaciones: máximo 3 colores; las notas que añade cada uno están en la escala de referencia; en los acordes base de la tonalidad, el primero es una séptima.)* |

### 14.5 Voicings y exportación

| # | Caso | Esperado |
|---|---|---|
| V1 | Anterior C4 E4 G4; suena la sugerencia F | Voces de arriba **C4 F4 A4** (mueven 0 + 1 + 2 = 3 semitonos) y bajo **F3** |
| V2 | Anterior C4 E4 G4; suena G | Voces **B3 D4 G4** (1 + 2 + 0 = 3) y bajo **G3** (queda debajo de Si3, no choca) |
| V3 | Anterior C4 E4 G4; suena Am9 | Voces **C4 E4 G4 B4** y bajo **A3** (no el racimo B3 C4 E4 G4 A4) |
| V4 | Sin anterior: Cmaj9. Desde C4 E4 G4: G13 y Gadd9 | Cmaj9 **C3 · E4 G4 B4 D5**; G13 voces **B3 F4 A4 E5**; Gadd9 voces **B3 D4 A4** |
| V5 | Séptimas (§11.1c–d) | Desde B3 D4 G4: **Cmaj7 → C3 · B3 E4 G4** y **Dm7 → D3 · C4 F4 A4**. Desde C4 E4 G4: **Fmaj7 → F3 · C4 E4 A4** y **G7 → G3 · B3 D4 F4**. **Cmaj7/E → E3 · C4 G4 B4**. En ningún acorde de cuatro notas sin barra se repite la fundamental arriba, y ninguno deja dos voces de arriba a un semitono. |
| M1 | C – G – Am – F a 120 BPM, 1 compás cada uno | Archivo SMF tipo 1, 480 PPQ; 4 compases = 7 680 ticks = 8 segundos; 4 marcadores «C», «G», «Am», «F» |
| M2 | Proyecto «Mi Canción», sección «Coro» | Nombre del archivo: `mi-cancion-coro.mid` |

---

## 15. Decisiones tomadas (respuestas del autor, 2026-11-16)

1. **Notación:** solo anglosajona (C, Cm, Cmaj7), sin nombres latinos de acordes.
2. **Tonalidades empatadas:** F♯ mayor, G♯ menor y E♭ menor por defecto, con un botón para la otra escritura.
3. **Pedal:** cuenta para la detección; se activa con un botón «Pedal».
4. **Do–Mi–Sol–La sin la fundamental en el bajo:** se muestra como Am7/E, con «también: C6/E». Aprobado.
5. **Menor armónica como «segura»** (V, V7 y vii°7 en eólico): lo decide Claude → sí.
6. **Pesos de transición:** los fija Claude; el autor los validará de oído cuando el boceto tenga sonido. (♭ = bemol, baja medio tono; ♯ = sostenido, sube medio tono.)
7. **Niveles:** «Seguro», «Con sabor» (suena bonito) y «Arriesgado» (poco común).
8. **Préstamos del modo paralelo:** lo decide Claude → se mantiene la lista de §7.5.
9. **Canciones de ejemplo de los modos:** aprobadas. Hay que ampliarlas a **varias canciones populares por modo**, verificadas, para explicar qué pasa en cada uno.
10. **Tempo por defecto:** 120 BPM.
11. **Oncenas, treceavas y 6/9:** entran ya en la v0.1.
12. **Voicings sin fundamental:** en la v0.2, porque no es fácil (ver §2).

### Decisiones delegadas a Claude (2026-11-16, al construir el hito 1)

El autor dejó estas dudas a criterio de Claude. Mandan sobre el resto del texto, igual que las de arriba, y cada una tiene su prueba automática.

13. **Notas entre paréntesis de §1.4** (la 3.ª de la oncena, la 9.ª de maj7♯11, la ♯11 de maj13): si no suenan, **no cuentan como omitidas** en la regla a de §3.4. Así Do–Sol–Si♭–Re–Fa es **C11** (no B♭6/9/C) y Do–Mi–Sol–Si–Re–La es **Cmaj13** (no Am11/C). E5 sigue dando Fadd9/G.
14. **«También se puede leer como…»** (§3.4.5): se muestra la segunda lectura si no omite notas **o si su fundamental está en el bajo** (caso E5: Fadd9/G, «también: G11»).
15. **Diatónicos de peso 1:** van al final de «Con sabor» (bajo «Ver más»), no en «Arriesgado», para cumplir S6: el nivel 3 queda solo para acordes de fuera de la tonalidad. Además, en la regla general de los otros modos, **una tríada disminuida nunca pasa de peso 3** (no puede ser «Segura»), igual que en las tablas de mayor y menor.
16. **Explicaciones:** la plantilla 13 (nota característica) solo se usa en los modos que no son mayor ni menor. Se añade una variante de la 8 para la quinta ascendente (I → V): «La fundamental sube una quinta, de {raizA} a {raizB}: abre la frase y deja ganas de volver.» Las variantes de color usan siempre la plantilla 12.
17. **«Con sabor», orden:** hasta dos diatónicos de peso 2–3, luego la primera variante de color (orden: sus2, sus4, add9, 6, 6/9, novenas, oncenas, treceavas, repartidas entre los acordes seguros) y después el resto.
18. **Acorde actual fuera de la tonalidad** (Fm en Do mayor): como no tiene fila en las tablas de §7.3, se usa la regla general por movimiento de la fundamental.
19. **Erratas:** en E1, G13 suena sin quinta pero **con** novena (La). Las sugerencias son tríadas; un acorde actual con séptima usa la fila de su tríada.
20. **Textos añadidos** (en `packages/theory/locales/`): colores del préstamo en menor («brillo dórico» para el IV, «luz de picardía» para el I), los «añadidos» de la plantilla 12, «medio tono» en la 11 y las frases de §8.3 para dominantes secundarias y acordes cromáticos.
21. **El mismo acorde en la guitarra** (`guitar.ts`, añadido el 2026-11-16 a pedido del autor): afinación estándar (E A D G B E), trastes 0 a 12. Una postura vale si la sostiene una mano: **cuatro dedos como máximo** (la cejilla cuenta como uno, y no puede haber una cuerda al aire por debajo de ella), **cuatro trastes de ancho**, sin cuerdas mudas entre las que suenan, con el bajo del acorde (o la nota tras la barra) en la cuerda más grave que suena, y sin cuerdas al aire más allá del traste 4. Debe sonar todo el acorde; en acordes de cinco notas o más se puede omitir la quinta. Se ordenan por facilidad (posición baja, más cuerdas, menos dedos, cuerdas al aire) y se ofrecen hasta cuatro, **cada una en una zona distinta del mástil**. Las posturas de C, G, D, A, E, Am, Em, Dm, F, E7, G7, Am7, Cmaj7 y C/G son las de cualquier método (pruebas en `guitar-staff.test.ts`).
22. **Armadura y pentagrama** (`staff.ts`): la armadura es la de la escala mayor de la que sale el modo (Re dórico no lleva ninguna, como Do mayor). En el pentagrama, las notas se escriben como las deletrea el acorde (§1.2), y solo llevan alteración (sostenido, bemol o becuadro) cuando la armadura no la dice ya.

## 16. Para la implementación (notas a Fable)
- El motor es un paquete aparte (`@tonetoste/theory`, MIT) sobre **Tonal.js**, sin dependencias de la interfaz ni del navegador. Se puede usar `Chord.detect` de Tonal como referencia, pero **el desempate de §3.4 manda**: si Tonal da otro orden, se reordena.
- Todos los textos de §8 van en archivos de traducción (es/en), no en el código.
- Los casos de §14 se escriben como pruebas automáticas **antes** de implementar (primero fallan y luego pasan).
