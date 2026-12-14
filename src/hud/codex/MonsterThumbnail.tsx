import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { getCollectionForSlot } from '../../game/collections'
import { getMonsterRarity } from '../../game/monsters'
import { LOCKED_PRIZE_TINT, getUvsForPrizeQuadrant } from '../atlas'
import { isMonsterCaught } from '../MonsterCard'
import {
  CODEX_GOLD,
  CODEX_THUMB_BACKGROUND,
  CODEX_THUMB_PADDING_PX,
  CODEX_THUMB_RADIUS_PX,
  CODEX_THUMB_RARITY_BORDER_PX,
  CODEX_THUMB_SELECTED_BORDER_PX,
  DEFAULT_COLLECTION_STYLE,
  PORTRAIT_ASPECT,
  RARITY_COLORS
} from './codexStyle'

const NO_BORDER = Color4.create(0, 0, 0, 0)

// One monster in the Codex grid: a square, always sizePx (the gold selection border is drawn in
// space it always keeps, so selecting never moves anything), framed in its rarity's colour, with
// its portrait centred - or its silhouette, not caught yet. No text on it: the details panel says it all.
export function MonsterThumbnail(props: { slot: number; sizePx: number; selected: boolean; onPress: () => void }) {
  const { slot, sizePx, selected, onPress } = props
  const collection = getCollectionForSlot(slot)
  const caught = isMonsterCaught(slot)
  const portraitHeightPx = sizePx - 2 * (CODEX_THUMB_SELECTED_BORDER_PX + CODEX_THUMB_RARITY_BORDER_PX + CODEX_THUMB_PADDING_PX)
  return (
    <UiEntity
      key={slot}
      uiTransform={{
        width: sizePx,
        height: sizePx,
        flexShrink: 0,
        borderWidth: CODEX_THUMB_SELECTED_BORDER_PX,
        borderColor: selected ? CODEX_GOLD : NO_BORDER,
        borderRadius: CODEX_THUMB_RADIUS_PX + CODEX_THUMB_SELECTED_BORDER_PX
      }}
      onMouseDown={onPress}
    >
      <UiEntity
        uiTransform={{
          width: '100%',
          height: '100%',
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: CODEX_THUMB_RARITY_BORDER_PX,
          borderColor: RARITY_COLORS[getMonsterRarity(slot).label] ?? DEFAULT_COLLECTION_STYLE.color,
          borderRadius: CODEX_THUMB_RADIUS_PX
        }}
        uiBackground={{ color: CODEX_THUMB_BACKGROUND }}
        onMouseDown={onPress}
      >
        <UiEntity
          uiTransform={{ width: portraitHeightPx * PORTRAIT_ASPECT, height: portraitHeightPx, flexShrink: 0 }}
          uiBackground={{
            textureMode: 'stretch',
            texture: { src: collection.prizeImage },
            color: caught ? undefined : LOCKED_PRIZE_TINT,
            uvs: getUvsForPrizeQuadrant(slot - collection.start, collection.prizeGridCols, collection.prizeGridRows)
          }}
          onMouseDown={onPress}
        />
      </UiEntity>
    </UiEntity>
  )
}
