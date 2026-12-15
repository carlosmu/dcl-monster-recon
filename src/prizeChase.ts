import {
  engine,
  Transform,
  MeshRenderer,
  Material,
  MaterialTransparencyMode,
  Billboard,
  BillboardMode,
  Tween,
  TweenSequence,
  TweenLoop,
  EasingFunction,
  TriggerArea,
  triggerAreaEventsSystem,
  ParticleSystem,
  PBParticleSystem_BlendMode,
  AudioSource,
  type Entity,
  type PBTriggerAreaResult,
  type DeepReadonlyObject
} from '@dcl/sdk/ecs'
import { Vector3, Vector2, Color3, Color4 } from '@dcl/sdk/math'
import { getWorldPosition, timers } from '@dcl-sdk/utils'
import { EntityNames } from '../assets/scene/entity-names'
import { guard } from './errorTrap'
import { sfxMuted } from './game/audio'
import { levelInCollection } from './game/collections'
import { equipCollector, unequipCollector } from './heldCollector'

// One-shot sparkle burst at the exact spot a prize was caught. Adapted from a fireworks manager
// copied from a different (match-based) project - dropped its GameState-phase trigger and its
// multi-entity "Firework_N" cascade (both specific to that game's arena setup), kept the particle
// config shape and the utils.timers cleanup pattern. Particles only render in the Unity desktop
// Explorer (not mobile/Godot) - a known SDK limitation, not a bug here.
const CATCH_BURST_LIFETIME = 2.5
const CATCH_BURST_CLEANUP_DELAY_MS = 3000 // a bit more than lifetime, so particles finish naturally

function spawnCatchBurst(position: Vector3) {
  const burst = engine.addEntity()
  Transform.create(burst, { position })
  ParticleSystem.create(burst, {
    loop: false,
    rate: 0,
    lifetime: CATCH_BURST_LIFETIME,
    maxParticles: 150,
    gravity: 0.3,
    blendMode: PBParticleSystem_BlendMode.PSB_ADD,
    shape: ParticleSystem.Shape.Sphere({ radius: 0.3 }),
    initialVelocitySpeed: { start: 3, end: 5 },
    initialSize: { start: 0.08, end: 0.18 },
    sizeOverTime: { start: 1, end: 0 },
    initialColor: {
      start: Color4.create(1, 0.9, 0.4, 1),
      end: Color4.create(1, 0.4, 0.1, 1)
    },
    colorOverTime: {
      start: Color4.create(1, 0.8, 0.5, 1),
      end: Color4.create(0.8, 0.2, 0, 0)
    },
    bursts: {
      values: [{ time: 0, count: 60, cycles: 1, interval: 0.01, probability: 1 }]
    }
  })
  timers.setTimeout(() => engine.removeEntity(burst), CATCH_BURST_CLEANUP_DELAY_MS)
}

// Which monster's art to paint onto the spawned prize's plane - same sprite-sheet cropping idea as
// the 2D UI (getUvsForPrizeQuadrant in ui.tsx), just expressed as glTF-style texture offset/tiling.
// Set once per startPrizeChase() call, reused by every hop.
export interface PrizeIcon {
  image: string
  gridCols: number
  gridRows: number
  localIndex: number // index within this image's own grid, not the global checkpoint slot
}

let currentIcon: PrizeIcon | null = null

// Size of the prize's billboard plane (metres) - matches a single sprite-sheet cell's aspect ratio
// (narrower than tall on prizes_01.png's 5x4 grid) scaled up 1.5x, validated against a standalone
// test plane before wiring it in here.
const PRIZE_PLANE_WIDTH = 1.2
const PRIZE_PLANE_HEIGHT = 1.5

// Spatial (positional) sound while the prize is out - AudioSource defaults to spatial, so this is
// left off global entirely (only the UI/music AudioSources elsewhere set global: true).
const MONSTER_CACKLE_CLIP = 'assets/audio/witch_cackle.mp3'

