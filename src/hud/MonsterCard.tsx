import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { MONSTER_CARD_BADGE_FONT_RATIO, MONSTER_CARD_MIN_BADGE_FONT_PX, SELECTOR_BADGE_COLOR } from './layout'
import { getUvsForPrizeQuadrant } from './atlas'
import { GameText } from './GameText'
import { getCollectionForSlot } from '../game/collections'
import { collectedMonsters } from '../game/gameFlow'
import { getMonsterLevel, getMonsterType } from '../game/monsters'
import { DEBUG_CODEX_SHOW_ALL_MONSTERS } from '../debugFlags'

export function isMonsterCaught(slot: number): boolean {
  return DEBUG_CODEX_SHOW_ALL_MONSTERS || collectedMonsters[slot] === true
}

// A monster as a card: its portrait, with its type in the top-left corner and its level in the
// bottom-right one (GDD: "type icon and level in big corners"). Not caught yet: the dark silhouette,
// no corners. Sized by width; the height follows the collection's sprite cells. The Codex uses it,
// and the team setup and the fight view will.
// PLACEHOLDER ART: the type is its initial (S / I / F) until there are type icons.
export function renderMonsterCard(slot: number, widthPx: number, onPress?: () => void) {
  const collection = getCollectionForSlot(slot)
  const heightPx = widthPx * (collection.prizeGridCols / collection.prizeGridRows)
  const caught = isMonsterCaught(slot)
  const badgeFontPx = Math.max(MONSTER_CARD_MIN_BADGE_FONT_PX, Math.round(widthPx * MONSTER_CARD_BADGE_FONT_RATIO))
  return (
    <UiEntity
      key={slot}
      uiTransform={{ width: widthPx, height: heightPx, flexShrink: 0 }}
      uiBackground={{
        textureMode: 'stretch',
        texture: { src: caught ? collection.prizeImage : collection.prizeImageLocked },
        uvs: getUvsForPrizeQuadrant(slot - collection.start, collection.prizeGridCols, collection.prizeGridRows)
      }}
      onMouseDown={onPress}
    >
      {caught && renderCorner('type', getMonsterType(slot).charAt(0), badgeFontPx, { top: 0, left: 0 })}
      {caught && renderCorner('level', `Lv${getMonsterLevel(slot)}`, badgeFontPx, { bottom: 0, right: 0 })}
    </UiEntity>
  )
}

function renderCorner(key: string, text: string, fontPx: number, position: { top?: number; bottom?: number; left?: number; right?: number }) {
  return (
    <UiEntity
      key={key}
      uiTransform={{
        positionType: 'absolute',
        position,
        padding: { left: Math.round(fontPx * 0.3), right: Math.round(fontPx * 0.3) },
        borderRadius: 6
      }}
      uiBackground={{ color: SELECTOR_BADGE_COLOR }}
    >
      <GameText text={text} fontSize={fontPx} />
    </UiEntity>
  )
}
