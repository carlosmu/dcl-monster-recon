import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { isMobile } from '@dcl/sdk/platform'
import { getCanvasMainWidthPx, getFramePaddingPx, getPlankContentTopPx } from '../layout'
import { SELECTOR_ARROW_RIGHT_UVS, SELECTOR_ICONS_IMAGE } from '../atlas'
import { CODEX_LINE, PORTRAIT_ASPECT, TYPE_COLORS } from '../codex/codexStyle'
import { TypeIcon } from '../codex/TypeIcon'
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
import { getMonsterType } from '../../game/collections'
import { TRAINING_RIVAL, TYPE_BONUS, monsterLevel, typeBeats } from '../../shared/combat'
import { renderMonsterCard } from '../MonsterCard'
import { GameText, TEXT_BROWN, TEXT_RED } from '../GameText'
import { Window, renderTitlePlank } from '../Window'
import { type Sizes, getSizes, getSwapWidthPx, renderAction, renderSwap, renderWoodCard } from './BattleScreen'
import { CELL_BACKGROUND, WOOD, renderIcon } from './CheckpointSelectScreen'
import { renderFightView } from './BattleFight'

// The order step's two rows of cards, sized so both fit on mobile with the text and the button.
function getOrderSizes() {
  return isMobile() ? { row: 146, portrait: 98, label: 80, typeIcon: 22, font: 17 } : { row: 200, portrait: 144, label: 100, typeIcon: 28, font: 21 }
}
// The loaned trio in collection order (Strength, Instinct, Focus), for the welcome, types and end.
const LOANED = TRAINING_RIVAL.defense

const TITLES: Record<string, string> = { welcome: 'Welcome!', done: 'Well done!' }

// The welcome panel and combat tutorial (game/tutorial.ts), one step at a time in one window. The X
// skips it from any step. It looks like My Defense (BattleScreen.tsx), whose cards and buttons it uses.
export function TutorialScreen() {
  const sizes = getSizes()
  return (
    <Window onClose={closeTutorial} minHeight="80%">
      {renderTitlePlank(TITLES[tutorialStep] ?? 'How to battle')}
      <UiEntity key="top" uiTransform={{ width: '100%', height: getPlankContentTopPx(), flexShrink: 0 }} />
      {tutorialStep === 'welcome' && renderWelcome(sizes)}
      {tutorialStep === 'types' && renderTypes(sizes)}
      {tutorialStep === 'order' && renderOrder(sizes)}
      {tutorialStep === 'fight' && renderFightView()}
      {tutorialStep === 'done' && renderDone(sizes)}
    </Window>
  )
}