// Crops currentIcon's grid cell onto the plane's material, with cutout alpha and matching emissive
// so the sprite reads clearly and glows in its own colors rather than relying on scene light.
function applyPrizeIcon(entity: Entity) {
  if (!currentIcon) return
  const { image, gridCols, gridRows, localIndex } = currentIcon
  const col = localIndex % gridCols
  const row = Math.floor(localIndex / gridCols)
  // V=0 is the BOTTOM of the texture, so row 0 (A1, the sheet's top row) has to be flipped to land
  // on the right cell - the same top-row flip the 2D UI's getUvsForPrizeQuadrant does.
  const rowOffset = (gridRows - row - 1) / gridRows
  const iconTexture = Material.Texture.Common({
    src: image,
    offset: Vector2.create(col / gridCols, rowOffset),
    tiling: Vector2.create(1 / gridCols, 1 / gridRows)
  })
  Material.setPbrMaterial(entity, {
    texture: iconTexture,
    transparencyMode: MaterialTransparencyMode.MTM_ALPHA_TEST,
    alphaTest: 0.5,
    emissiveTexture: iconTexture,
    emissiveColor: Color3.White(),
    emissiveIntensity: 1
  })
}

// Spawn-point markers placed in the Creator Hub (Transform + Name only, no visual - see
// assets/scene/main.composite). One is picked at random for each hop.
const PRIZE_MARKER_NAMES: string[] = [
  EntityNames.prize_1,
  EntityNames.prize_2,
  EntityNames.prize_3,
  EntityNames.prize_4,
  EntityNames.prize_5,
  EntityNames.prize_6,
  EntityNames.prize_7,
  EntityNames.prize_8,
  EntityNames.prize_9,
  EntityNames.prize_10,
  EntityNames.prize_11,
  EntityNames.prize_12
]

// Seconds the prize stays at one spawn point before hopping to another. Starts generous (12s) on
// a collection's earliest levels and tightens by 1s every two levels down to 4s from its level 17
// onward. checkpoint is global, so it's turned into the level within its collection first: every
// collection starts easy again.
function hopDurationForLevel(checkpoint: number): number {
  const level = levelInCollection(checkpoint - 1)
  return Math.max(4, 13 - Math.ceil(level / 2))
}
let hopDuration = hopDurationForLevel(1)
// Total hops the player gets to catch it before the chase counts as failed.
export const PRIZE_CHASE_MAX_ATTEMPTS = 5
// Sphere trigger radius (metres) around the prize's current (bobbing) position - forgiving,
// coin-pickup feel rather than requiring a precise hit.
const CATCH_RADIUS = 1.5
// Markers closer than this to the player are skipped when picking a hop's location, so the prize
// never spawns inside (or right at the edge of) the catch radius and gets caught without the
// player having to actually move.
const MIN_SPAWN_DISTANCE_FROM_PLAYER = 4

// Metres above the marker's own height - was a 0-0.5 range (bottom edge sat at the marker's own
// height, half-buried in the ground for markers placed flush with the floor); lifted by 1m.
const BOB_MIN_HEIGHT = 1
const BOB_MAX_HEIGHT = 1.5
const BOB_LEG_DURATION_MS = 1200 // one-way (down->up or up->down) bob duration

let active = false
let hopElapsed = 0
let attempt = 0
let bobAnchor: Entity | null = null
let prizeModel: Entity | null = null
let lastMarkerName: string | null = null
let onCaughtCallback: (() => void) | null = null
let onFailedCallback: (() => void) | null = null
let onMissedCallback: (() => void) | null = null
// Tutorial override (see startPrizeChase's firstHopWorldPosition param): when set, the very first
// hop spawns here instead of at a random marker. Cleared after that hop so every hop from the 2nd
// one on falls back to the normal random-marker behavior.
let firstHopWorldPosition: Vector3 | null = null

