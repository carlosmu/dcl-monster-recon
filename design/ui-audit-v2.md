# Auditoría de UI — Monster Recon V1 → V2

Fecha: 2026-11-29 · Rama: `v2` · Base: tag `v1.0.0`

Tarea del roadmap: *Semana 1 → UI existente → Auditar todas las interfaces actuales.*
Alcance: solo lectura del código. No se modificó nada. Los puntos marcados **(verificar)** son
deducciones del código que hay que confirmar en el Explorer (desktop Unity) y en mobile.

---

## 1. Mapa actual

### Archivos de UI

| Archivo | Líneas | Qué contiene |
|---|---|---|
| `src/ui.tsx` | 3016 | **Todo**: estado del juego, lógica de Memory Match, puntuación, audio, handlers de red, animaciones, y el árbol JSX completo de todas las pantallas |
| `src/weeklyRewards.tsx` | 476 | Botón de entrada y panel de Weekly Rewards. **Desactivado** (`WEEKLY_REWARDS_ENABLED = false`) |
| `src/bitmapFont.tsx` | 327 | `BitmapText`: fuente bitmap, un `UiEntity` por glyph |
| `src/critterRain.tsx`, `spider.tsx`, `bat.tsx` | ~235 | Lluvia de arañas/murciélagos (Halloween). **Desactivado** (`CRITTER_RAIN_ENABLED = false`) |
| `src/splash.tsx` | 40 | Imagen a pantalla completa al iniciar: 2 s fija + 2 s de fade |

Un solo `ReactEcsRenderer.setUiRenderer(MemoryMatchUi, { virtualWidth: 1920, virtualHeight: 1080, screenInset: 'none' })`.

### Pantallas y overlays

| Elemento | Cuándo se ve | Cómo se cierra |
|---|---|---|
| Header: score + timer/"Paused" (izq.), Leaderboard + Codex (der.) | **Siempre** | — |
| Botón Play (pulso + glow + spinner) | `screen === 'hidden'` y el jugador está en el área de juego | Al pulsarlo |
| Checkpoint Select (grilla 5×4) | Play con más de 1 nivel desbloqueado | X → `closeCheckpointSelect` |
| Board (Memory Match) + barra de progreso 1/2/3 + countdown + "MATCH!" | `screen === 'board'` | X → `closeBoard` (vuelve a Checkpoint Select) |
| Monster Codex | Icono del header | X → `closeInventory` |
| Weekly Leaderboard (top 10) | Icono del header | X → `closeLeaderboard` |
| Weekly Rewards panel | (desactivado) | X → `closePanel` |
| Toasts: Board complete / Mission / Collected / Not collected / Reward claimed | Fase de victoria y persecución | Automático por tiempo |
| Monstruo + spinner al centro | Collected / Reward claimed | Automático |
| "Time's up" | Timeout del tablero | Automático (3 s) |
| Feed de notificaciones (derecha) | Eventos de otros jugadores | Automático (10 s) |
| Barras de cine | Tutorial del checkpoint 1 | Automático |
| Splash | Inicio de escena | Automático (4 s) |
| Debug: error capturado, estado del servidor, info del canvas | Preview / errores | — |

---

## 2. Hallazgos

Severidad: 🔴 bug o bloqueante para V2 · 🟠 problema real, no bloqueante · 🟡 deuda / limpieza

### Arquitectura

**A1 🔴 — Lógica de juego y presentación mezcladas en un solo archivo.**
`ui.tsx` contiene `flipCell` (reglas y puntuación), el loop de timers, audio, mensajes de red y el
JSX. El roadmap pide "separar la lógica de juego de la presentación" y un "motor de combate
independiente de la UI". Agregar Battle, Rankings y Challenges a este archivo lo haría inmanejable.

