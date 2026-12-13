import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  FIGHT_HAND_ARROW_SIZE_PX,
  FIGHT_HAND_CARD_WIDTH_PX,
  FIGHT_HAND_SLOT_CARD_WIDTH_PX,
  FIGHT_HAND_SLOT_GAP_PX,
  FIGHT_HAND_SLOT_HEIGHT_PX,
  FIGHT_HAND_SLOT_WIDTH_PX,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_RADIUS_PX,
  getPlayButtonBottomPercent
} from '../layout'
import { currentFight, getHandCard, getHandTypes, isPickingCard, playCard, selectHandType, stepHandCard } from '../../game/battle'
import type { MonsterType } from '../../shared/combat'
import { renderMonsterCard } from '../MonsterCard'
import { GameText } from '../GameText'
import { renderButton } from './BattleScreen'

const LABEL_FONT_SIZE_PX = 20
const ARROW_FONT_SIZE_PX = 48
const FUTURE_SLOT_COLOR = Color4.create(0.4, 0.4, 0.4, 0.6)
const ARROW_COLOR = Color4.create(0, 0, 0, 0.5)
const TYPE_BUTTON_SELECTED_COLOR = Color4.create(0.79, 0.58, 0.21, 1)
const TYPE_BUTTON_FONT_SIZE_PX = 18
const HAND_CARD_FRAME_COLOR = Color4.create(0.18, 0.14, 0.11, 0.95)

// A live fight's hand, where the Collect / FIGHT button goes. On top, the three rounds: filled with
// the card played in each, the current one framed in gold, the ones to come grey. Below, a button
// per type not played yet, then one big card with big arrows either side to browse the player's
// monsters of that type (strongest first), and Fight!, which waits while a round is turning over.
export function FightHand() {
  const round = currentFight?.matchUps.length ?? 0
  const card = getHandCard()
  const canPlay = isPickingCard()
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
      <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0, margin: { bottom: 12 } }}>
        {[0, 1, 2].map((index) => renderRoundSlot(index, round))}
      </UiEntity>
      {round < 3 && card !== null && (
        <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0, margin: { bottom: 10 } }}>
          {getHandTypes().map((type) => renderTypeButton(type, type === card.type))}
        </UiEntity>
      )}
      {round < 3 && card !== null && (
        <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
          {renderArrow('<', card.count > 1, () => stepHandCard(-1))}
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
            {renderMonsterCard(card.slot, FIGHT_HAND_CARD_WIDTH_PX, canPlay ? () => playCard(card.slot) : undefined, card.captures, 1, false)}
          </UiEntity>
          {renderArrow('>', card.count > 1, () => stepHandCard(1))}
        </UiEntity>
      )}
      {round < 3 && card !== null && renderButton('Fight!', () => playCard(card.slot), canPlay, 10)}
    </UiEntity>
  )
}

function renderRoundSlot(index: number, round: number) {
  const monster = currentFight?.attackerTeam[index]
  const current = index === round
  return (
    <UiEntity
      key={index}
      uiTransform={{
        width: FIGHT_HAND_SLOT_WIDTH_PX,
        height: FIGHT_HAND_SLOT_HEIGHT_PX,
        flexShrink: 0,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        margin: { left: index === 0 ? 0 : FIGHT_HAND_SLOT_GAP_PX },
        borderRadius: MATCH_POPUP_RADIUS_PX,
        borderWidth: current ? 4 : 2,
        borderColor: monster !== undefined || current ? MATCH_POPUP_BORDER_COLOR : FUTURE_SLOT_COLOR
      }}
      uiBackground={{ color: monster !== undefined || current ? MATCH_POPUP_BACKGROUND : FUTURE_SLOT_COLOR }}
    >
      {monster !== undefined ? (
        renderMonsterCard(monster.slot, FIGHT_HAND_SLOT_CARD_WIDTH_PX, undefined, monster.captures)
      ) : (
        <GameText text={`${index + 1}`} fontSize={LABEL_FONT_SIZE_PX + 12} />
      )}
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

function renderArrow(label: string, enabled: boolean, onPress: () => void) {
  return (
    <UiEntity
      key={label}
      uiTransform={{
        width: FIGHT_HAND_ARROW_SIZE_PX,
        height: FIGHT_HAND_ARROW_SIZE_PX,
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: FIGHT_HAND_ARROW_SIZE_PX / 2,
        borderWidth: 2,
        borderColor: MATCH_POPUP_BORDER_COLOR
      }}
      uiBackground={{ color: ARROW_COLOR }}
      onMouseDown={enabled ? onPress : undefined}
    >
      <GameText text={label} fontSize={ARROW_FONT_SIZE_PX} color={enabled ? Color4.White() : Color4.create(1, 1, 1, 0.3)} />
    </UiEntity>
  )
}
