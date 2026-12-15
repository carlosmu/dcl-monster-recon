# Monster Recon — Contexto completo de la UI (para pedir sugerencias de mejora)

> Pegar este documento entero en ChatGPT. Idealmente adjuntar también capturas de cada pantalla
> (desktop y mobile). Al final están las preguntas concretas.

---

## 1. Qué es el juego

**Monster Recon** es un minijuego dentro de **Decentraland** (mundo 3D social, jugable en navegador,
cliente de escritorio y app mobile). El jugador camina con su avatar por un campamento en un bosque.

Bucle principal:

1. **Collect (Memory Match):** el jugador pulsa COLLECT y juega un nivel = 3 tableros de memoria
   seguidos (dar vuelta cartas y emparejarlas contra reloj). Los tableros crecen de 3×2 a 5×4 y el
   tiempo se acorta. Hay 40 niveles repartidos en 2 colecciones (Vegetables e Insects, 20 monstruos cada una).
2. **Captura:** al completar el nivel, el monstruo de ese nivel aparece en el mundo 3D y salta de un
   lugar a otro cada pocos segundos. El jugador tiene 5 oportunidades (saltos) para llegar caminando hasta él.
   Si lo alcanza, entra en su **Monster Codex**.
3. **Codex:** colección por rareza (Common 8, Rare 6, Exotic 4, Epic 2 por colección). Cada monstruo
   tiene **tipo** (Strength / Instinct / Focus, triángulo piedra-papel-tijera), **nivel** (sube con las
   capturas repetidas) y descripción.
4. **Battle (PvP asíncrono):** con al menos un monstruo de cada tipo se desbloquea Battle. El jugador
   arma un **equipo de defensa** de 3 monstruos (uno de cada tipo, en orden) que lo defiende cuando no está.
   Para atacar, camina hasta una **mesa de pelea** en el mundo, elige un rival y juega 3 rondas: en cada
   ronda elige una carta de su mano; la del rival se revela y gana el mayor nivel (+5 para el tipo fuerte), luego capturas.
   Ganar da estrellas (+3), perder resta (−1). Las estrellas definen el rango (Beginner / Intermediate / Advanced).
   La pelea también se ve en 3D sobre la mesa para los jugadores cercanos.
5. **Rankings:** leaderboard semanal (reset lunes 10:00 UTC) con dos pestañas: Memory Match (puntos) y
   Battle (estrellas ganadas en la semana, una tabla por rango).
6. **Challenges:** desafíos semanales (p. ej. "Complete 3 levels", "Win 2 fights") con barra de
   progreso. Todavía **no dan recompensa**.

Todo el progreso vive en un servidor autoritativo. Textos de la UI: solo en inglés.

---

## 2. Restricciones técnicas (importantes para que las sugerencias sean viables)

- La UI se hace con **React-ECS de Decentraland SDK7**: un árbol tipo React con `UiEntity` (caja flexbox
  Yoga), `Label` (texto) y `uiBackground` (color, textura con UVs de un atlas, o nine-slice).
- **Canvas virtual** de 1920×1080 en desktop; en mobile el SDK lo reemplaza por **1600×720**. Todo se mide en px virtuales.
- La UI se dibuja **encima del mundo 3D**: no hay pantalla negra de fondo; el jugador sigue viendo su
  avatar y el campamento detrás.
- **No hay** transformaciones (scale/rotate), ni transiciones CSS, ni sombras, ni gradientes, ni blur.
  Todas las animaciones se hacen a mano cada frame cambiando width/height/posición/color (pulsos,
  "flip" de cartas aplastando el ancho, shakes con offset).
- `borderRadius`, `borderWidth` y `borderColor` sí existen.
- **Mobile (cliente Godot):** no soporta fuentes custom (cae a serif), puede no soportar nine-slice
  (repite la textura) e ignora el tinte de color en texturas. Por eso el feedback se hace con bordes,
  tamaños y colores de caja, no tiñendo imágenes.