**A2 🔴 — La navegación es una máquina de estados implícita, repartida en varias variables.**
Lo que se ve en pantalla depende de `screen`, `previousScreen` (un solo nivel), `panelOpen` (en
otro módulo), `toastPhase`, `gameOver`/`won`/`countdownStart` y `isTutorialCinematicActive()`.
Nada impide que dos de ellas muestren cosas a la vez. Las tres funciones `closeCheckpointSelect`,
`closeInventory` y `closeLeaderboard` son idénticas, y `closeBoard` hace otra cosa.
Esta es la causa de fondo de "superposición de ventanas" y "comportamiento de apertura/cierre".

**A3 🟠 — Marco de ventana duplicado 4 veces.**
Board, Checkpoint Select, Codex y Leaderboard repiten el mismo bloque: frame nine-slice + padding +
botón X + título. Weekly Rewards lo recibe por props. El X del Board usa `top: 10.8 / right: 7.68`
y el de los demás `top: 8 / right: 8`, así que la misma X está en sitios distintos según la ventana.
Es el primer candidato a componente reutilizable (`Window`).

### Escalado y posicionamiento

**A4 🟠 — Mezcla de unidades.** Conviven px virtuales, `%`, `vh` y `vw`. Los propios comentarios
del código documentan que `%`/`vh`/`vw` no pasan por el factor de escala virtual y que mezclarlos
ya causó bugs. Siguen usando `vh`: la barra de progreso de tableros, la posición del feed de
notificaciones (`top: '20vh'`, `right: '2vh'`) y su animación de entrada.

**A5 🟠 — Solo se dimensiona el ancho, nunca el alto.** `canvas_main` tiene un ancho fijo en px
(768) y un alto `'100%'` real. Todo se calcula a partir del ancho, así que en pantallas con otra
proporción el contenido puede no caber en vertical. Hoy se tapa con tres parches: `overflow: 'hidden'`
en el tablero, `BOARD_GRID_WIDTH_FRACTION_MOBILE_TALL = 0.7` y un tope de 80 px en los iconos del
Codex. Es la causa de fondo de los problemas de escalado.

**A6 🟠 (verificar) — Ancho de `canvas_main` fijado a 1920 en mobile.**
`getCanvasMainWidthPx()` multiplica por 1920. Según la skill `build-ui`, desde la SDK 7.26 el
renderer usa un canvas virtual de 1600×720 en mobile aunque se le pase 1920×1080. Si es así, en
mobile la columna ocupa el 48 % de la pantalla y no el 40 %, y los cálculos derivados no coinciden.

**A7 🟠 — `screenInset: 'none'`.** La UI ignora el área segura (notch, barra de estado). Funciona
porque `canvas_main` está centrada, pero el feed de notificaciones (pegado a la derecha y bajando
desde 20vh) puede caer bajo los botones de acción de mobile (abajo a la derecha) cuando hay 4
notificaciones apiladas **(verificar)**.

**A8 🟠 (verificar en Unity) — `Label`s sin caja explícita.** Según la skill, en el Explorer Unity
un `Label` sin `width`/`height` no ocupa espacio y se superpone. Afectados: "MATCH!", la nota de
reset del leaderboard (sin `height`), el nombre en el leaderboard (`width: 'auto'`) y las etiquetas
de debug.

**A9 🟠 (verificar) — Nine-slice en mobile.** Todas las ventanas usan `frame_02.png` en
`nine-slices`. La skill indica que el cliente mobile todavía no implementa nine-slice y repite la
textura en mosaico. Hay que confirmar en un Moto G cómo se ve el marco.

### Superposición y flujo de ventanas

**A10 🔴 (verificar) — Tablero "fantasma" al abrir el Codex o el Leaderboard durante la persecución.**
Secuencia en el código:
1. Al terminar el tablero 3, `screen` sigue en `'board'` (con `won = true`) y empieza la persecución.
2. El jugador abre el Codex: `showInventory()` guarda `previousScreen = 'board'`.
3. Se atrapa el monstruo: `resetToIdleAfterChase('inventory')` pone `screen = 'inventory'` pero **no limpia `previousScreen`**.
4. El jugador cierra el Codex: `closeInventory()` vuelve a `'board'` con `won = false` y `gameOver = false`.

