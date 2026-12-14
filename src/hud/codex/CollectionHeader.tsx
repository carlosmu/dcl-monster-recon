import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import type { ResolvedCollection } from '../../game/collections'
import { getUvsForPrizeQuadrant } from '../atlas'
import { renderCollectionArrow } from '../components'
import { GameText } from '../GameText'
import {
  CODEX_BANNER_HEIGHT_PX,
  CODEX_BANNER_ICON_PX,
  CODEX_COLLECTION_COUNT_FONT_PX,
  CODEX_GOLD,
  CODEX_IVORY,
  CODEX_PROGRESS_HEIGHT_PX,
  CODEX_PROGRESS_TRACK,
  CODEX_RIBBON_BORDER_PX,
  CODEX_RIBBON_HEIGHT_PX,
  CODEX_RIBBON_RADIUS_PX,
  CODEX_SPACING_PX,
  COLLECTION_STYLES,
  DEFAULT_COLLECTION_STYLE,
  PORTRAIT_ASPECT,
  getCodexCollectionNameFontPx
} from './codexStyle'

// Top of the Codex's grid column: "<  [ [icon] Insects     15/20 ]  >" - a slim ribbon in the
// collection's colour, thin gold edge, the name centred in ivory, the count at its right end, the
// arrows outside it at both ends - and right under it a bar of how much of the collection is caught.
// PLACEHOLDER ART: the emblem is a monster's portrait (COLLECTION_STYLES iconIndex), the arrows the
// level selector's.
export function CollectionHeader(props: { collection: ResolvedCollection; collectionIndex: number; caught: number; onStep: (delta: number) => void }) {
  const { collection, collectionIndex, caught, onStep } = props
  const style = COLLECTION_STYLES[collection.id] ?? DEFAULT_COLLECTION_STYLE
  const total = collection.end - collection.start + 1
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
      <UiEntity
        uiTransform={{
          width: '100%',
          height: CODEX_BANNER_HEIGHT_PX,
          flexShrink: 0,
          flexDirection: 'row',
          alignItems: 'center'
        }}
      >
        {renderCollectionArrow(-1, collectionIndex, onStep)}
        <UiEntity
          uiTransform={{
            flexGrow: 1,
            height: CODEX_RIBBON_HEIGHT_PX,
            margin: { left: CODEX_SPACING_PX, right: CODEX_SPACING_PX },
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: CODEX_RIBBON_BORDER_PX,
            borderColor: CODEX_GOLD,
            borderRadius: CODEX_RIBBON_RADIUS_PX
          }}
          uiBackground={{ color: style.color }}
        >
          <UiEntity
            uiTransform={{ width: CODEX_BANNER_ICON_PX * PORTRAIT_ASPECT, height: CODEX_BANNER_ICON_PX, flexShrink: 0, margin: { right: 10 } }}
            uiBackground={{
              textureMode: 'stretch',
              texture: { src: collection.prizeImage },
              uvs: getUvsForPrizeQuadrant(style.iconIndex, collection.prizeGridCols, collection.prizeGridRows)
            }}
          />
          <GameText text={collection.name} color={CODEX_IVORY} fontSize={getCodexCollectionNameFontPx()} />
          <GameText
            text={`${caught}/${total}`}
            color={CODEX_IVORY}
            fontSize={CODEX_COLLECTION_COUNT_FONT_PX}
            uiTransform={{ positionType: 'absolute', position: { right: 14 } }}
          />
        </UiEntity>
        {renderCollectionArrow(1, collectionIndex, onStep)}
      </UiEntity>
      <UiEntity
        uiTransform={{ width: '100%', height: CODEX_PROGRESS_HEIGHT_PX, flexShrink: 0, margin: { top: 2 * CODEX_SPACING_PX, bottom: 2 * CODEX_SPACING_PX }, borderRadius: CODEX_PROGRESS_HEIGHT_PX / 2 }}
        uiBackground={{ color: CODEX_PROGRESS_TRACK }}
      >
        {caught > 0 && (
          <UiEntity
            uiTransform={{ width: `${(100 * caught) / total}%`, height: '100%', borderRadius: CODEX_PROGRESS_HEIGHT_PX / 2 }}
            uiBackground={{ color: style.color }}
          />
        )}
      </UiEntity>
    </UiEntity>
  )
}
