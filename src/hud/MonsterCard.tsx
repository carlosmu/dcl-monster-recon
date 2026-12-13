import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { MATCH_POPUP_BACKGROUND, MATCH_POPUP_BORDER_COLOR, MONSTER_CARD_BADGE_FONT_RATIO, MONSTER_CARD_MIN_BADGE_FONT_PX, SELECTOR_BADGE_COLOR } from './layout'
import { getUvsForPrizeQuadrant } from './atlas'
import { GameText } from './GameText'
import { getCollectionForSlot } from '../game/collections'
import { collectedMonsters } from '../game/gameFlow'
import { getMonsterCaptures, getMonsterLevel, getMonsterType } from '../game/monsters'
import { DEBUG_CODEX_SHOW_ALL_MONSTERS } from '../debugFlags'

export function isMonsterCaught(slot: number): boolean {
  return DEBUG_CODEX_SHOW_ALL_MONSTERS || collectedMonsters[slot] === true
}

// A monster as a card: its portrait, with its type in the top-left corner, its level (its number)
// in the bottom-right one and its captures in the bottom-left one. Not caught yet: the dark silhouette,
// no corners. Sized by width; the height follows the collection's sprite cells. The Codex uses it,
// and the team setup and the fight view will.
// fightCaptures: show the monster as it was in a fight - always face up, with those captures - for
// a monster that may be another player's (the fight view).
// widthScale squashes the card sideways only (its height stays), for the fight view's flip.
// fullType writes the type out (Instinct) instead of its initial, for a card big enough for it.
// PLACEHOLDER ART: the type is its initial (S / I / F) until there are type icons.
export function renderMonsterCard(slot: number, widthPx: number, onPress?: () => void, fightCaptures?: number, widthScale: number = 1, fullType: boolean = false) {
  const collection = getCollectionForSlot(slot)
  const heightPx = widthPx * (collection.prizeGridCols / collection.prizeGridRows)
  const caught = fightCaptures !== undefined || isMonsterCaught(slot)
  const captures = fightCaptures ?? getMonsterCaptures(slot)
  const badgeFontPx = Math.max(MONSTER_CARD_MIN_BADGE_FONT_PX, Math.round(widthPx * MONSTER_CARD_BADGE_FONT_RATIO))
  return (
    <UiEntity
      key={slot}
      uiTransform={{ width: widthPx * widthScale, height: heightPx, flexShrink: 0 }}
      uiBackground={{
        textureMode: 'stretch',
        texture: { src: caught ? collection.prizeImage : collection.prizeImageLocked },
        uvs: getUvsForPrizeQuadrant(slot - collection.start, collection.prizeGridCols, collection.prizeGridRows)
      }}
      onMouseDown={onPress}
    >
      {caught && renderCorner('type', fullType ? getMonsterType(slot) : getMonsterType(slot).charAt(0), badgeFontPx, { top: 0, left: 0 })}
      {caught && renderCorner('level', `Lv${getMonsterLevel(slot)}`, badgeFontPx, { bottom: 0, right: 0 })}
      {caught && renderCorner('captures', `x${captures}`, badgeFontPx, { bottom: 0, left: 0 })}
    </UiEntity>
  )
}

// A face-down card, the same size as a monster card of the first collection (widthScale: as above).
// PLACEHOLDER ART: a dark rounded box with "?" until there's a card back.
export function renderCardBack(key: string, widthPx: number, widthScale: number = 1) {
  const collection = getCollectionForSlot(0)
  return (
    <UiEntity
      key={key}
      uiTransform={{
        width: widthPx * widthScale,
        height: widthPx * (collection.prizeGridCols / collection.prizeGridRows),
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 8,
        borderWidth: 2,
        borderColor: MATCH_POPUP_BORDER_COLOR
      }}
      uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
    >
      <GameText text="?" fontSize={Math.round(widthPx * 0.4)} />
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