Resultado probable: se vuelve a dibujar el tablero anterior y el timer corre desde el valor que dejó
la persecución, lo que lleva a un "Time's up" falso. `closeBoard()` y la rama "Not collected"
tampoco limpian `previousScreen`.

**A11 🟠 — El toast de misión se superpone al Codex o al Leaderboard.** Durante la persecución se
pueden abrir el Codex o el Leaderboard: el toast "Mission" y la persecución siguen corriendo encima,
mientras el header muestra "Paused" aunque la persecución avanza.

**A12 🟠 — El HUD no se oculta cuando debería.** El header (score, timer e iconos) se ve siempre:
durante el splash (debajo), durante las barras de cine del tutorial, durante las celebraciones y
fuera del área de juego. Es el punto "Ocultar el HUD cuando corresponda" del roadmap.

**A13 🟡 — El control de música solo existe dentro del tablero.** No hay forma de silenciar la
música ambiente fuera de él.

### Legibilidad y controles

**A14 🟡 — Áreas táctiles correctas en general.** Iconos del header 90 px, X 77 px, celdas del
selector ~121 px, cartas 114–143 px en desktop y ~120 px en mobile. Todas superan el mínimo de ~48 px.

**A15 🟠 — Dos sistemas de texto.** `BitmapText` (estilo de marca) se usa para títulos, score y
toasts, y `Label` para el leaderboard, las descripciones y "MATCH!". `BitmapText` crea un
`UiEntity` por carácter que se recalcula cada frame. "Board progression:" son 18 entidades.
Hay que medir su costo en Moto G41/G75.

**A16 🟡 — Textos de UI en inglés y hardcodeados**, y `MONSTER_NAMES` es una lista aparte de
`COLLECTIONS`. Para varias colecciones, los nombres (y los futuros tipo, nivel y descripción)
deberían vivir junto a los datos de cada colección.

### Preparación para V2

**A17 🔴 — No hay sitio para 5 accesos de navegación.** La columna derecha del header mide 384 px y
tiene 2 iconos de 90 px. Caben 4 como mucho y muy justos. Collect, Codex, Battle, Rankings y
Challenges no caben. Hace falta un nuevo layout de navegación (es una decisión de diseño, ver §4).

**A18 🟠 — Colecciones: el modelo de datos sí está preparado, la UI no.**
- ✅ `COLLECTIONS` / `RESOLVED_COLLECTIONS` ya asignan rangos de slots globales y contiguos por colección. Una colección nueva al final no renumera las anteriores.
- ❌ La grilla de Checkpoint Select es fija (5×4 para los 20 niveles), sin concepto de colección ni progreso por colección.
- ❌ `CODEX_GROUPS` supone exactamente 4 rarezas en un layout fijo de 3 filas. Con 2 colecciones se apilarían 6 filas que no caben.
- ❌ Los estados de nivel solo son "desbloqueado" (número) y "bloqueado" (candado). No se distingue "completado".

**A19 🟡 — Weekly Rewards está desactivado pero completo** (panel, estados de carga y error,
validación en servidor). Es una buena base para reutilizar en **Challenges**.

### Restos de código y configuración

**A20 🟠 — Flags de debug activos en producción.** `DEBUG_DUMP_BEST_TIMES = true` (marcado
"TEMP") hace que cada cliente pida todos sus best times al cargar, también en producción.
`DEBUG_FORCE_WEEKLY_REWARDS_HINTS = true`. `DEBUG_CANVAS_INFO = true` está bien porque solo
actúa en preview.

**A21 🟡 — Audio de Halloween todavía activo.** `TIMEOUT_CLIP` y `PRIZE_CLIP` apuntan a los
`*_halloween.mp3`, aunque el último commit fue "hide halloween". El monstruo 20 se llama
"Halloween Pumpkin". **(Decisión tuya: ¿quedan así?)**