function pickRandomMarkerName(): string {
  const playerPos = Transform.get(engine.PlayerEntity).position
  // Prefer markers far enough from the player and different from the last spot; fall back to just
  // "different from the last spot" (then to the full list) if that leaves nothing to pick from -
  // e.g. every marker happens to be close to the player right now.
  const farEnough = PRIZE_MARKER_NAMES.filter((name) => {
    const marker = engine.getEntityOrNullByName(name)
    if (!marker) return false
    return Vector3.distance(playerPos, getWorldPosition(marker)) >= MIN_SPAWN_DISTANCE_FROM_PLAYER
  })
  const notLastSpot = PRIZE_MARKER_NAMES.filter((name) => name !== lastMarkerName)
  const pool = farEnough.filter((name) => name !== lastMarkerName)
  const candidates = pool.length > 0 ? pool : farEnough.length > 0 ? farEnough : notLastSpot.length > 0 ? notLastSpot : PRIZE_MARKER_NAMES

  const name = candidates[Math.floor(Math.random() * candidates.length)]
  lastMarkerName = name
  return name
}

function despawnCurrentHop() {
  if (bobAnchor !== null) {
    triggerAreaEventsSystem.removeOnTriggerEnter(bobAnchor)
    engine.removeEntity(bobAnchor)
  }
  if (prizeModel !== null) engine.removeEntity(prizeModel)
  bobAnchor = null
  prizeModel = null
}

// TEMP (crash diagnosis): guarded because this runs as an SDK trigger callback, where a throw would
// take the whole scene down with no readable stack. See errorTrap.ts.
function handleCatch(result: DeepReadonlyObject<PBTriggerAreaResult>) {
  guard('prizeCatch', () => handleCatchInner(result))
}

// Each client runs its own copy of the scene, and CL_PLAYER trigger areas fire for every player's
// avatar that walks through them, not just this client's own. Without this check, another player
// entering the catch radius awards the monster to the local player instead - the reported "captured
// by the wrong player" / "received early automatically" bug.
function handleCatchInner(result: DeepReadonlyObject<PBTriggerAreaResult>) {
  if (result.trigger?.entity !== engine.PlayerEntity) return
  if (!active) return
  active = false
  unequipCollector()
  const onCaught = onCaughtCallback
  if (bobAnchor !== null) spawnCatchBurst(getWorldPosition(bobAnchor))
  despawnCurrentHop()
  onCaughtCallback = null
  onFailedCallback = null
  onMissedCallback = null
  onCaught?.()
}

function spawnHop() {
  despawnCurrentHop()
  attempt++

  const bobStart = Vector3.create(0, BOB_MIN_HEIGHT, 0)
  const bobEnd = Vector3.create(0, BOB_MAX_HEIGHT, 0)

  bobAnchor = engine.addEntity()

  if (attempt === 1 && firstHopWorldPosition !== null) {
    // Tutorial's fixed first spawn - no marker, no parent: bobAnchor's own position IS the world
    // position (unparented root entity), so the bob offsets are just added directly onto it.
    const origin = firstHopWorldPosition
    firstHopWorldPosition = null
    Transform.create(bobAnchor, {
      position: Vector3.add(origin, bobStart),
      scale: Vector3.create(CATCH_RADIUS, CATCH_RADIUS, CATCH_RADIUS)
    })
    Tween.createOrReplace(bobAnchor, {
      duration: BOB_LEG_DURATION_MS,
      easingFunction: EasingFunction.EF_EASESINE,
      mode: Tween.Mode.Move({ start: Vector3.add(origin, bobStart), end: Vector3.add(origin, bobEnd) })
    })
  } else {
    const marker = engine.getEntityOrNullByName(pickRandomMarkerName())
    if (!marker) {
      console.error('[prizeChase] no prize_ marker entity found in the scene')
      return
    }
    Transform.create(bobAnchor, {
      parent: marker,
      position: bobStart,
      scale: Vector3.create(CATCH_RADIUS, CATCH_RADIUS, CATCH_RADIUS)
    })
    Tween.createOrReplace(bobAnchor, {
      duration: BOB_LEG_DURATION_MS,
      easingFunction: EasingFunction.EF_EASESINE,
      mode: Tween.Mode.Move({ start: bobStart, end: bobEnd })
    })
  }
  TweenSequence.createOrReplace(bobAnchor, { sequence: [], loop: TweenLoop.TL_YOYO })
  TriggerArea.setSphere(bobAnchor)
  triggerAreaEventsSystem.onTriggerEnter(bobAnchor, handleCatch)
  AudioSource.create(bobAnchor, { audioClipUrl: MONSTER_CACKLE_CLIP, playing: !sfxMuted, loop: true })

  prizeModel = engine.addEntity()
  Transform.create(prizeModel, { parent: bobAnchor, scale: Vector3.create(PRIZE_PLANE_WIDTH, PRIZE_PLANE_HEIGHT, 1) })
  MeshRenderer.setPlane(prizeModel)
  // BM_Y (not BM_ALL) - rotates to face the player around Y only, stays upright, cheaper to render.
  // Replaces the old continuous Y-spin: a billboard already always faces the player, so a spin
  // tween would just fight the billboard system for control of the same Transform.rotation.
  Billboard.create(prizeModel, { billboardMode: BillboardMode.BM_Y })
  applyPrizeIcon(prizeModel)

  hopElapsed = 0
}

