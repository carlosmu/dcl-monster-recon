import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { NotificationEvent, collectedMonsters, collectionCounts } from '../game/gameFlow'
import { MONSTER_NAMES, RarityConfig, TOTAL_CHECKPOINTS, getCollectionForSlot } from '../game/collections'
import { PRELOAD_TEXTURES, SPINNER_IMAGE, getUvsForPrizeQuadrant } from './atlas'
import { getSpinnerUvs } from './anim'
import { CODEX_ICON_HEIGHT_TO_WIDTH_RATIO } from './layout'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE_BROWN } from '../bitmapFont'
import { DEBUG_CODEX_SHOW_ALL_MONSTERS } from '../debugFlags'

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

// Renders one rarity's label ("Common 3/8") and its badge row(s).
// iconSizePx is the icon's width (and, scaled by CODEX_ICON_HEIGHT_TO_WIDTH_RATIO, its height) in
// raw px - see getCodexIconSizePx(). The block's own width is just rowSize * iconSizePx (its
// row of icons, back to back), no '%' chain needed since every size here comes from the same
// virtual-canvas-scaled reference.
export function renderRarityBlock(rarity: RarityConfig, iconSizePx: number, marginRightPx: number = 0) {
  const { collected, total } = getRarityProgress(rarity)
  const rowSize = rarity.rowSize
  const rows = Math.ceil(total / rowSize)
  const slots = Array.from({ length: total }, (_, i) => rarity.start + i)
  const collection = rarity.collection
  const iconHeight = iconSizePx * CODEX_ICON_HEIGHT_TO_WIDTH_RATIO
  return (
    <UiEntity
      key={rarity.label}
      uiTransform={{ width: rowSize * iconSizePx, flexDirection: 'column', alignItems: 'flex-start', margin: { right: marginRightPx } }}
    >
      <BitmapText text={`${rarity.label} ${collected}/${total}`} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE_BROWN} fontSize={24} uiTransform={{ margin: { top: 14, bottom: 0 } }} />
      {Array.from({ length: rows }, (_, rowIndex) => (
        <UiEntity key={rowIndex} uiTransform={{ width: '100%', height: iconHeight, flexDirection: 'row', justifyContent: 'flex-start' }}>
          {Array.from({ length: rowSize }, (_, colIndex) => {
            const indexInRarity = rowIndex * rowSize + colIndex
            if (indexInRarity >= slots.length) return null
            const slot = slots[indexInRarity]
            const collectedSlot = slot < TOTAL_CHECKPOINTS && (DEBUG_CODEX_SHOW_ALL_MONSTERS || collectedMonsters[slot])
            return (
              <UiEntity
                key={slot}
                uiTransform={{
                  width: iconSizePx,
                  minWidth: iconSizePx,
                  height: iconHeight,
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: 0
                }}
                uiBackground={
                  slot < TOTAL_CHECKPOINTS
                    ? {
                        textureMode: 'stretch',
                        texture: { src: collectedSlot ? collection.prizeImage : collection.prizeImageLocked },
                        uvs: getUvsForPrizeQuadrant(slot - collection.start, collection.prizeGridCols, collection.prizeGridRows)
                      }
                    : { color: Color4.create(0, 0, 0, 0.5) }
                }
              >
                {collectedSlot && collectionCounts[slot] > 0 && (
                  <UiEntity
                    uiTransform={{
                      positionType: 'absolute',
                      position: { bottom: -20, right: 0 },
                      width: '100%',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <UiEntity uiTransform={{ padding: { top: 0, bottom: 2, left: 2, right: 0 }}} uiBackground={{ color: Color4.fromHexString('#00692c59') }}>
                      {/* Label has no intrinsic size in DCL (text isn't measured for layout), so
                      without an explicit width/height it renders inside an oversized default box.
                      Width is sized off the string length (no true text measurement available) to
                      track "x2" vs "x10" instead of leaving slack around longer counts. */}
                      <Label
                        value={`x${collectionCounts[slot]}`}
                        fontSize={14}
                        color={Color4.White()}
                        textAlign="middle-center"
                        textWrap="nowrap"
                        uiTransform={{ width: `x${collectionCounts[slot]}`.length * 9, height: 16 }}
                      />
                    </UiEntity>
                  </UiEntity>
                )}
              </UiEntity>
            )
          })}
        </UiEntity>
      ))}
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