**A22 🟡 — ~13 constantes muertas** de la migración anterior de `vw` a px:
`CLOSE_BUTTON_HEIGHT_VW`, `MUSIC_BUTTON_SIZE`, `CANVAS_MAIN_BODY_HEIGHT_FRACTION`,
`HEADER_RIGHT_ICON_SIZE`, `HEADER_RIGHT_ICON_HEIGHT_VW`, `HEADER_LEFT_ICON_WIDTH`,
`HEADER_LEFT_ICON_HEIGHT_VW`, `STAT_ICON_SIZE_VW`, `SCORE_FONT_SIZE_VW`, `TIMER_FONT_SIZE_VW`,
`CHECKPOINT_SELECT_ROW_HEIGHT_VW`, `CHECKPOINT_SELECT_LOCK_ICON_SIZE_VW`, `LEADERBOARD_LIST_WIDTH_PX`.
Además, la migración `requestRestore` y `migrationSnapshot.json` siguen marcados como TEMP.

**A23 🔴 — Riesgo con el Creator Hub.** Según la skill `build-ui`, la primera vez que el editor de
UI 2D del Creator Hub abre la escena, **hace backup de `src/ui.tsx` a `src/ui.tsx.bak` y lo borra**.
Como la escena tiene `source.origin: creator-hub`, hay que evitar entrar al modo 2D UI, o salir de
`src/ui.tsx` como parte del refactor (ver D1).

---

## 3. Qué se puede reutilizar

| Pieza | Dónde está | Uso en V2 |
|---|---|---|
| Frame `frame_02.png` + nine-slice + X | ui.tsx (×4) | Componente `Window` común para todas las pantallas |
| `BitmapText` + fuentes germ_one (blanca, marrón, roja) | bitmapFont.tsx | Títulos y números de todas las pantallas (identidad visual) |
| `renderMonsterIcon`, `getUvsForPrizeQuadrant` | ui.tsx | Codex, selección de equipos y cartas de combate |
| `renderRarityBlock` | ui.tsx | Codex rediseñado y selector de monstruos |
| Sistema de toasts (`showToast` / `hideToast`, easings, shake) | ui.tsx | Feedback de combate y de desafíos |
| `renderSpinner` + monstruo con pulso | ui.tsx | Momento de recompensa y capturas raras |
| Feed de notificaciones + caché de caras de perfil | ui.tsx, leaderboardProfileCache.ts | Rivalidades ("te atacó X") |
| Filas del leaderboard | ui.tsx | Battle Leaderboard |
| `COLLECTIONS` / `RESOLVED_COLLECTIONS` | ui.tsx | Base para varias colecciones |
| Panel de Weekly Rewards (estados de carga, error y claim) | weeklyRewards.tsx | Base de Challenges |
| Countdown 3-2-1 | ui.tsx | Antesala del combate |
| Cámara de celebración y emotes | celebration.ts | Victoria en combate |

---

## 4. Decisiones que necesito de ti antes de tocar código

**D1 — Formato de la UI.** Propongo seguir con UI "coded" (la grilla del tablero, el leaderboard,
el feed y los equipos dependen de datos dinámicos, así que el formato editable del Creator Hub
obligaría a desenrollar todo), pero **partir `ui.tsx` en módulos** fuera de `src/ui/` (por ejemplo
`src/hud/`, `src/screens/`, `src/game/`) para que el editor 2D no los tome como suyos.
¿Te parece, o quieres que la UI sea editable desde el Creator Hub?
→ **Decidido (2026-11-29): coded modular, fuera de `src/ui/`.**

