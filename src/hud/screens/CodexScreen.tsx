import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  CODEX_BACKDROP_COLOR,
  CODEX_DETAIL_HINT_FONT_SIZE_PX,
  CODEX_DETAIL_INFO_FONT_SIZE_PX,
  CODEX_DETAIL_NAME_FONT_SIZE_PX,
  CODEX_DETAIL_PADDING_PX,
  CODEX_DETAIL_PORTRAIT_WIDTH_PX,
  CODEX_DETAIL_TEXT_FONT_SIZE_PX,
  CODEX_DETAIL_WIDTH_PX,
  CODEX_ROW_GAP_PX,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_BORDER_PX,
  MATCH_POPUP_RADIUS_PX,
  SCREEN_SUBTITLE_FONT_SIZE_PX,
  SELECTOR_PROGRESS_HEIGHT_PX,
  getCodexIconSizePx
} from '../layout'
import { DEBUG_BORDER_WHITE, DEBUG_LAYOUT_BORDERS } from '../../debugFlags'
import { closeInventory, codexCollectionIndex, codexSelectedSlot, collectionCounts, selectCodexSlot, stepCodexCollection } from '../../game/gameFlow'
import { MONSTER_NAMES, RESOLVED_COLLECTIONS, levelInCollection, type ResolvedRarity } from '../../game/collections'
import { MONSTER_DESCRIPTIONS, getCodexRows, getMonsterLevel, getMonsterRarity, getMonsterType } from '../../game/monsters'
import { getRarityProgress, renderCollectionArrow } from '../components'
import { isMonsterCaught, renderMonsterCard } from '../MonsterCard'
import { GameText, TEXT_BROWN } from '../GameText'
import { Window } from '../Window'

const HINT_COLOR = Color4.create(1, 1, 1, 0.6)
const DESCRIPTION_MAX_WIDTH_PX = CODEX_DETAIL_WIDTH_PX - 2 * CODEX_DETAIL_PADDING_PX

// Monster Codex, one collection at a time: "<  Vegetables 8/20  >", then its monsters as cards by
// rarity (Common, Rare, then Exotic and Epic side by side). Caught monsters show their type and
// level in the card's corners; missing ones their silhouette. Tapping a monster opens its card.
export function CodexScreen() {
  const collection = RESOLVED_COLLECTIONS[codexCollectionIndex] ?? RESOLVED_COLLECTIONS[0]
  const { collected, total } = getRarityProgress(collection)
  return (
    <Window title="Monster Codex" onClose={closeInventory} minHeight="80%">
      <UiEntity uiTransform={{ width: '90%', height: SELECTOR_PROGRESS_HEIGHT_PX, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {renderCollectionArrow(-1, codexCollectionIndex, stepCodexCollection)}
        <GameText text={`${collection.name} ${collected}/${total}`} color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} />
        {renderCollectionArrow(1, codexCollectionIndex, stepCodexCollection)}
      </UiEntity>
      <UiEntity
        uiTransform={{
          width: '95%',
          flexDirection: 'column',
          alignItems: 'flex-start',
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_WHITE
        }}
      >
        {getCodexRows(codexCollectionIndex).map((row) => {
          const cardWidthPx = getCodexIconSizePx(row.reduce((sum, rarity) => sum + rarity.count, 0))
          return (
            <UiEntity
              key={`${collection.id}-${row.map((r) => r.label).join('+')}`}
              uiTransform={{
                width: '100%',
                flexDirection: 'row',
                justifyContent: row.length > 1 ? 'space-between' : 'flex-start',
                alignItems: 'flex-start',
                margin: { bottom: CODEX_ROW_GAP_PX }
              }}
            >
              {row.map((rarity) => renderRarityBlock(rarity, cardWidthPx))}
            </UiEntity>
          )
        })}
      </UiEntity>
      {codexSelectedSlot !== null && renderMonsterDetail(codexSelectedSlot)}
    </Window>
  )
}

// One rarity: "Common 3/8" over its monsters' cards, back to back.
function renderRarityBlock(rarity: ResolvedRarity, cardWidthPx: number) {
  const { collected, total } = getRarityProgress(rarity)
  return (
    <UiEntity key={rarity.label} uiTransform={{ flexDirection: 'column', alignItems: 'flex-start' }}>
      <GameText text={`${rarity.label} ${collected}/${total}`} color={TEXT_BROWN} fontSize={24} uiTransform={{ margin: { top: 14 } }} />
      <UiEntity uiTransform={{ flexDirection: 'row' }}>
        {Array.from({ length: total }, (_, index) => {
          const slot = rarity.start + index
          return renderMonsterCard(slot, cardWidthPx, () => selectCodexSlot(slot))
        })}
      </UiEntity>
    </UiEntity>
  )
}

// The monster's own card over the Codex (claim-bite popup style): portrait, name, rarity and type,
// level and catches, and its description. A monster not caught yet keeps its secrets: silhouette,
// "???", rarity only, and the level that awards it. A tap anywhere closes it.
function renderMonsterDetail(slot: number) {
  const caught = isMonsterCaught(slot)
  const rarity = getMonsterRarity(slot)
  const level = getMonsterLevel(slot)
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: 0, left: 0 },
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center'
      }}
      uiBackground={{ color: CODEX_BACKDROP_COLOR }}
      onMouseDown={() => selectCodexSlot(null)}
    >
      <UiEntity
        uiTransform={{
          width: CODEX_DETAIL_WIDTH_PX,
          flexDirection: 'column',
          alignItems: 'center',
          padding: CODEX_DETAIL_PADDING_PX,
          borderRadius: MATCH_POPUP_RADIUS_PX,
          borderWidth: MATCH_POPUP_BORDER_PX,
          borderColor: MATCH_POPUP_BORDER_COLOR
        }}
        uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
      >
        {renderMonsterCard(slot, CODEX_DETAIL_PORTRAIT_WIDTH_PX)}
        <GameText
          text={caught ? MONSTER_NAMES[slot] ?? 'Monster' : '???'}
          fontSize={CODEX_DETAIL_NAME_FONT_SIZE_PX}
          uiTransform={{ margin: { top: 12 } }}
        />
        <GameText
          text={caught ? `${rarity.label}  |  ${getMonsterType(slot)}` : rarity.label}
          fontSize={CODEX_DETAIL_INFO_FONT_SIZE_PX}
          uiTransform={{ margin: { top: 4 } }}
        />
        <GameText
          text={caught ? `Level ${level}  |  Captures x${collectionCounts[slot]}` : `Catch it on level ${levelInCollection(slot)}`}
          fontSize={CODEX_DETAIL_INFO_FONT_SIZE_PX}
          uiTransform={{ margin: { top: 4 } }}
        />
        {caught && (
          <GameText
            text={MONSTER_DESCRIPTIONS[slot] ?? ''}
            fontSize={CODEX_DETAIL_TEXT_FONT_SIZE_PX}
            maxWidth={DESCRIPTION_MAX_WIDTH_PX}
            uiTransform={{ margin: { top: 14 } }}
          />
        )}
        <GameText text="Tap anywhere to close" fontSize={CODEX_DETAIL_HINT_FONT_SIZE_PX} color={HINT_COLOR} uiTransform={{ margin: { top: 18 } }} />
      </UiEntity>
    </UiEntity>
  )
}
