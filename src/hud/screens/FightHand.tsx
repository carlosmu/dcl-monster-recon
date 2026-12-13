import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  FIGHT_HAND_BOX_GAP_PX,
  FIGHT_HAND_BOX_HEIGHT_PX,
  FIGHT_HAND_BOX_WIDTH_PX,
  FIGHT_HAND_CARD_WIDTH_PX,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_RADIUS_PX,
  getPlayButtonBottomPercent
} from '../layout'
import { currentFight, getHandCards, getSelectedHandCard, isPickingCard, playCard, selectHandType, stepHandCard } from '../../game/battle'
import type { MonsterType } from '../../shared/combat'
import { renderMonsterCard } from '../MonsterCard'
import { GameText } from '../GameText'
import { renderButton } from './BattleScreen'

const HAND_TITLE_FONT_SIZE_PX = 28
const TAB_FONT_SIZE_PX = 15
const TAB_HEIGHT_PX = 34
const ARROW_SIZE_PX = 36
const FUTURE_BOX_COLOR = Color4.create(0.4, 0.4, 0.4, 0.6)
const TAB_SELECTED_COLOR = Color4.create(0.79, 0.58, 0.21, 1)
const TAB_COLOR = Color4.create(0, 0, 0, 0.4)

// A live fight's hand, where the Collect / FIGHT button goes: one box per round. Played rounds keep
// the card that was played (framed in gold, with its type), the current one lets the player pick a
// type not played yet (only those are offered) and which of their monsters of that type (arrows),
// then Play; the rounds still to come are grey. Play waits while a round is turning over.
export function FightHand() {
  const round = currentFight?.matchUps.length ?? 0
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
      <UiEntity
        uiTransform={{ padding: { left: 24, right: 24, top: 4, bottom: 4 }, borderRadius: MATCH_POPUP_RADIUS_PX, margin: { bottom: 10 } }}
        uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
      >
        <GameText text={round < 3 ? `Round ${round + 1}: pick any type` : 'All cards played'} fontSize={HAND_TITLE_FONT_SIZE_PX} />
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' }}>
        {[0, 1, 2].map((index) => (index < round ? renderPlayedBox(index) : index === round ? renderCurrentBox(index) : renderFutureBox(index)))}
      </UiEntity>
    </UiEntity>
  )
}

function boxTransform(index: number) {
  return {
    width: FIGHT_HAND_BOX_WIDTH_PX,
    height: FIGHT_HAND_BOX_HEIGHT_PX,
    flexShrink: 0,
    flexDirection: 'column' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    margin: { left: index === 0 ? 0 : FIGHT_HAND_BOX_GAP_PX },
    borderRadius: MATCH_POPUP_RADIUS_PX,
    borderWidth: 2,
    borderColor: MATCH_POPUP_BORDER_COLOR
  }
}

function renderPlayedBox(index: number) {
  const monster = currentFight?.attackerTeam[index]
  return (
    <UiEntity key={index} uiTransform={{ ...boxTransform(index), borderWidth: 4 }} uiBackground={{ color: MATCH_POPUP_BACKGROUND }}>
      <GameText text={monster !== undefined ? `Round ${index + 1}: ${monster.type}` : `Round ${index + 1}`} fontSize={TAB_FONT_SIZE_PX + 4} />
      {monster !== undefined && renderMonsterCard(monster.slot, FIGHT_HAND_CARD_WIDTH_PX, undefined, monster.captures)}
    </UiEntity>
  )
}

function renderFutureBox(index: number) {
  return (
    <UiEntity key={index} uiTransform={{ ...boxTransform(index), borderColor: FUTURE_BOX_COLOR }} uiBackground={{ color: FUTURE_BOX_COLOR }}>
      <GameText text={`Round ${index + 1}`} fontSize={TAB_FONT_SIZE_PX + 4} />
    </UiEntity>
  )
}

function renderCurrentBox(index: number) {
  const card = getSelectedHandCard()
  const available = getHandCards().map((c) => c.type)
  const canPlay = isPickingCard()
  return (
    <UiEntity key={index} uiTransform={{ ...boxTransform(index), justifyContent: 'space-between', padding: 8 }} uiBackground={{ color: MATCH_POPUP_BACKGROUND }}>
      <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0 }}>
        {available.map((type) => renderTypeTab(type, card?.type === type))}
      </UiEntity>
      {card !== null && (
        <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
          {renderArrow('<', card.choiceIndex > 0, () => stepHandCard(card.type, -1))}
          {renderMonsterCard(card.slot, FIGHT_HAND_CARD_WIDTH_PX, canPlay ? () => playCard(card.slot) : undefined, card.captures)}
          {renderArrow('>', card.choiceIndex < card.choiceCount - 1, () => stepHandCard(card.type, 1))}
        </UiEntity>
      )}
      {card !== null && renderButton('Play', () => playCard(card.slot), canPlay)}
    </UiEntity>
  )
}

// A type in the current box's selector (only the ones not played yet this fight): gold when picked.
function renderTypeTab(type: MonsterType, selected: boolean) {
  return (
    <UiEntity
      key={type}
      uiTransform={{ height: TAB_HEIGHT_PX, padding: { left: 6, right: 6 }, margin: { left: 2, right: 2 }, alignItems: 'center', justifyContent: 'center', borderRadius: 6 }}
      uiBackground={{ color: selected ? TAB_SELECTED_COLOR : TAB_COLOR }}
      onMouseDown={() => selectHandType(type)}
    >
      <GameText text={type} fontSize={TAB_FONT_SIZE_PX} />
    </UiEntity>
  )
}

// Steps through the caught monsters of the picked type; an empty box of the same size at either end.
function renderArrow(label: string, enabled: boolean, onPress: () => void) {
  return (
    <UiEntity
      key={label}
      uiTransform={{ width: ARROW_SIZE_PX, height: ARROW_SIZE_PX, flexShrink: 0, margin: { left: 4, right: 4 }, alignItems: 'center', justifyContent: 'center', borderRadius: ARROW_SIZE_PX / 2 }}
      uiBackground={{ color: enabled ? TAB_COLOR : Color4.create(0, 0, 0, 0) }}
      onMouseDown={enabled ? onPress : undefined}
    >
      {enabled && <GameText text={label} fontSize={TAB_FONT_SIZE_PX + 8} />}
    </UiEntity>
  )
}
