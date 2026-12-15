import {
  EasingFunction,
  Entity,
  Material,
  MeshRenderer,
  Transform,
  TriggerArea,
  Tween,
  TweenLoop,
  TweenSequence,
  VisibilityComponent,
  engine,
  triggerAreaEventsSystem
} from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { getWorldPosition } from '@dcl-sdk/utils'
import { EntityNames } from '../../assets/scene/entity-names'

// Fight tables: every child of the composite's fight_tables container is one (add more by
// duplicating a table in the Creator Hub, no code change). Attacking a rival needs the player to
// stand at one; the fight plays in the UI and, for everyone around, as 3D cards over the table
// (tableFightView.ts).

// Trigger box around a table, in its local frame: covers the table (about 2.5 x 1.5 m) plus a
// metre or so around it, and is 2.5 m tall so the avatar capsule always overlaps it.
const TABLE_TRIGGER_SCALE = Vector3.create(4.5, 2.5, 3.5)
const TABLE_TRIGGER_CENTER = Vector3.create(0, 1.25, 0)

// Marker floating over each table: a cone pointing down, bobbing between these heights (local).
const MARKER_LOW_Y = 2.2
const MARKER_HIGH_Y = 2.6
const MARKER_BOB_MS = 900
const MARKER_SCALE = Vector3.create(0.5, 0.6, 0.5)
const MARKER_COLOR = Color4.create(1, 0.75, 0.1, 1)

// Recomputed from occupancy on every enter/exit (never set/cleared directly by one handler), so a
// teleport that delivers one table's enter before another's exit can't leave it wrong. Only this
// client's own player counts: trigger areas fire for every avatar that walks through them.
const tablesOccupied = new Set<Entity>()

export function isAtFightTable(): boolean {
  return tablesOccupied.size > 0
}

// Every table, by entity number, so all clients (and the server's tableFight) agree on the index.
export const fightTables: Entity[] = []
const markers = new Map<Entity, Entity>()

// The index of the table the player stands at, or -1. Neighbouring tables' trigger boxes overlap, so
// between two of them it's the nearest one.
export function getFightTableIndex(): number {
  const playerPos = Transform.get(engine.PlayerEntity).position
  let nearest = -1
  let nearestDistance = Infinity
  for (const table of tablesOccupied) {
    const distance = Vector3.distance(playerPos, getWorldPosition(table))
    if (distance >= nearestDistance) continue
    nearest = fightTables.indexOf(table)
    nearestDistance = distance
  }
  return nearest
}

// The marker hides while the table's 3D cards are up.
export function setFightTableMarkerVisible(table: Entity, visible: boolean) {
  const marker = markers.get(table)
  if (marker !== undefined) VisibilityComponent.createOrReplace(marker, { visible })
}

// For the debug panel: how many tables setupFightTables found.
export let fightTableCount = 0

export function setupFightTables() {
  const container = engine.getEntityOrNullByName(EntityNames.fight_tables)
  if (container === null) {
    console.error('[fightTables] fight_tables not found in the scene')
    return
  }
  for (const [table, transform] of engine.getEntitiesWith(Transform)) {
    if (transform.parent === container) fightTables.push(table)
  }
  fightTables.sort((a, b) => a - b)
  for (const table of fightTables) setupTable(table)
  fightTableCount = fightTables.length
}

function setupTable(table: Entity) {
  const trigger = engine.addEntity()
  Transform.create(trigger, { parent: table, position: TABLE_TRIGGER_CENTER, scale: TABLE_TRIGGER_SCALE })
  TriggerArea.setBox(trigger)
  triggerAreaEventsSystem.onTriggerEnter(trigger, (result) => {
    if (result.trigger?.entity === engine.PlayerEntity) tablesOccupied.add(table)
  })
  triggerAreaEventsSystem.onTriggerExit(trigger, (result) => {
    if (result.trigger?.entity === engine.PlayerEntity) tablesOccupied.delete(table)
  })

  const marker = engine.addEntity()
  Transform.create(marker, { parent: table, position: Vector3.create(0, MARKER_LOW_Y, 0), scale: MARKER_SCALE })
  MeshRenderer.setCylinder(marker, 0, 0.5)
  Material.setPbrMaterial(marker, { albedoColor: MARKER_COLOR, emissiveColor: MARKER_COLOR, emissiveIntensity: 1 })
  Tween.createOrReplace(marker, {
    duration: MARKER_BOB_MS,
    easingFunction: EasingFunction.EF_EASESINE,
    mode: Tween.Mode.Move({ start: Vector3.create(0, MARKER_LOW_Y, 0), end: Vector3.create(0, MARKER_HIGH_Y, 0) })
  })
  TweenSequence.createOrReplace(marker, { sequence: [], loop: TweenLoop.TL_YOYO })
  markers.set(table, marker)
}