**D2 — Navegación para 5 accesos** (Collect, Codex, Battle, Rankings, Challenges). Opciones:
barra inferior centrada, rail lateral derecho, o un header en dos filas. Es diseño, así que lo
decides tú (puedo hacer mockups).
→ **Decidido (2026-11-29):** la acción principal no va en la esquina. Es un botón grande en el
centro y abajo ("Catch the <monstruo>" / "Level N", con la silueta del monstruo), porque "Play" no
decía qué hacía. La navegación secundaria va en una fila de 4 botones arriba a la derecha:
Codex, Battle, Rankings y Challenges. Battle y Challenges van con candado hasta que existan.
El score y el timer van centrados arriba de la columna, y el feed de notificaciones va en el
borde derecho, debajo de la fila.

**D3 — Audio y monstruo de Halloween** (A21): ¿se quedan o se vuelve al audio normal?

**D4 — Columna central al 40 % del ancho.** ¿Se mantiene este layout de "columna segura" para
todas las pantallas de V2, o la pantalla de combate (dos equipos enfrentados) puede ser más ancha?
→ **Decidido (2026-11-29):** la columna pasa al 45 % del ancho virtual, con un mínimo de 760 px
(864 px en desktop y 760 px en mobile), como en `claim-bite`. El footer de debug ahora flota y
ya no le quita alto a la columna.

---

### Referencia de espacio: `claim-bite` (2026-11-29)

Las restricciones de mobile se relajaron. Este es el espacio que usa `claim-bite` y que podemos usar
también aquí (canvas virtual 1920×1080, `screenInset: 'none'`):

- **Columna central** de 45 % del ancho (aquí hoy es 40 %). Los paneles grandes tienen un mínimo de
  760 px y desbordan la columna por igual a ambos lados, porque en mobile (1600×720) la columna se
  queda en ~640 px.
- **Esquina superior derecha:** una fila de botones cuadrados de 64×64 con 8 px entre ellos,
  separados del borde derecho 32 px en desktop y 48 px en mobile, centrados en la altura del HUD
  (pill de 80 px).
- **Borde derecho, debajo de esa fila:** una pila de tarjetas de 352 px de ancho (5 botones + 4
  espacios), con el mismo margen derecho.

Dirección acordada: iremos moviendo cosas hacia esa esquina derecha. (Relacionado con D2 y D4: la
forma final de la navegación sigue pendiente.)

## 5. Orden propuesto para el resto de "UI existente" (Semana 1)

Una tarea a la vez, cada una verificable con `tsc` y en el Explorer:

1. ✅ (hotfix `v1.0.1`) **Arreglar A10/A11** (estado de navegación): un solo `openScreen()` / `closeScreen()` que limpie `previousScreen` y bloquee los overlays incompatibles. Es un bug real de V1 y se puede publicar en `master` como hotfix.
2. ✅ (hotfix `v1.0.1`) **Desactivar `DEBUG_DUMP_BEST_TIMES`** (A20). También es hotfix.
3. ✅ **Partir `ui.tsx`** según D1, sin cambiar comportamiento: primero mover y después cambiar.
   Quedó así: `src/game/` (`collections`, `audio`, `gameFlow`) para datos y lógica, y `src/hud/`
   (`atlas`, `layout`, `anim`, `components`, `MemoryMatchUi`, `setupUi`, `screens/*`) para la presentación.
4. ✅ **Componente `Window`** (A3) y unificación de la X.
5. ✅ **Unidades y altura** (A4/A5/A6): todo en px virtuales y medir también el alto disponible.
6. ✅ **Reglas de visibilidad del HUD** (A12).
7. ✅ **Pase de `Label`s** (A8): cajas explícitas en "MATCH!", leaderboard y debug. Pendiente de lo que observes en el Moto G: nine-slice en mobile (A9) y costo del texto bitmap (A15).
8. ✅ Limpieza de constantes muertas (A22) y del código de la migración de mundo. Se mantiene la calibración de tiempos (DEBUG_DUMP_BEST_TIMES) para la nueva colección.

Después de esto vendría "Navegación principal", que depende de D2.
