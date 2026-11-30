import { AvatarAnchorPointType, AvatarAttach, ColliderLayer, Entity, engine, GltfContainer, Transform } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'

// The collector the local player holds in the right hand during the prize chase.
//
// Two entities, not one: the renderer drives the Transform of anything carrying AvatarAttach, so an
// offset written there would be overwritten every frame. The anchor holds only the attachment; the
// model hangs off it as a child, and the child's Transform places it in the hand. Offsets copied
// from claim-bite's held pick.

const COLLECTOR_MODEL = 'assets/models/collector.glb'
const HELD_POSITION = Vector3.create(0.05, 0.1, 0)
const HELD_ROTATION = Quaternion.fromEulerDegrees(0.15, 80, 75)
const HELD_SCALE = Vector3.create(1, 1, 1)

let anchor: Entity | null = null
let model: Entity | null = null

export function equipCollector(): void {
  if (anchor !== null) return
  anchor = engine.addEntity()
  AvatarAttach.create(anchor, { anchorPointId: AvatarAnchorPointType.AAPT_RIGHT_HAND })

  model = engine.addEntity()
  Transform.create(model, { position: HELD_POSITION, rotation: HELD_ROTATION, scale: HELD_SCALE, parent: anchor })
  // Held in a hand: must never block movement or eat a pointer click.
  GltfContainer.create(model, {
    src: COLLECTOR_MODEL,
    visibleMeshesCollisionMask: ColliderLayer.CL_NONE,
    invisibleMeshesCollisionMask: ColliderLayer.CL_NONE
  })
}

export function unequipCollector(): void {
  if (model !== null) engine.removeEntity(model)
  if (anchor !== null) engine.removeEntity(anchor)
  anchor = null
  model = null
}
