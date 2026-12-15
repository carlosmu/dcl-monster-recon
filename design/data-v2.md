# Monster Recon V2 — Estructuras de datos

Definiciones técnicas de la semana 1. Parte de lo que ya guarda V1, sin migrar ni renombrar sus
claves, y agrega claves nuevas para combate, estrellas y desafíos. Todo lo que decide un resultado
(combate, estrellas, recompensas) se calcula en el servidor autoritativo; el cliente solo envía
elecciones (equipo, rival).

Las propuestas que dependen de una decisión pendiente del roadmap están marcadas con **[decidir]**.

## 1. Datos existentes de V1

| Clave | Ámbito | Contenido |
|---|---|---|
| `progress` | jugador | `{ highestUnlockedCheckpoint, collectedMonsters: boolean[], collectionCounts: number[] }` |
| `bestTime-{checkpoint}-{board}` | jugador | segundos (`-1` = sin récord) |
| `weeklyRewards-{weekId}` | jugador | registro de Weekly Rewards (desactivado) |
| `leaderboard-{weekId}` | escena | `Record<address, { playerName, score }>` |
| `alltime-leaderboard` | escena | igual, acumulado sin reinicio |
| `weekly-rewards-{weekId}` | escena | reporte de Weekly Rewards |
| `known-players` | escena | `string[]` de wallets vistas (para backups) |

- `weekId` = fecha UTC del lunes, con corte a las 10:00 UTC. `dayId` = fecha UTC con el mismo corte.
- `collectedMonsters` y `collectionCounts` se indexan por **slot global** (0 = monstruo del nivel 1).
  Las colecciones se agregan siempre al final, así que un slot nunca cambia de monstruo.

### Compatibilidad con V1

Nada de V1 se renombra ni se migra: el nivel de los monstruos sale de `collectionCounts`, que ya
existe. Al agregar la nueva colección hay dos ajustes en la carga de `progress` (servidor y cliente):

1. **Rellenar los arreglos** hasta `TOTAL_CHECKPOINTS` (`false` / `0`). Hoy un jugador de V1 tiene
   arreglos de 20.
2. **Desbloquear el nivel 21 a quien ya terminó la colección 1.** Hoy `highestUnlockedCheckpoint` se
   queda en 20 al atrapar el monstruo 20, porque era el último nivel. Al cargar: si
   `collectedMonsters[highest - 1]` es `true` y `highest < TOTAL_CHECKPOINTS`, subir a `highest + 1`.

Sin el segundo ajuste, los jugadores que completaron V1 no podrían jugar la colección nueva.

## 2. Monstruos

Un monstruo se identifica por su **slot global** (`number`). Nada nuevo se guarda por monstruo:

| Dato | De dónde sale |
|---|---|
| Colección, rareza | `collections.ts` (rango de slots) |
| Tipo | `monsters.ts`: rota Strength → Instinct → Focus dentro de cada colección |
| Capturas (Power, hasta 10) | `progress.collectionCounts[slot]`. Suben al volver a atrapar al monstruo; bajan 1 al perder (sección 4) |
| Nivel | `getMonsterLevel(slot)` a partir de las capturas. Hoy nivel = capturas. **[decidir]** fórmula (semana 3) |
| Nombre, descripción | `collections.ts` / `monsters.ts` |

El nivel nunca baja: es el número del monstruo, no depende de las capturas.

## 3. Equipos

```ts
type Team = [number, number, number] // slots, en orden de combate (1.º, 2.º, 3.º)

interface PlayerTeams {
  defense: Team | null
  attack: Team | null
  updatedAt: number // ms
}
```

- Clave `teams` (jugador).
- Validación en el servidor al guardar: cada slot atrapado, un monstruo de cada tipo, y **ningún
  monstruo en los dos equipos** (decisión del GDD del 2026-11-13; el roadmap todavía la lista como
  pendiente).
- Elegir un monstruo que está en el otro equipo lo **mueve**: al guardar sale del otro, que queda con
  un hueco (`-1`) hasta completarlo. Un ataque incompleto no pelea; una defensa incompleta sale del
  índice de defensores.
