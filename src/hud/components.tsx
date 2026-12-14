import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { NotificationEvent, collectedMonsters } from '../game/gameFlow'
import { MONSTER_NAMES, TOTAL_CHECKPOINTS, getCollectionForSlot, getPublishedCollectionCount } from '../game/collections'
import { ATLAS_02_IMAGE, PRELOAD_TEXTURES, SELECTOR_ARROW_UVS, SPINNER_IMAGE, getUvsForPrizeQuadrant } from './atlas'
import { getSpinnerUvs } from './anim'
import { SELECTOR_ARROW_FONT_SIZE_PX, SELECTOR_ARROW_SIZE_PX } from './layout'

// Second line of the notification - the action registered for the player named on the first line.
export function getNotificationActionText(event: NotificationEvent): string {
  switch (event.kind) {
    case 'points':
      return `Earned ${event.amount} points`
    case 'captured':
      return `Caught the ${MONSTER_NAMES[event.checkpoint - 1] ?? 'monster'}`
    case 'bestTime':
      return 'Achieved a new Best Time'
  }
}

// heightPx defaults to widthPx (square/circular); pass a smaller value to squash it - the UV
// rotation math doesn't care about the element's own aspect ratio, it just spins elliptically.
export function renderSpinner(widthPx: number, heightPx: number = widthPx) {
  return (
    <UiEntity
      uiTransform={{ width: widthPx, height: heightPx, flexShrink: 0 }}
      uiBackground={{ textureMode: 'stretch', texture: { src: SPINNER_IMAGE, wrapMode: 'clamp' }, uvs: getSpinnerUvs() }}
    />
  )
}

export function getRarityProgress(rarity: { start: number; end: number }): { collected: number; total: number } {
  let collected = 0
  for (let slot = rarity.start; slot <= rarity.end; slot++) {
    if (slot < TOTAL_CHECKPOINTS && collectedMonsters[slot]) collected++
  }
  return { collected, total: rarity.end - rarity.start + 1 }
}

// A monster's prize-sheet icon at a given slot, sized by width - height is derived from the
// collection's own grid aspect (cols/rows) so non-square sheets don't squash the art. Used by the
// win-sequence toasts (find-the-monster / monster-collected).
export function renderMonsterIcon(slot: number, widthPx: number) {
  const collection = getCollectionForSlot(slot)
  const heightPx = widthPx * (collection.prizeGridCols / collection.prizeGridRows)
  return (
    <UiEntity
      uiTransform={{ width: widthPx, height: heightPx, flexShrink: 0 }}
      uiBackground={{
        textureMode: 'stretch',
        texture: { src: collection.prizeImage },
        uvs: getUvsForPrizeQuadrant(slot - collection.start, collection.prizeGridCols, collection.prizeGridRows)
      }}
    />
  )
}

// Steps to the previous/next collection (the level selector's and the Codex's arrows) - or, with
// count, any list of that length (the battle ranking's ranks). Absent (an
// empty box of the same size, so the line between the arrows stays centred) when there is no
// collection that way.
// PLACEHOLDER ART: "<" / ">" on atlas_02's plain purple disc.
// wrap: the arrows go round (always shown while there's more than one page).
export function renderCollectionArrow(direction: -1 | 1, currentIndex: number, onStep: (delta: number) => void, count: number = getPublishedCollectionCount(), wrap: boolean = false) {
  const target = currentIndex + direction
  if (wrap ? count < 2 : target < 0 || target >= count) {
    return <UiEntity key={direction} uiTransform={{ width: SELECTOR_ARROW_SIZE_PX, height: SELECTOR_ARROW_SIZE_PX, flexShrink: 0 }} />
  }
  return (
    <UiEntity
      key={direction}
      uiTransform={{ width: SELECTOR_ARROW_SIZE_PX, height: SELECTOR_ARROW_SIZE_PX, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}
      uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: SELECTOR_ARROW_UVS }}
      onMouseDown={() => onStep(direction)}
    >
      <Label
        value={direction < 0 ? '<' : '>'}
        fontSize={SELECTOR_ARROW_FONT_SIZE_PX}
        color={Color4.White()}
        textAlign="middle-center"
        uiTransform={{ width: '100%', height: '100%' }}
      />
    </UiEntity>
  )
}

// Draws every PRELOAD_TEXTURES sheet once, at 1x1 px in the screen corner, so the renderer fetches
// and uploads them while the player is still walking around instead of on the frame the board or
// the prize reveal first needs them. The AssetLoad component in setupUi() asks for the same files,
// but only an actual draw guarantees the UI texture is resident - hence both. Unmounted after
// PRELOAD_WARMUP_SECONDS.
export const TexturePreloader = () => (
  <UiEntity
    uiTransform={{
      positionType: 'absolute',
      position: { top: 0, left: 0 },
      width: PRELOAD_TEXTURES.length,
      height: 1,
      flexDirection: 'row'
    }}
  >
    {PRELOAD_TEXTURES.map((src) => (
      <UiEntity
        key={src}
        uiTransform={{ width: 1, height: 1, flexShrink: 0 }}
        uiBackground={{ textureMode: 'stretch', texture: { src } }}
      />
    ))}
  </UiEntity>
)
