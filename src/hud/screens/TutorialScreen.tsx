import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import { getPlayer } from '@dcl/sdk/players'
import { BATTLE_FLIP_DURATION, BATTLE_RESULT_POP_DURATION, BATTLE_RESULT_POP_SCALE, GAME_TEXT_LINE_HEIGHT_EM, MATCH_POPUP_BORDER_COLOR, getCanvasMainWidthPx, getFramePaddingPx, getPlankContentTopPx } from '../layout'
import { ATLAS_03_IMAGE, FALLBACK_PROFILE_PIC_IMAGE, SELECTOR_ARROW_RIGHT_UVS } from '../atlas'
import { CODEX_LINE, PORTRAIT_ASPECT, TYPE_COLORS } from '../codex/codexStyle'
import { TypeIcon } from '../codex/TypeIcon'
import { currentFight, getFightResultTime, getMatchUpAnticipation, getMatchUpRevealTime, isAwaitingFinalMatchUp, isFightResultShown, leaveFight } from '../../game/battle'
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
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import { TRAINING_RIVAL, TYPE_BONUS, monsterLevel, typeBeats } from '../../shared/combat'
import { renderMonsterCard } from '../MonsterCard'
import { GameText, TEXT_BROWN, TEXT_RED, textIvory } from '../GameText'
import { Window, renderTitlePlank } from '../Window'
import { type Sizes, getSizes, getSwapWidthPx, renderAction, renderSwap, renderWoodCard } from './BattleScreen'
import { CELL_BACKGROUND, WOOD, WOOD_EDGE, renderIcon } from './CheckpointSelectScreen'
import { getFightCardMotion } from './BattleFight'
import { explainMatchUp } from './FightClash'
import { messageText, t, typeName } from '../../i18n'
import type { StringKey } from '../../i18n/en'

// The order and fight steps' two rows of cards, sized so both fit on mobile with what goes under them.
// label: the column saying whose row it is, with their face over their name (ownerFont). outcome, why: each match-up's result between the rows of the fight.
function getRowSizes() {
  return isMobile() ? { row: 146, portrait: 98, label: 80, face: 62, ownerFont: 16, typeIcon: 22, font: 17, outcomeFont: 22, whyFont: 14 } : { row: 200, portrait: 144, label: 100, face: 80, ownerFont: 20, typeIcon: 28, font: 21, outcomeFont: 28, whyFont: 16 }
}
const FIGHTER_BORDER_PX = 4
// The owner's face and name plate: clear of the cards, green for the player and red for the rival.
const OWNER_GAP_PX = 10
const OWNER_PLATE_COLORS = { player: Color4.fromHexString('#2F6B33'), rival: Color4.fromHexString('#8E2B22') }
const LOSER_SHADE = Color4.create(0, 0, 0, 0.55)
const WIN_COLOR = Color4.fromHexString('#2F6B33') // My Defense's fights won
// A card that isn't in a fight: face up and still.
const STILL: FighterMotion = { faceUp: true, squash: 1, settled: -1, scale: 1, offsetPx: 0 }
type FighterMotion = ReturnType<typeof getFightCardMotion>
// The loaned trio in collection order (Strength, Instinct, Focus), for the welcome, types and end.
const LOANED = TRAINING_RIVAL.defense

// The rival's name over two lines.
function getRivalLabel(): string {
  return t('rival.training').replace(' ', '\n')
}

const TITLES: Record<string, StringKey> = { welcome: 'tutorial.welcome', done: 'tutorial.wellDone' }

// The welcome panel and combat tutorial (game/tutorial.ts), one step at a time in one window. The X
// skips it from any step. It looks like My Defense (BattleScreen.tsx), whose cards and buttons it uses.
export function TutorialScreen() {
  const sizes = getSizes()
  return (
    <Window onClose={closeTutorial} minHeight="80%">
      {renderTitlePlank(t(TITLES[tutorialStep] ?? 'common.howToBattle'))}
      <UiEntity key="top" uiTransform={{ width: '100%', height: getPlankContentTopPx(), flexShrink: 0 }} />
      {tutorialStep === 'welcome' && renderWelcome(sizes)}
      {tutorialStep === 'types' && renderTypes(sizes)}
      {tutorialStep === 'order' && renderOrder(sizes)}
      {tutorialStep === 'fight' && renderFight(sizes)}
      {tutorialStep === 'done' && renderDone(sizes)}
    </Window>
  )
}