function renderWelcome(sizes: Sizes) {
  return (
    <UiEntity key="welcome" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      {renderHeading('Catch, build a team, battle', sizes)}
      {renderLoaned(false, sizes)}
      {renderPanel('Catch monsters by playing Memory Match.\nThen build a team with them and battle other players.', sizes)}
      <UiEntity uiTransform={{ width: '100%', height: sizes.button, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', margin: { top: sizes.gap } }}>
        {renderAction('skip', 'Skip', closeTutorial, false, sizes)}
        <UiEntity uiTransform={{ width: sizes.gap, flexShrink: 0 }} />
        {renderAction('lesson', 'TRY A BATTLE', startTutorialLesson, true, sizes)}
      </UiEntity>
    </UiEntity>
  )
}

// Who beats whom: an arrow from each type to the one it beats (the last beats the first: its card says so).
function renderTypes(sizes: Sizes) {
  return (
    <UiEntity key="types" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      {renderHeading('Every monster has a type', sizes)}
      {renderLoaned(true, sizes)}
      {renderPanel(`The stronger type fights with +${TYPE_BONUS} levels.\nThe higher level wins.`, sizes)}
      {renderMainButton('NEXT', showTutorialOrder, sizes)}
    </UiEntity>
  )
}

// The rival's trio on top, the player's loaned trio below, with the swap arrows between them: each
// fights the one above it, so both rows have the same gaps.
function renderOrder(sizes: Sizes) {
  const { row } = getOrderSizes()
  const gap = <UiEntity uiTransform={{ width: getSwapWidthPx(), flexShrink: 0 }} />
  return (
    <UiEntity key="order" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      {renderOrderRow('rival', TRAINING_RIVAL.playerName.replace(' ', '\n'), TUTORIAL_RIVAL_ORDER, gap, gap)}
      <UiEntity uiTransform={{ width: '100%', height: sizes.gap, flexShrink: 0 }} />
      {renderOrderRow('player', 'You', tutorialOrder, renderSwap(0, row, swapTutorialWithNext), renderSwap(1, row, swapTutorialWithNext))}
      <GameText
        text={'Each monster fights the one above it. Win more match-ups to win.\nUse the arrows to swap your monsters.'}
        color={TEXT_BROWN}
        fontSize={sizes.textFont}
        uiTransform={{ margin: { top: sizes.gap / 2 } }}
      />
      {tutorialMessage !== '' && <GameText text={tutorialMessage} color={TEXT_RED} fontSize={sizes.textFont} />}
      {renderMainButton('FIGHT!', startTutorialFight, sizes)}
    </UiEntity>
  )
}

// Whose trio it is, then its three cards with something as wide as a swap button between them.
function renderOrderRow(key: string, owner: string, slots: number[], between01: ReactEcs.JSX.Element, between12: ReactEcs.JSX.Element) {
  const { row, label, font } = getOrderSizes()
  return (
    <UiEntity key={key} uiTransform={{ width: '100%', height: row, flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
      <UiEntity uiTransform={{ width: label, height: '100%', flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
        <GameText text={owner} color={TEXT_BROWN} fontSize={font} />
      </UiEntity>
      {renderFighter(0, slots[0])}
      {between01}
      {renderFighter(1, slots[1])}
      {between12}
      {renderFighter(2, slots[2])}
    </UiEntity>
  )
}

// A short wooden card: type and level over the portrait.
function renderFighter(position: number, slot: number) {
  const { portrait, label, typeIcon, font } = getOrderSizes()
  const type = getMonsterType(slot)
  return (
    <UiEntity
      key={`fighter-${position}`}
      uiTransform={{
        width: (getInnerWidthPx() - label - 2 * getSwapWidthPx()) / 3,
        height: '100%',
        flexShrink: 0,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 6,
        borderRadius: 14,
        borderWidth: 4,
        borderColor: TYPE_COLORS[type]
      }}
      uiBackground={{ color: WOOD }}
    >
      <UiEntity uiTransform={{ width: '100%', flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
        <TypeIcon type={type} sizePx={typeIcon} />
        <GameText text={type} fontSize={font} align="left" uiTransform={{ margin: { left: 5 } }} />
        <UiEntity uiTransform={{ width: 0, flexGrow: 1 }} />
        <GameText text={`Lv ${monsterLevel(slot)}`} fontSize={font} align="right" />
      </UiEntity>
      {renderMonsterCard(slot, portrait * PORTRAIT_ASPECT, undefined, TUTORIAL_CAPTURES, 1, false, false)}
    </UiEntity>
  )
}

// Back to the game: from the Battle screen, back there; otherwise straight into Memory Match when
// the player is already in the play area, or where to go when not.
function renderDone(sizes: Sizes) {
  const fromBattle = isTutorialFromBattle()
  const text = fromBattle
    ? 'Set your defense team the same way:\nthink about who each monster will face.'
    : `These monsters were on loan.\nCatch your own in Memory Match: one of each type unlocks Battle.${playerInPlayArea ? '' : '\nWalk into the camp and press COLLECT.'}`
  return (
    <UiEntity key="done" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      {renderHeading('You won your first battle!', sizes)}
      {renderLoaned(false, sizes)}
      {renderPanel(text, sizes)}
      {fromBattle
        ? renderMainButton('BACK TO DEFENSE', closeTutorial, sizes)
        : playerInPlayArea
          ? renderMainButton('START COLLECTING', startCollecting, sizes)
          : renderMainButton('GOT IT', closeTutorial, sizes)}
    </UiEntity>
  )
}

function startCollecting() {
  closeTutorial()
  handlePlayPressed()
}

function getInnerWidthPx(): number {
  return getCanvasMainWidthPx() - 2 * getFramePaddingPx()
}

// The step's heading between two lines.
function renderHeading(text: string, sizes: Sizes) {
  return (
    <UiEntity key="heading" uiTransform={{ width: '100%', height: sizes.header, flexShrink: 0, flexDirection: 'row', alignItems: 'center', margin: { bottom: 4 } }}>
      <UiEntity uiTransform={{ width: 0, flexGrow: 1, height: 2 }} uiBackground={{ color: CODEX_LINE }} />
      <GameText text={text} color={TEXT_BROWN} fontSize={sizes.headerFont} uiTransform={{ margin: { left: 10, right: 10 } }} />
      <UiEntity uiTransform={{ width: 0, flexGrow: 1, height: 2 }} uiBackground={{ color: CODEX_LINE }} />
    </UiEntity>
  )
}

// The loaned trio on My Defense's cards. versus: an arrow between them and what each type beats.
function renderLoaned(versus: boolean, sizes: Sizes) {
  const gap = versus ? getSwapWidthPx() : sizes.cardGap
  const width = (getInnerWidthPx() - 2 * gap) / 3
  const card = (slot: number) =>
    renderWoodCard(`loaned-${slot}`, slot, width, '', versus ? `Beats ${typeBeats(getMonsterType(slot))}` : `Lv ${monsterLevel(slot)}`, sizes, TUTORIAL_CAPTURES)
  const between = (
    <UiEntity uiTransform={{ width: gap, height: '100%', flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
      {versus && renderIcon(SELECTOR_ICONS_IMAGE, SELECTOR_ARROW_RIGHT_UVS, gap)}
    </UiEntity>
  )
  return (
    <UiEntity key="loaned" uiTransform={{ width: '100%', height: sizes.card, flexShrink: 0, flexDirection: 'row' }}>
      {card(LOANED[0])}
      {between}
      {card(LOANED[1])}
      {between}
      {card(LOANED[2])}
    </UiEntity>
  )
}

// The step's text, in a pale box like My Defense's rank.
function renderPanel(text: string, sizes: Sizes) {
  return (
    <UiEntity
      key="panel"
      uiTransform={{ width: '100%', flexShrink: 0, alignItems: 'center', justifyContent: 'center', margin: { top: sizes.gap }, padding: { top: sizes.gap / 2, bottom: sizes.gap / 2 }, borderRadius: 12, borderWidth: 2, borderColor: CODEX_LINE }}
      uiBackground={{ color: CELL_BACKGROUND }}
    >
      <GameText text={text} color={TEXT_BROWN} fontSize={sizes.statsFont} />
    </UiEntity>
  )
}

function renderMainButton(label: string, onPress: () => void, sizes: Sizes) {
  return (
    <UiEntity key="main" uiTransform={{ width: '100%', height: sizes.button, flexShrink: 0, flexDirection: 'row', justifyContent: 'center', margin: { top: sizes.gap } }}>
      {renderAction(label, label, onPress, true, sizes)}
    </UiEntity>
  )
}
