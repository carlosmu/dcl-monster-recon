import { ColliderLayer, Entity, engine, GltfContainer, Transform } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'

// The collector (a net on a pole) that goes with the local player during the prize chase: upright at
// their right side, not in the hand. Parented to the player, so it follows their position and turns
// with them, but not the arm's animation.

const COLLECTOR_MODEL = 'assets/models/collector.glb'
// From the player's feet. The pole reaches 0.29 m under the model's origin, so it floats just off the
// ground; far enough to the right for the net (0.4 m to each side) to clear the head.
const SIDE_POSITION = Vector3.create(0.75, 0.4, 0.1)
// The net's bag trails behind, and the pole leans forward a little.
const SIDE_ROTATION = Quaternion.fromEulerDegrees(-15, 180, 0)

let model: Entity | null = null

export function equipCollector(): void {
  if (model !== null) return
  model = engine.addEntity()
  Transform.create(model, { position: SIDE_POSITION, rotation: SIDE_ROTATION, parent: engine.PlayerEntity })
  // Must never block movement or eat a pointer click.
  GltfContainer.create(model, {
    src: COLLECTOR_MODEL,
    visibleMeshesCollisionMask: ColliderLayer.CL_NONE,
    invisibleMeshesCollisionMask: ColliderLayer.CL_NONE
  })
}

export function unequipCollector(): void {
  if (model !== null) engine.removeEntity(model)
  model = null
}