function renderWelcome(sizes: Sizes) {
  return (
    <UiEntity key="welcome" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      {renderHeading(t('tutorial.intro'), sizes)}
      {renderLoaned(false, sizes)}
      {renderPanel(t('tutorial.introText'), sizes)}
      <UiEntity uiTransform={{ width: '100%', height: sizes.button, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', margin: { top: sizes.gap } }}>
        {renderAction('skip', t('tutorial.skip'), closeTutorial, false, sizes)}
        <UiEntity uiTransform={{ width: sizes.gap, flexShrink: 0 }} />
        {renderAction('lesson', t('tutorial.try'), startTutorialLesson, true, sizes)}
      </UiEntity>
    </UiEntity>
  )
}

// Who beats whom: an arrow from each type to the one it beats (the last beats the first: its card says so).
function renderTypes(sizes: Sizes) {
  return (
    <UiEntity key="types" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      {renderHeading(t('tutorial.types'), sizes)}
      {renderLoaned(true, sizes)}
      {renderPanel(t('tutorial.typesText', { bonus: TYPE_BONUS }), sizes)}
      {renderMainButton(t('tutorial.next'), showTutorialOrder, sizes)}
    </UiEntity>
  )
}

// The rival's trio on top, the player's loaned trio below, with the swap arrows between them: each
// fights the one above it, so both rows have the same gaps.
function renderOrder(sizes: Sizes) {
  const { row } = getRowSizes()
  const gap = <UiEntity uiTransform={{ width: getSwapWidthPx(), flexShrink: 0 }} />
  return (
    <UiEntity key="order" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      {renderTrioRow('rival', getRivalLabel(), TUTORIAL_RIVAL_ORDER.map((slot, index) => renderFighter(index, slot)), gap, gap)}
      <UiEntity uiTransform={{ width: '100%', height: sizes.gap, flexShrink: 0 }} />
      {renderTrioRow('player', t('common.you'), tutorialOrder.map((slot, index) => renderFighter(index, slot)), renderSwap(0, row, swapTutorialWithNext), renderSwap(1, row, swapTutorialWithNext))}
      <GameText
        text={t('tutorial.orderText')}
        color={TEXT_BROWN}
        fontSize={sizes.textFont}
        uiTransform={{ margin: { top: sizes.gap / 2 } }}
      />
      {tutorialMessage !== '' && <GameText text={messageText(tutorialMessage)} color={TEXT_RED} fontSize={sizes.textFont} />}
      {renderMainButton(t('tutorial.fight'), startTutorialFight, sizes)}
    </UiEntity>
  )
}

// The fight, over the same two rows: the cards start face down and turn over one match-up at a time, with
// how each went (the player's side) and why between them. Then the result and Continue, whose room is
// kept from the start so nothing moves.
function renderFight(sizes: Sizes) {
  const fight = currentFight
  if (fight === null) return null
  const { label, outcomeFont, whyFont } = getRowSizes()
  const gap = <UiEntity uiTransform={{ width: getSwapWidthPx(), flexShrink: 0 }} />
  const fighter = (side: 'attacker' | 'defender') => (_: unknown, index: number) => {
    const winner = fight.matchUps[index].winner
    const won = winner === side
    const lost = !won && winner !== 'draw'
    const motion = getFightCardMotion(getMatchUpRevealTime(index), getMatchUpAnticipation(index), won, lost)
    return renderFighter(index, (side === 'attacker' ? fight.attackerTeam : fight.defenderTeam)[index].slot, motion, lost)
  }
  const outcome = (index: number) => {
    const { winner, reason } = fight.matchUps[index]
    const revealed = getMatchUpRevealTime(index) >= BATTLE_FLIP_DURATION
    const [text, color] = winner === 'draw' ? [t('fight.drawCaps'), TEXT_BROWN] as const : winner === 'attacker' ? [t('fight.win'), WIN_COLOR] as const : [t('fight.lose'), TEXT_RED] as const
    return (
      <UiEntity key={`outcome-${index}`} uiTransform={{ width: getFighterWidthPx(), height: '100%', flexShrink: 0, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        {index === 2 && isAwaitingFinalMatchUp() && <GameText text={t('tutorial.finalMatchUp')} color={TEXT_RED} fontSize={sizes.textFont} />}
        {revealed && <GameText text={text} color={color} fontSize={outcomeFont} />}
        {revealed && <GameText text={explainMatchUp(fight.attackerTeam[index], fight.defenderTeam[index], winner, reason)} color={TEXT_BROWN} fontSize={whyFont} />}
      </UiEntity>
    )
  }
  const count = (side: string) => fight.matchUps.filter((m) => m.winner === side).length
  const [title, titleColor] = fight.winner === 'attacker' ? [t('fight.victory'), WIN_COLOR] as const : fight.winner === 'defender' ? [t('fight.defeat'), TEXT_RED] as const : [t('fight.draw'), TEXT_BROWN] as const
  // The title pops in: starts RESULT_POP_SCALE times bigger and settles.
  const pop = BATTLE_RESULT_POP_SCALE - (BATTLE_RESULT_POP_SCALE - 1) * Math.min(1, getFightResultTime() / BATTLE_RESULT_POP_DURATION)
  const shown = isFightResultShown()
  return (
    <UiEntity key="fight" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      {renderTrioRow('rival', getRivalLabel(), fight.defenderTeam.map(fighter('defender')), gap, gap)}
      <UiEntity key="outcomes" uiTransform={{ width: '100%', height: (outcomeFont + whyFont) * 1.25, flexShrink: 0, flexDirection: 'row', padding: { left: label } }}>
        {outcome(0)}
        {gap}
        {outcome(1)}
        {gap}
        {outcome(2)}
      </UiEntity>
      {renderTrioRow('player', t('common.you'), fight.attackerTeam.map(fighter('attacker')), gap, gap)}
      <UiEntity key="result" uiTransform={{ width: '100%', height: sizes.editFont * 1.25, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
        {shown && <GameText text={`${title}   ${count('attacker')} - ${count('defender')}`} color={titleColor} fontSize={sizes.editFont * pop} />}
      </UiEntity>
      {shown ? renderMainButton(t('tutorial.continue'), leaveFight, sizes) : <UiEntity key="main" uiTransform={{ width: '100%', height: sizes.button, flexShrink: 0, margin: { top: sizes.gap } }} />}
    </UiEntity>
  )
}

// Whose trio it is, then its three cards (renderFighter) with something as wide as a swap button between them.
function renderTrioRow(key: 'rival' | 'player', owner: string, cards: ReactEcs.JSX.Element[], between01: ReactEcs.JSX.Element, between12: ReactEcs.JSX.Element) {
  const { row } = getRowSizes()
  return (
    <UiEntity key={key} uiTransform={{ width: '100%', height: row, flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
      {renderOwner(key, owner)}
      {cards[0]}
      {between01}
      {cards[1]}
      {between12}
      {cards[2]}
    </UiEntity>
  )
}

// Whose row it is: their face in a gold ring (like the fight HUD's) over their name on a coloured plate.
function renderOwner(side: 'rival' | 'player', name: string) {
  const { label, face, ownerFont } = getRowSizes()
  const address = side === 'rival' ? TRAINING_RIVAL.address : getPlayer()?.userId ?? ''
  return (
    <UiEntity key="owner" uiTransform={{ width: label, height: '100%', flexShrink: 0, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: { right: OWNER_GAP_PX } }}>
      <UiEntity
        key="face"
        uiTransform={{ width: face, height: face, flexShrink: 0, borderRadius: face / 2, borderWidth: 3, borderColor: MATCH_POPUP_BORDER_COLOR }}
        uiBackground={{ color: WOOD }}
      >
        {/* Its own entity over the fill: a face's background is see-through. */}
        <UiEntity
          uiTransform={{ width: '100%', height: '100%', borderRadius: face / 2 }}
          uiBackground={{ textureMode: 'stretch', texture: { src: getLeaderboardFaceUrl(address) ?? FALLBACK_PROFILE_PIC_IMAGE }, uvs: [0, 0, 0, 1, 1, 1, 1, 0], color: Color4.White() }}
        />
      </UiEntity>
      <UiEntity
        key="name"
        uiTransform={{
          width: label - OWNER_GAP_PX,
          height: name.split('\n').length * ownerFont * GAME_TEXT_LINE_HEIGHT_EM + 8,
          flexShrink: 0,
          alignItems: 'center',
          justifyContent: 'center',
          margin: { top: 4 },
          borderRadius: 8,
          borderWidth: 2,
          borderColor: MATCH_POPUP_BORDER_COLOR
        }}
        uiBackground={{ color: OWNER_PLATE_COLORS[side] }}
      >
        <GameText text={name} fontSize={ownerFont} />
      </UiEntity>
    </UiEntity>
  )
}

function getFighterWidthPx(): number {
  return (getInnerWidthPx() - getRowSizes().label - 2 * getSwapWidthPx()) / 3
}

// A short wooden card: type and level over the portrait; face down, a "?". motion moves it inside a box
// of fixed size, so it never moves the others; while it turns over it's too thin for its text. lost:
// shaded once its match-up is settled.
function renderFighter(position: number, slot: number, motion: FighterMotion = STILL, lost: boolean = false) {
  const { row, portrait, typeIcon, font } = getRowSizes()
  const type = getMonsterType(slot)
  const { faceUp, squash, settled, scale, offsetPx } = motion
  const width = getFighterWidthPx() * squash * scale
  const height = row * scale
  const flat = squash === 1
  return (
    <UiEntity key={`fighter-${position}`} uiTransform={{ width: getFighterWidthPx(), height: row, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
      <UiEntity
        uiTransform={{
          width,
          height,
          flexShrink: 0,
          position: { left: offsetPx },
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: faceUp ? 'space-between' : 'center',
          padding: { top: 6, bottom: 6, left: flat ? 6 : 0, right: flat ? 6 : 0 },
          borderRadius: 14,
          borderWidth: FIGHTER_BORDER_PX,
          borderColor: faceUp ? TYPE_COLORS[type] : WOOD_EDGE
        }}
        uiBackground={{ color: WOOD }}
      >
        {!faceUp && flat && <GameText text="?" color={textIvory(0.6)} fontSize={portrait / 2} />}
        {faceUp && (
          <UiEntity key="type" uiTransform={{ width: '100%', height: typeIcon, flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
            {flat && <TypeIcon type={type} sizePx={typeIcon} />}
            {flat && <GameText text={typeName(type)} fontSize={font} align="left" uiTransform={{ margin: { left: 5 } }} />}
            {flat && <UiEntity uiTransform={{ width: 0, flexGrow: 1 }} />}
            {flat && <GameText text={t('level.short', { level: monsterLevel(slot) })} fontSize={font} align="right" />}
          </UiEntity>
        )}
        {faceUp && renderMonsterCard(slot, portrait * PORTRAIT_ASPECT * scale, undefined, TUTORIAL_CAPTURES, squash, false, false)}
        {lost && settled >= 0 && (
          <UiEntity
            key="shade"
            uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: width - 2 * FIGHTER_BORDER_PX, height: height - 2 * FIGHTER_BORDER_PX, borderRadius: 10 }}
            uiBackground={{ color: LOSER_SHADE }}
          />
        )}
      </UiEntity>
    </UiEntity>
  )
}

// Back to the game: from the Battle screen, back there; otherwise straight into Memory Match when
// the player is already in the play area, or where to go when not.
function renderDone(sizes: Sizes) {
  const fromBattle = isTutorialFromBattle()
  const text = fromBattle
    ? t('tutorial.doneDefense')
    : `${t('tutorial.doneLoan')}${playerInPlayArea ? '' : `\n${t('tutorial.doneWalk')}`}`
  return (
    <UiEntity key="done" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      {renderHeading(t('tutorial.doneTitle'), sizes)}
      {renderLoaned(false, sizes)}
      {renderPanel(text, sizes)}
      {fromBattle
        ? renderMainButton(t('tutorial.backToDefense'), closeTutorial, sizes)
        : playerInPlayArea
          ? renderMainButton(t('tutorial.startCollecting'), startCollecting, sizes)
          : renderMainButton(t('tutorial.gotIt'), closeTutorial, sizes)}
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
    renderWoodCard(`loaned-${slot}`, slot, width, '', versus ? t('tutorial.beats', { type: typeName(typeBeats(getMonsterType(slot))) }) : t('level.short', { level: monsterLevel(slot) }), sizes, TUTORIAL_CAPTURES)
  const between = (
    <UiEntity uiTransform={{ width: gap, height: '100%', flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
      {versus && renderIcon(ATLAS_03_IMAGE, SELECTOR_ARROW_RIGHT_UVS, gap)}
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
