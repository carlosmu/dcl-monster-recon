import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import type { ResolvedCollection } from '../../game/collections'
import { getUvsForPrizeQuadrant } from '../atlas'
import { renderCollectionArrow } from '../components'
import { GameText } from '../GameText'
import {
  CODEX_BANNER_BORDER_PX,
  CODEX_BANNER_HEIGHT_PX,
  CODEX_BANNER_ICON_PX,
  CODEX_COLLECTION_COUNT_FONT_PX,
  CODEX_GOLD,
  CODEX_PROGRESS_HEIGHT_PX,
  CODEX_PROGRESS_TRACK,
  CODEX_SPACING_PX,
  CODEX_TEXT,
  CODEX_TITLE_FONT_PX,
  COLLECTION_STYLES,
  DEFAULT_COLLECTION_STYLE,
  PORTRAIT_ASPECT,
  getCodexCollectionNameFontPx
} from './codexStyle'

// Top of the Codex's left column: "Monster Codex" small, then the collection's banner -
// "<  [icon] Insects 15/20  >" on its colour, gold-edged - and a bar of how much of it is caught.
// PLACEHOLDER ART: the banner is a plain rounded box, the emblem a monster's portrait
// (COLLECTION_STYLES iconIndex), the arrows the level selector's.
export function CollectionHeader(props: { collection: ResolvedCollection; collectionIndex: number; caught: number; onStep: (delta: number) => void }) {
  const { collection, collectionIndex, caught, onStep } = props
  const style = COLLECTION_STYLES[collection.id] ?? DEFAULT_COLLECTION_STYLE
  const total = collection.end - collection.start + 1
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
      <GameText text="Monster Codex" color={CODEX_TEXT} fontSize={CODEX_TITLE_FONT_PX} uiTransform={{ margin: { bottom: CODEX_SPACING_PX } }} />
      <UiEntity
        uiTransform={{
          width: '100%',
          height: CODEX_BANNER_HEIGHT_PX,
          flexShrink: 0,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderWidth: CODEX_BANNER_BORDER_PX,
          borderColor: CODEX_GOLD,
          borderRadius: CODEX_BANNER_HEIGHT_PX / 4,
          padding: { left: 4, right: 4 }
        }}
        uiBackground={{ color: style.color }}
      >
        {renderCollectionArrow(-1, collectionIndex, onStep)}
        <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
          <UiEntity
            uiTransform={{ width: CODEX_BANNER_ICON_PX * PORTRAIT_ASPECT, height: CODEX_BANNER_ICON_PX, flexShrink: 0, margin: { right: 12 } }}
            uiBackground={{
              textureMode: 'stretch',
              texture: { src: collection.prizeImage },
              uvs: getUvsForPrizeQuadrant(style.iconIndex, collection.prizeGridCols, collection.prizeGridRows)
            }}
          />
          <GameText text={collection.name} color={Color4.White()} fontSize={getCodexCollectionNameFontPx()} />
          <GameText text={`${caught}/${total}`} color={Color4.White()} fontSize={CODEX_COLLECTION_COUNT_FONT_PX} uiTransform={{ margin: { left: 14 } }} />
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