- Primer equipo: defensa (GDD). El de ataque se habilita con 6 monstruos (2 de cada tipo).

### Índice de defensores (selector de rivales)

El storage por jugador no se puede listar, así que el selector necesita un índice de escena:

```ts
type DefenderIndex = Record<string /* address */, { playerName: string; updatedAt: number }>
// + stars cuando existan las estrellas (semana 3)
```

- Clave `battle-defenders` (escena). Se actualiza al guardar una defensa y después de cada combate.
- No incluye el equipo: el servidor lo lee de `teams` del defensor al resolver el combate, así queda
  oculto para el atacante.
- Las defensas iniciales (cuentas del equipo) entran por el mismo camino.

## 4. Combate

```ts
type MonsterType = 'Strength' | 'Instinct' | 'Focus'

interface FightMonster {
  slot: number
  type: MonsterType
  level: number // el que tenía al pelear, para que el replay no cambie si después sube
}

type Side = 'attacker' | 'defender'

interface MatchUp {
  attacker: FightMonster
  defender: FightMonster
  winner: Side | 'draw'
  reason: 'type' | 'level' | 'draw'
}

interface FightRecord {
  id: string // `${at}-${attacker.address}`
  at: number // ms
  mode: 'async' | 'live'
  attacker: { address: string; playerName: string; team: FightMonster[] }
  defender: { address: string; playerName: string; team: FightMonster[] }
  matchUps: MatchUp[] // 3: 1.º vs 1.º, 2.º vs 2.º, 3.º vs 3.º
  winner: Side | 'none'
  decidedBy: 'matchUps' | 'levelSum' | 'none'
  stars: { attacker: number; defender: number } // cambio aplicado a cada uno (+/-)
}
```

- **Una sola función pura** `resolveFight(attackerTeam, defenderTeam)` → `matchUps`, `winner`,
  `decidedBy`. Sin azar: el mismo par de equipos da siempre el mismo resultado. La usan el PvP
  asíncrono y el presencial.
- Reglas: Strength > Instinct > Focus > Strength; el tipo fuerte pelea con **+5 niveles** (decidido el
  2026-12-14, antes ganaba siempre; valor provisorio); gana el mayor nivel; a igual nivel, más Power
  (capturas, hasta 10); a igual Power → empate; gana quien gana más enfrentamientos; empate del combate → mayor suma de niveles; sumas
  iguales → nadie gana. **[decidir]** desempates definitivos (semana 3).
- Al perder un ataque, cada monstruo del atacante que perdió su ronda baja **1 de Power** (decidido el
  2026-12-15), con mínimo 1. No baja en empates, ni en práctica, ni al que defiende. Se recupera
  volviendo a atraparlo. Queda en `FightRecord.powerLost`.
- Se calcula una vez y se guarda; el replay solo lee el `FightRecord`.

### Historial

- Clave `battle-history` (jugador): `FightRecord[]`, el más nuevo primero. El mismo registro se
  guarda en el historial de los dos jugadores.
- Tamaño: **[decidir]** propuesta 20 combates por jugador (cada registro ocupa ~1 KB).
- Para "ataques recibidos mientras no estabas": `battle-seen` (jugador) = `at` del último combate
  visto; los registros más nuevos se marcan como nuevos.

### Límite diario

```ts
interface DailyAttacks {
  dayId: string
  targets: string[] // addresses atacadas hoy
}
```

- Clave `battle-daily` (jugador). Si `dayId` no es el de hoy, se toma como vacío. Corte 10:00 UTC.
- El servidor rechaza un ataque a una wallet que ya está en `targets`. El presencial no cuenta.
- Salir de una pelea (o de la escena) con alguna ronda jugada es una derrota (decidido 2026-12-15): estrellas, Power e historial como cualquier otra, con `decidedBy: 'forfeit'` y solo las rondas jugadas. No suma al desafío de peleas. Sin rondas jugadas, o en práctica, se cancela: no se guarda nada y el ataque del día vuelve.

## 5. Estrellas y rangos

```ts
interface BattleStats {
  stars: number // nunca menor que 0
  wins: number
  losses: number
  draws: number
}
```