// Spawns the first hop and starts the chase. icon selects which monster's art is painted onto the
// plane (see applyPrizeIcon). level (the current checkpoint number) sets how long each hop stays
// put, via hopDurationForLevel. onCaught fires once the player touches the prize; onFailed fires if
// MAX_ATTEMPTS hops pass with no catch; onMissed fires each time a hop times out and a new one
// spawns (not on the very first hop). Exactly one of onCaught/onFailed fires, once.
// firstHopWorldPosition (tutorial only, see tutorialChase.ts): spawns the very first hop at this
// exact world position instead of a random marker; every hop after it is random as normal.
export function startPrizeChase(
  level: number,
  icon: PrizeIcon,
  onCaught: () => void,
  onFailed: () => void,
  onMissed: () => void,
  tutorialFirstHopPosition?: Vector3
) {
  active = true
  attempt = 0
  lastMarkerName = null
  hopDuration = hopDurationForLevel(level)
  currentIcon = icon
  onCaughtCallback = onCaught
  onFailedCallback = onFailed
  onMissedCallback = onMissed
  firstHopWorldPosition = tutorialFirstHopPosition ?? null
  equipCollector()
  spawnHop()
}

// The monster's current bob anchor - see tutorialChase.ts's attachMonsterDialog, which parents a UI
// element to it so that element inherits the bobbing Tween. null between hops (despawnCurrentHop)
// and once no chase is active.
export function getCurrentBobAnchor(): Entity | null {
  return bobAnchor
}

// Call every frame while a chase is active (the caller decides when that is).
export function updatePrizeChase(dt: number) {
  if (!active) return
  hopElapsed += dt
  if (hopElapsed < hopDuration) return

  if (attempt >= PRIZE_CHASE_MAX_ATTEMPTS) {
    active = false
    unequipCollector()
    const onFailed = onFailedCallback
    despawnCurrentHop()
    onCaughtCallback = null
    onFailedCallback = null
    onMissedCallback = null
    onFailed?.()
    return
  }

  onMissedCallback?.()
  spawnHop()
}

// Seconds left on the current hop (hopDuration..0), for the UI countdown.
export function getPrizeChaseSecondsRemaining(): number {
  return Math.max(0, hopDuration - hopElapsed)
}

// Metres from the player to the monster, or null when no monster is out. A hint for the mission toast.
export function getPrizeChaseDistance(): number | null {
  if (bobAnchor === null) return null
  return Vector3.distance(Transform.get(engine.PlayerEntity).position, getWorldPosition(bobAnchor))
}

// Share of the current hop's time still left (1..0), for the mission toast's bar.
export function getPrizeChaseHopFraction(): number {
  return hopDuration > 0 ? Math.max(0, Math.min(1, 1 - hopElapsed / hopDuration)) : 0
}

// Chances left, counting the current hop (PRIZE_CHASE_MAX_ATTEMPTS..1), for "Chances: X/Y" copy.
export function getPrizeChaseChancesRemaining(): number {
  return Math.max(0, PRIZE_CHASE_MAX_ATTEMPTS - attempt + 1)
}

// Cancels an in-progress chase without firing either callback (e.g. the board was closed manually).
export function stopPrizeChase() {
  active = false
  unequipCollector()
  onCaughtCallback = null
  onFailedCallback = null
  onMissedCallback = null
  despawnCurrentHop()
}
