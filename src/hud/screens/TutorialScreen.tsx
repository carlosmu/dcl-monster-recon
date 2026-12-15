import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import {
  BATTLE_CARD_FRAME_PX,
  BATTLE_CARD_GAP_PX,
  BATTLE_ROW_GAP_PX,
  BATTLE_TEAM_CARD_WIDTH_PX,
  BATTLE_TEXT_FONT_SIZE_PX,
  SCREEN_SUBTITLE_FONT_SIZE_PX,
  getPlankContentTopPx
} from '../layout'
import { handlePlayPressed, playerInPlayArea } from '../../game/gameFlow'
import {
  TUTORIAL_CAPTURES,
  TUTORIAL_RIVAL_ORDER,
  closeTutorial,
  isTutorialFromBattle,
  showTutorialOrder,
  startTutorialFight,
  startTutorialLesson,
  swapTutorialWithNext,
  tutorialMessage,
  tutorialOrder,
  tutorialStep
} from '../../game/tutorial'
import { getCollectionForSlot, getMonsterType } from '../../game/collections'
import { TRAINING_RIVAL, TYPE_BONUS } from '../../shared/combat'
import { renderMonsterCard } from '../MonsterCard'
import { GameText, TEXT_BROWN, TEXT_RED } from '../GameText'
import { Window, renderTitlePlank } from '../Window'
import { getSwapWidthPx, renderButton, renderSwap } from './BattleScreen'
import { renderFightView } from './BattleFight'

const TEXT_MAX_WIDTH_PX = 900
// The loaned trio in collection order (Strength, Instinct, Focus), for the welcome, types and end.
const LOANED = TRAINING_RIVAL.defense

const TITLES: Record<string, string> = { welcome: 'Welcome!', done: 'Well done!' }

// The welcome panel and combat tutorial (game/tutorial.ts), one step at a time in one window. The X
// skips it from any step.
export function TutorialScreen() {
  return (
    <Window onClose={closeTutorial} minHeight="80%">
      {renderTitlePlank(TITLES[tutorialStep] ?? 'How to battle')}
      <UiEntity key="top" uiTransform={{ width: '100%', height: getPlankContentTopPx(), flexShrink: 0 }} />
      {tutorialStep === 'welcome' && renderWelcome()}
      {tutorialStep === 'types' && renderTypes()}
      {tutorialStep === 'order' && renderOrder()}
      {tutorialStep === 'fight' && renderFightView()}
      {tutorialStep === 'done' && renderDone()}
    </Window>
  )
}

function renderWelcome() {
  return (
    <UiEntity key="welcome" uiTransform={{ width: '90%', flexDirection: 'column', alignItems: 'center' }}>
      {renderParagraph('Catch monsters by playing Memory Match.\nThen build a team with them and battle other players.')}
      {renderCardRow('welcome', LOANED, false)}
      <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0, margin: { top: BATTLE_ROW_GAP_PX } }}>
        {renderButton('Try a battle', startTutorialLesson, true)}
        {renderButton('Skip', closeTutorial, true, 0, 16)}
      </UiEntity>
    </UiEntity>
  )
}

function renderTypes() {
  return (
    <UiEntity key="types" uiTransform={{ width: '90%', flexDirection: 'column', alignItems: 'center' }}>
      {renderParagraph('Every monster has a type.')}
      {renderCardRow('types', LOANED, true)}
      {renderParagraph(`Strength is strong against Instinct,\nInstinct against Focus, and Focus against Strength.\nThe stronger type fights with +${TYPE_BONUS} levels.\nThe higher level wins.`)}
      {renderButton('Next', showTutorialOrder, true, BATTLE_ROW_GAP_PX)}
    </UiEntity>
  )
}