- Clave `battle` (jugador). El **rango se deriva de las estrellas** con una tabla de umbrales en
  código, así cambiar los umbrales no requiere migración.
- Valores provisionales (`src/shared/stars.ts`), según la dificultad del rival para el atacante
  (decidido 2026-12-15): ganar atacando +2 fácil, +3 parejo, +4 difícil; perder atacando −1; defensa
  que aguanta +3 / +3 / +1 / 0 (imposible); defensa que cae 0 / −1 / −1; empate 0. Beginner 0, Intermediate 20, Advanced 60 estrellas.
  Training Scout no da estrellas.
- Las estrellas son independientes de los puntos de Memory Match; ninguna clave de V1 cambia.

### Ranking semanal de combate

```ts
type BattleWeek = Record<string /* address */, { playerName: string; starsGained: number; rank: string }>
```

- Clave `battle-week-{weekId}` (escena), mismo corte del lunes 10:00 UTC que el leaderboard actual.
- Un solo registro por semana; la UI lo filtra por `rank` para mostrar un ranking por rango.
- `rank` se actualiza en cada combate. **[decidir]** si quien sube de rango a mitad de semana cambia
  de tabla (propuesta: sí, la tabla de su rango actual).

## 6. Desafíos semanales

Implementado en `src/shared/challenges.ts` (definiciones) y `src/server/challenges.ts` (contadores).

- Los mismos cada semana: completar 3 niveles y capturar 5 monstruos (colección); pelear contra 3
  rivales y ganar 2 combates (combate). Colección y combate separados, para que un jugador solitario
  también complete los suyos. "Tablero sin errores" se descartó (casi imposible).
- Clave `challenges-{weekId}` (jugador): contadores por métrica, una clave por semana, así el
  reinicio es automático.
- Los cuenta el servidor: `levelsCompleted` al ganar el último tablero de un nivel
  (`reportBoardTime`), `monstersCaught` en `reportMonsterCaught`, `fightsPlayed` y `fightsWon` en
  cada ataque a otro jugador (Training Scout y las defensas no cuentan).
- Solo progreso por ahora: **[decidir]** recompensa.

### Tutorial de combate

Implementado en `src/server/tutorial.ts` y `src/game/tutorial.ts`.

- Clave `tutorial-shown` (jugador): `true` desde la primera vez que el cliente pregunta. El panel de
  bienvenida se abre solo si la cuenta no tenía progreso guardado (los jugadores de V1 no lo ven).
- El combate del tutorial se resuelve en el cliente con `resolveFight` y no se envía al servidor:
  no da estrellas, no queda en el historial y no cuenta para los desafíos.

## 7. Mensajes nuevos (resumen)

| Mensaje | Dirección | Uso |
|---|---|---|
| `saveTeam { kind, team }` | C → S | Guardar defensa o ataque (validado) |
| `teamsUpdate` | S → C | Equipos guardados |
| `requestRivals` / `rivalsUpdate` | C ↔ S | Selector: nombre, rango, posición semanal |
| `attackRival { defender }` | C → S | Resolver combate asíncrono |
| `fightResult { record }` | S → C | Resultado para mostrar y reproducir |
| `requestBattleHistory` / `battleHistoryUpdate` | C ↔ S | Historial |
| `requestBattleStats` / `battleStatsUpdate` | C ↔ S | Estrellas, rango, ranking semanal |
| `requestChallenges` / `challengesUpdate` / `claimChallenge` | C ↔ S | Desafíos |
| `requestTutorial` / `tutorialUpdate { show }` | C ↔ S | Abrir la bienvenida una vez |

`Schemas.Map` no tiene campos opcionales: los `null` viajan como valores vacíos (`[]`, `-1`).

## 8. Seguridad

- El servidor resuelve el combate, aplica estrellas y valida equipos, límite diario y cobros.
- Escrituras a una misma clave de un jugador: cache por promesa, como `getPlayerProgress`, para no
  pisar escrituras simultáneas.
- Memory Match sigue confiando en el cliente para puntos y capturas (como en V1). Queda fuera de
  esta tarea; se revisa en "Verificar seguridad de resultados y recompensas" (semana 4).