- Input: clic de mouse o tap. No hay hover útil en mobile. No hay scroll en las ventanas (las listas se paginan con flechas).
- En desktop, a la derecha y abajo hay controles propios de Decentraland (chat, minimapa, botones de
  acción en mobile) que la UI no debe tapar.
- Arte: dos atlas de sprites (`atlas_01`, `atlas_02`), un marco de pergamino (`frame_02.png`,
  nine-slice), hojas de cartas del tablero y hojas de retratos de monstruos (con versión silueta
  "no capturado"). **Mucho arte es placeholder** (ver §6).
- Fuente: **Germania One** (estilo display, gruesa) para todo el texto del juego.

---

## 3. Lenguaje visual actual

Conviven **tres estilos**:

1. **Pergamino** (ventanas grandes: tablero, selector de niveles, Codex, Battle, Rankings, Challenges,
   tutorial): marco nine-slice de pergamino claro, título y textos en marrón oscuro `#2c180b`, botón X
   redondo arriba a la derecha.
2. **Popups oscuros "claim-bite"** (toasts, popups de match, panel de nivel completado, ficha de
   monstruo, botones de texto, HUD de pelea, resultado de pelea): fondo `#1C1714` al 82 %, borde fino
   dorado `#C99535`, radio 8 px, texto blanco. Ganar = dorado, perder = rojo claro.
3. **Placas de madera** (barra HUD superior): placas marrones estiradas (placeholder) con iconos y números blancos.

Colores de feedback: verde `#66ff33` (acierto, tiempo OK), rojo `#e53935` (error, poco tiempo),
dorado (selección / victoria), rojo `#be1e1e` (mensajes de error, badges).

---

## 4. Layout general de la pantalla

```
┌──────────────────────────────────────────────────────────────────────────────┐
│            [♪][ Score ][ Colección + "Level N" ][ 3/20 ]   [Codex][Battle][Rankings][Challenges]
│                                                              (iconos 80px con label debajo)
│                      ┌──────── columna central ────────┐    ┌ feed de notificaciones ┐
│                      │  (45 % del ancho, mín. 760 px)  │    │ [avatar] Nombre         │
│                      │                                 │    │          "Earned 120…"  │
│                      │   aquí se abren las ventanas    │    └────────────────────────┘
│                      │                                 │
│                      │          [  COLLECT  ]          │  ← botón principal, abajo al centro
│                      └─────────────────────────────────┘
└──────────────────────────────────────────────────────────────────────────────┘
```

- **Columna central** (`canvas_main`): todas las ventanas se abren aquí, centradas.
- **Barra HUD** (arriba, centrada en la columna), dos modos:
  - Explorando: `[♪ música] [Score] [badge de colección: ícono + nombre + pastilla verde "Level N"] [progreso: silueta del próximo monstruo + "8/20"]`.
  - En un tablero: `[♪] [Score] [Timer: ícono + "17s" + barra de tiempo verde→roja] [pips 1·2·3 de tablero]`.
    Si hay una ventana abierta encima del tablero, el timer dice "Paused" parpadeando.
  - En pelea: se reemplaza por el **HUD de pelea** (ver §5.9).
- **Navegación secundaria** (esquina superior derecha, fuera de la columna): 4 iconos con texto:
  Codex · Battle · Rankings · Challenges. Battle muestra candado hasta tener un monstruo de cada tipo
  (al tocarlo aparece el hint "Catch one monster of each type") y un badge rojo con el número de
  defensas no vistas.
