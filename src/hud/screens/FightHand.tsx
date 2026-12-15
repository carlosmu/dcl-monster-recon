import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  FIGHT_HAND_ARROW_SIZE_PX,
  FIGHT_HAND_BADGE_FONT_PX,
  FIGHT_HAND_CARD_WIDTH_PX,
  FIGHT_HUD_CARD_WIDTH_PX,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_RADIUS_PX,
  getPlayButtonBottomPercent
} from '../layout'
import { currentFight, getHandCard, getHandNeighbor, getHandTypes, getPickSecondsLeft, isPickingCard, playCard, selectHandType, stepHandCard } from '../../game/battle'
import type { MonsterType } from '../../shared/combat'
import { MONSTER_NAMES } from '../../game/collections'
import { renderMonsterCard } from '../MonsterCard'
import { GameText, TEXT_IVORY, TEXT_RED, textIvory, measureGameText } from '../GameText'
import { renderButton } from './BattleScreen'

const ARROW_FONT_SIZE_PX = 48
const ARROW_COLOR = Color4.create(0, 0, 0, 0.5)
const TYPE_BUTTON_SELECTED_COLOR = Color4.create(0.79, 0.58, 0.21, 1)
const TYPE_BUTTON_FONT_SIZE_PX = 18
const NAME_FONT_SIZE_PX = 22
const TIMER_FONT_SIZE_PX = 24
const TIMER_WARNING_S = 10 // the clock turns red from here
const HAND_CARD_FRAME_COLOR = Color4.create(0.18, 0.14, 0.11, 0.95)
// The name box is as tall as the longest name needs, so the big card keeps one height whichever
// monster it shows (a long name wraps to more lines).
const NAME_HEIGHT_PX = Math.max(...MONSTER_NAMES.map((name) => measureGameText(name, NAME_FONT_SIZE_PX, FIGHT_HAND_CARD_WIDTH_PX).height))

// A live fight's hand, where the Collect / FIGHT button goes: a button per type not played yet,
// then one big card with big arrows either side to browse the player's monsters of that type
// (strongest first), and Fight!, which waits while a round is turning over. The rounds themselves
// show in the fight HUD at the top (FightHud). The clock on top counts down the pick; at 0 the big
// card is played (battle.ts updatePickTimer).
export function FightHand() {
  const round = currentFight?.matchUps.length ?? 0
  const card = getHandCard()
  const canPlay = isPickingCard()
  const secondsLeft = getPickSecondsLeft()
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { bottom: getPlayButtonBottomPercent(), left: 0 },
        width: '100%',
        flexDirection: 'column',
        alignItems: 'center'
      }}
    >
      {secondsLeft !== null && (
        <UiEntity
          uiTransform={{ flexShrink: 0, padding: { left: 14, right: 14, top: 4, bottom: 4 }, margin: { bottom: 8 }, borderRadius: MATCH_POPUP_RADIUS_PX, borderWidth: 2, borderColor: MATCH_POPUP_BORDER_COLOR }}
          uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
        >
          <GameText text={`Pick a card: ${secondsLeft}s`} fontSize={TIMER_FONT_SIZE_PX} color={secondsLeft <= TIMER_WARNING_S ? TEXT_RED : TEXT_IVORY} />
        </UiEntity>
      )}
      {round < 3 && card !== null && (
        <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0, margin: { bottom: 10 } }}>
          {getHandTypes().map((type) => renderTypeButton(type, type === card.type))}
        </UiEntity>
      )}
      {round < 3 && card !== null && (
        <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
          {renderArrow('<', -1, card.count > 1, () => stepHandCard(-1))}
          {/* PLACEHOLDER ART: a plain framed rectangle until the card texture lands. */}
          <UiEntity
            uiTransform={{
              flexDirection: 'column',
              alignItems: 'center',
              flexShrink: 0,
              padding: 12,
              margin: { left: 16, right: 16 },
              borderRadius: MATCH_POPUP_RADIUS_PX,
              borderWidth: 3,
              borderColor: MATCH_POPUP_BORDER_COLOR
            }}
            uiBackground={{ color: HAND_CARD_FRAME_COLOR }}
          >
            <GameText text={MONSTER_NAMES[card.slot] ?? 'Monster'} fontSize={NAME_FONT_SIZE_PX} maxWidth={FIGHT_HAND_CARD_WIDTH_PX} uiTransform={{ height: NAME_HEIGHT_PX, margin: { bottom: 6 } }} />
            {renderMonsterCard(card.slot, FIGHT_HAND_CARD_WIDTH_PX, canPlay ? () => playCard(card.slot) : undefined, card.captures, 1, false, true, FIGHT_HAND_BADGE_FONT_PX)}
          </UiEntity>
          {renderArrow('>', 1, card.count > 1, () => stepHandCard(1))}
        </UiEntity>
      )}
      {round < 3 && card !== null && renderButton('Fight!', () => playCard(card.slot), canPlay, 10)}
    </UiEntity>
  )
}

// Picks which type the big card shows; gold when picked.
function renderTypeButton(type: MonsterType, selected: boolean) {
  return (
    <UiEntity
      key={type}
      uiTransform={{ padding: { left: 10, right: 10, top: 4, bottom: 4 }, margin: { left: 3, right: 3 }, borderRadius: MATCH_POPUP_RADIUS_PX, borderWidth: 2, borderColor: MATCH_POPUP_BORDER_COLOR }}
      uiBackground={{ color: selected ? TYPE_BUTTON_SELECTED_COLOR : MATCH_POPUP_BACKGROUND }}
      onMouseDown={() => selectHandType(type)}
    >
      <GameText text={type} fontSize={TYPE_BUTTON_FONT_SIZE_PX} />
    </UiEntity>
  )
}

// A rounded box with the arrow and, under it, the card it leads to at the fight HUD's size.
function renderArrow(label: string, delta: number, enabled: boolean, onPress: () => void) {
  const neighbor = enabled ? getHandNeighbor(delta) : null
  return (
    <UiEntity
      key={label}
      uiTransform={{
        width: FIGHT_HAND_ARROW_SIZE_PX,
        flexShrink: 0,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: { top: 4, bottom: 10 },
        borderRadius: MATCH_POPUP_RADIUS_PX,
        borderWidth: 2,
        borderColor: MATCH_POPUP_BORDER_COLOR
      }}
      uiBackground={{ color: ARROW_COLOR }}
      onMouseDown={enabled ? onPress : undefined}
    >
      <GameText text={label} fontSize={ARROW_FONT_SIZE_PX} color={enabled ? TEXT_IVORY : textIvory(0.3)} />
      {neighbor !== null && renderMonsterCard(neighbor.slot, FIGHT_HUD_CARD_WIDTH_PX, onPress, neighbor.captures, 1, false, false)}
    </UiEntity>
  )
}