// The rival's trio on top, the player's loaned trio below, with the swap arrows between them: each
// fights the one above it, so both rows have the same gaps.
function renderOrder() {
  const { prizeGridCols, prizeGridRows } = getCollectionForSlot(tutorialOrder[0])
  const cardHeight = BATTLE_TEAM_CARD_WIDTH_PX * (prizeGridCols / prizeGridRows)
  return (
    <UiEntity key="order" uiTransform={{ width: '90%', flexDirection: 'column', alignItems: 'center' }}>
      <GameText text={TRAINING_RIVAL.playerName} color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} />
      {renderCardRow('rival', TUTORIAL_RIVAL_ORDER, true, getSwapWidthPx())}
      <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0, margin: { top: 4, bottom: 4 } }}>
        {renderMonsterCard(tutorialOrder[0], BATTLE_TEAM_CARD_WIDTH_PX, undefined, TUTORIAL_CAPTURES)}
        {renderSwap(0, cardHeight, swapTutorialWithNext)}
        {renderMonsterCard(tutorialOrder[1], BATTLE_TEAM_CARD_WIDTH_PX, undefined, TUTORIAL_CAPTURES)}
        {renderSwap(1, cardHeight, swapTutorialWithNext)}
        {renderMonsterCard(tutorialOrder[2], BATTLE_TEAM_CARD_WIDTH_PX, undefined, TUTORIAL_CAPTURES)}
      </UiEntity>
      <GameText text="You" color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} />
      {renderParagraph('Each of your monsters fights the one above it. Win more match-ups to win.\nUse the arrows to swap your monsters.')}
      {tutorialMessage !== '' && <GameText text={tutorialMessage} color={TEXT_RED} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 6 } }} />}
      {renderButton('Fight!', startTutorialFight, true, BATTLE_ROW_GAP_PX)}
    </UiEntity>
  )
}

// Back to the game: from the Battle screen, back there; otherwise straight into Memory Match when
// the player is already in the play area, or where to go when not.
function renderDone() {
  const fromBattle = isTutorialFromBattle()
  return (
    <UiEntity key="done" uiTransform={{ width: '90%', flexDirection: 'column', alignItems: 'center' }}>
      {renderParagraph('You won your first battle!')}
      {renderCardRow('done', LOANED, false)}
      {renderParagraph(
        fromBattle
          ? 'Set your defense team the same way:\nthink about who each monster will face.'
          : 'These monsters were on loan.\nCatch your own in Memory Match: one of each type unlocks Battle.'
      )}
      {!fromBattle && !playerInPlayArea && renderParagraph('Walk into the camp and press COLLECT.')}
      {fromBattle && renderButton('Back to Defense', closeTutorial, true, BATTLE_ROW_GAP_PX)}
      {!fromBattle && playerInPlayArea && renderButton('Start collecting', startCollecting, true, BATTLE_ROW_GAP_PX)}
      {!fromBattle && !playerInPlayArea && renderButton('Got it', closeTutorial, true, BATTLE_ROW_GAP_PX)}
    </UiEntity>
  )
}

function startCollecting() {
  closeTutorial()
  handlePlayPressed()
}

function renderParagraph(text: string) {
  return (
    <GameText
      text={text}
      color={TEXT_BROWN}
      fontSize={BATTLE_TEXT_FONT_SIZE_PX + 4}
      maxWidth={TEXT_MAX_WIDTH_PX}
      uiTransform={{ margin: { top: 10, bottom: 10 } }}
    />
  )
}

// Three cards face up at level 1, optionally with each one's type written under it.
function renderCardRow(key: string, slots: number[], withTypes: boolean, gap: number = BATTLE_CARD_GAP_PX + 2 * BATTLE_CARD_FRAME_PX) {
  return (
    <UiEntity key={key} uiTransform={{ flexDirection: 'row', flexShrink: 0 }}>
      {slots.map((slot, index) => (
        <UiEntity
          key={`${key}-${slot}`}
          uiTransform={{ flexDirection: 'column', alignItems: 'center', flexShrink: 0, margin: { left: index === 0 ? 0 : gap } }}
        >
          {renderMonsterCard(slot, BATTLE_TEAM_CARD_WIDTH_PX, undefined, TUTORIAL_CAPTURES)}
          {withTypes && <GameText text={getMonsterType(slot)} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />}
        </UiEntity>
      ))}
    </UiEntity>
  )
}