- **Feed de notificaciones** (borde derecho, bajo la navegación): tarjetas negras al 85 % con avatar
  grande, nombre del jugador y acción ("Earned 120 points", "Caught the Rogue Tomato", "Achieved a new
  Best Time"). Entran deslizando, duran 10 s, se apilan.
- **Botón principal** abajo al centro: placa verde 400×130 con texto **COLLECT**, con glow pulsante y
  un spinner detrás al entrar al área de juego. Cerca de una mesa de pelea dice **FIGHT**.
  Fuera del área de juego se reemplaza por el cartel "Walk into the camp to start collecting".

### Reglas de visibilidad del HUD

| Momento | Barra HUD | Navegación esquina | Feed |
|---|---|---|---|
| Splash / cinemática del tutorial | no | no | no |
| Cámara de celebración (3 s) | sí | no | no |
| Tablero abierto | sí | no | no |
| Tutorial de combate | sí | no | sí |
| Secuencia de victoria, persecución, "Time's up" | sí | no | sí |
| Resto | sí | sí | sí |

---

## 5. Pantallas y overlays, uno por uno

### 5.1 Splash
Imagen a pantalla completa (thumbnail del juego) 2 s fija + 2 s de fade. HUD oculto mientras tanto.

### 5.2 Selector de niveles (ventana pergamino)
- Título: nombre de la colección ("Vegetables").
- Cabecera: `<   8/20 caught   >` (flechas = círculos violetas placeholder con "<" ">") para cambiar de colección.
- Grilla 5 columnas × 4 filas, celdas 5:4 con borde redondeado:
  - **Completado:** retrato del monstruo + badge oscuro con el número ("07").
  - **Disponible:** número grande marrón en marco verde; el siguiente a jugar con marco más grueso.
  - **Bloqueado:** candado.
- Al nuevo jugador lo manda directo al nivel 1 sin pasar por aquí.

### 5.3 Tablero Memory Match
- Antes: cuenta regresiva **3-2-1** en un círculo, cada número creciendo.
- Ventana pergamino con título "Vegetables - Level 3", X para salir.
- Grilla de cartas cuadradas (dorso del atlas / cara de la hoja de cartas), tamaño calculado para
  que entren por ancho y por alto.
- Feedback:
  - **Acierto:** copia de la carta crece (×1.22) con marco verde grueso que luego se encoge;
    popup oscuro "+10" subiendo y debajo "DOUBLE!" (2.º acierto seguido) o "COMBO!" (3.º+).
  - **Error:** marco rojo + shake lateral mientras las cartas siguen boca arriba.
- Debajo de la ventana: placa oscura `Mismatches: 2 | Best Time: 12.4s`.
- HUD: timer con barra; últimos 10 s el número parpadea blanco/rojo y "late" (crece ×1.4 cada segundo).
- Fondo de toda la pantalla oscurecido al 20 % mientras hay tablero.
- **Time's up:** caja negra centrada "Time's up" (3 s) → vuelve al selector.

### 5.4 Nivel/tablero completado
Panel oscuro centrado **"Board complete!"**: líneas que aparecen de a una contando hacia arriba —
Pairs +N, Time bonus +N, Errors (n) −N, línea dorada, **Total** — y badge "New best time: 9.8s".
Se cierra solo a los 5 s.

### 5.5 Persecución del monstruo (toast abajo)
Toast oscuro que sube desde abajo: retrato chico del monstruo + "Collect the monster!" + 5 pips dorados
(oportunidades restantes) + distancia en vivo "12 m" + barra de tiempo del salto actual (verde → roja).
Si el monstruo salta antes de que llegues, el toast tiembla.
- **Capturado:** spinner gigante girando + retrato grande pulsando en el centro de la pantalla, toast
  "Rogue Tomato Collected!", cámara cinemática orbitando al avatar con un emote de celebración.
- **No capturado:** toast "Monster Not Collected / Replay level 3 to try again".

### 5.6 Monster Codex (ventana pergamino)
- Título "Monster Codex"; cabecera `<  Vegetables 8/20  >`.
- Filas por rareza: "Common 3/8", "Rare 2/6", y "Exotic" + "Epic" lado a lado. Cartas de máx. 80 px de ancho.
- Carta capturada: retrato con esquinas: tipo (inicial **S / I / F**, placeholder), "Lv3", "x5" capturas.
  No capturada: silueta oscura sin esquinas.
- Tap en un monstruo → **ficha** (popup oscuro sobre fondo oscurecido): retrato grande, nombre,
  "Rare | Instinct", "Level 3 | Captures x5", descripción, "Tap anywhere to close".
  No capturado: silueta, "???", rareza y "Catch it on level 12".

### 5.7 Battle (ventana pergamino)
- Panel de rango: "Beginner  12 stars", barra dorada hacia el siguiente rango, "8 stars to Intermediate",
  y a la derecha "Won 4  Lost 2  Draws 1".
- Fila **Defence**: texto "Guards you while you are away." + 3 posiciones de carta (o "?" vacío) + botón Set/Edit.
  - Editando: debajo aparece un picker con todos los monstruos capturados (10 por fila); tocar uno lo
    agrega (reemplaza al de su tipo), tocar dos posiciones las intercambia; Save / Cancel.
    La selección se marca con marco dorado.
- Botones: **Find a rival** · **History (2 new)** · **How to battle**.
- **History** (misma ventana): filas "5m ago | Pepe attacked you | Defeat −1 / W L L | Replay | Revenge".
  Las defensas no vistas llevan "NEW". Botón Back.
- Fuera de una mesa de pelea aparece "Walk to a fight table to attack." y Attack/Revenge quedan deshabilitados.

### 5.8 Selector de rival (ventana corta pegada abajo)
Se abre desde el botón FIGHT junto a una mesa; ventana baja para que se siga viendo el avatar.
- Filtros por rango (pastillas): All · Beginner · Intermediate · Advanced (dorado = seleccionado).
- 3 tarjetas por página con flechas circulares: foto de perfil redonda, nombre (cortado a 14 car.),
  rango y posición semanal "#3", "15 stars  You 2-1", botón **Attack** o texto "Attacked today".
  El primero es un rival de práctica ("Training Scout", "Practice").

### 5.9 Pelea en vivo (sin ventana)
- **Arriba (HUD de pelea):** barra oscura: [cara + nombre del jugador] [3 cartas boca abajo] **VS**
  [3 cartas del rival] [cara + nombre del rival]. Cada ronda jugada se da vuelta: ganador con marco
  dorado, perdedor oscurecido, WIN/LOSE/DRAW debajo. "Final!" antes de la última ronda.
- **Abajo (la mano):** pastillas para elegir tipo (Strength / Instinct / Focus, solo los no jugados) +
  una carta grande (170 px) con el nombre arriba, entre dos flechas grandes que muestran en miniatura
  la carta anterior/siguiente de ese tipo + botón **Fight!**.
- **Centro (el choque):** panel oscuro "Round 2": tu carta vs la del rival boca abajo; la del rival se da
  vuelta, chocan (se acercan y vuelven), el ganador crece, el perdedor se oscurece, WIN (dorado) / LOSE
  (rojo) y el motivo ("by type", "by level", "by captures"). Mismo choque en 3D sobre la mesa.
- **Resultado:** panel oscuro 720 px: título que "salta" (**Victory!** dorado / **Defeat** rojo / Draw),
  "Ana vs Pepe", y línea por línea: "1. Rogue Tomato Lv2 vs Spicy Pepper Lv1: WIN by type", …,
  "Rounds won 2 - 1", "Upset! You beat a stronger team", "+3 stars", y al final **Continue**.

### 5.10 Tutorial (ventana pergamino, pasos)
Welcome! ("Catch monsters by playing Memory Match. Then build a team…", 3 cartas prestadas, Try a battle / Skip)
→ Types (triángulo explicado en texto) → Order (rival arriba, tus 3 abajo, tocar dos para intercambiar, Fight!)
→ pelea de práctica → Well done! (Start collecting / Got it / Back to Battle). La X lo salta.
En el checkpoint 1 hay además una cinemática con barras negras de cine arriba y abajo.

### 5.11 Rankings (ventana pergamino)
Título "Weekly Leaderboard", pestañas **Memory Match | Battle**.
- Memory Match: top 10 filas "1. [avatar] Nombre ........ 12345".
- Battle: `< Beginner >` y filas con "+12 stars"; pie "You: #14 +3 stars" o "Fight this week to enter the ranking."
- Nota al pie: "*Resets every Monday at 10AM UTC."
También hay leaderboards físicos en 3D en el campamento.

### 5.12 Challenges (ventana pergamino)
Título "Weekly Challenges", secciones **Collection** y **Battle**, cada desafío en una fila: título ·
barra dorada · "2/3" o "Done". Pie: "Resets in 3d 4h". Sin recompensas todavía.

### 5.13 Otros
- Botón de música (on/off) a la izquierda de la barra HUD.
- Weekly Rewards (panel completo con estados de carga/claim) existe pero está **desactivado**.
- Panel de debug solo en preview.

---

## 6. Problemas conocidos / cosas que ya sé que están flojas

- **Tres estilos visuales mezclados** (pergamino marrón, popups oscuros con dorado, placas de madera).
  Dentro de las ventanas de pergamino hay botones oscuros estilo popup.
- **Arte placeholder:** las placas del HUD estiran el sprite del score; el botón COLLECT usa una placa
  verde de "claim"; flechas = círculo violeta con "<"/">"; tipo del monstruo = letra S/I/F;
  dorso de carta de pelea = caja oscura con "?"; íconos de Battle y Challenges provisionales;
  stats del tablero y el feed sin marco propio.
- Mucho **texto** para explicar reglas (tutorial, ficha, resultado de pelea); sin iconografía de tipos.
- Densidad alta en la ventana de Battle (rango + equipo + picker + 3 botones).
- La X de cada ventana y el botón de música son círculos del mismo tamaño (77 px) en lugares distintos.
- Solo inglés, sin localización.
- Hay que caminar a una mesa en el mundo para atacar; la UI lo explica solo con texto.
- Challenges sin recompensa visible: poca motivación.
- En mobile la pantalla es mucho más baja (720 px virtuales): las ventanas de 80 % de alto quedan apretadas.

---

## 7. Qué necesito de ti (ChatGPT)

Actúa como diseñador/a de UI/UX de juegos casuales y coleccionables (referencias tipo Pokémon TCG Pocket,
Clash Royale, Marvel Snap, Monster Hunter Now). Teniendo en cuenta **las restricciones del §2**:

1. **Consistencia visual:** propone un sistema visual único (o una regla clara de cuándo usar cada
   estilo) para pergamino / popups oscuros / madera. Paleta, jerarquía tipográfica, botones primarios
   y secundarios, estados (deshabilitado, seleccionado, bloqueado).
2. **HUD y navegación:** ¿está bien la barra superior + 4 íconos en la esquina + COLLECT abajo? ¿Qué
   moverías, agruparías o eliminarías? ¿Cómo comunicar mejor el progreso y "qué hacer ahora"?
3. **Pantalla por pantalla (§5):** las 3 mejoras de mayor impacto para cada una, priorizando Memory
   Match, captura, Codex, Battle y la pelea en vivo.
4. **Feedback y "juice":** ideas de animación/feedback realizables solo con tamaños, posiciones,
   bordes y colores de caja (sin scale/rotate/shaders).
5. **Onboarding y claridad:** cómo explicar el triángulo de tipos, el nivel, las estrellas y la mesa
   de pelea con menos texto y más iconos/visuales.
6. **Mobile:** qué cambiar para pantallas bajas (1600×720 virtual) y táctiles.
7. **Retención:** cómo hacer más atractivos Challenges, Rankings y las notificaciones.
8. Lista de **assets de arte** que conviene encargar primero (sprites concretos, con tamaños sugeridos).

Formato de respuesta: lista priorizada (impacto alto/medio/bajo × esfuerzo), con mockups en ASCII
cuando ayude.
