import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import {
  ACCENT_COLOR,
  BATTLE_RESULT_POP_DURATION,
  BATTLE_RESULT_POP_SCALE,
  GAME_TEXT_LINE_HEIGHT_EM,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_RADIUS_PX,
  getCanvasMainWidthPx
} from '../layout'
import {
  FIGHT_RESULT_ICONS_IMAGE,
  FIGHT_RESULT_PANEL_IMAGE,
  FIGHT_RESULT_PANEL_SLICE,
  LAUREL_LEFT_UVS,
  LAUREL_RIGHT_UVS,
  ROUND_DRAW_UVS,
  ROUND_LOST_UVS,
  ROUND_WON_UVS
} from '../atlas'
import { type ShownFight, currentFight, getFightResultTime, isUpsetWin, leaveFight } from '../../game/battle'
import { MONSTER_NAMES } from '../../game/collections'
import type { FightMonster } from '../../shared/combat'
import { GameText, TEXT_BROWN, TEXT_IVORY, textIvory } from '../GameText'
import { renderMonsterCard } from '../MonsterCard'

// After the title pops in, one more part of the summary every LINE_STEP_S seconds.
const FIRST_LINE_DELAY_S = 0.5
const LINE_STEP_S = 0.45

const PANEL_SIDE_PADDING_PX = 28
const TITLE_WIDTH_PX = 230
const LAUREL_SIZE_PX = 76
const PLAYER_NAME_FONT_SIZE_PX = 28
const PLAYER_NAME_MAX_CHARS = 18
const SCORE_FONT_SIZE_PX = 46
const SCORE_DIGIT_WIDTH_PX = 34
// The middle column, shared by the score and every round, so all three columns line up.
const CENTER_WIDTH_PX = 160
const ROUND_ICON_SIZE_PX = 40
const ROUND_REASON_FONT_SIZE_PX = 22
const MONSTER_NAME_FONT_SIZE_PX = 22
// A longer monster name goes on two lines.
const MONSTER_NAME_LINE_MAX_CHARS = 16
const MONSTER_LEVEL_FONT_SIZE_PX = 20
const PORTRAIT_GAP_PX = 12
const SEPARATOR_PX = 2
const SPECIAL_FONT_SIZE_PX = 26
const REWARD_FONT_SIZE_PX = 22
const BUTTON_WIDTH_PX = 240
const BUTTON_HEIGHT_PX = 52
const BUTTON_FONT_SIZE_PX = 28

const GOLD = ACCENT_COLOR
const LIGHT_RED = Color4.create(1, 0.45, 0.4, 1)
const SEPARATOR_COLOR = Color4.create(MATCH_POPUP_BORDER_COLOR.r, MATCH_POPUP_BORDER_COLOR.g, MATCH_POPUP_BORDER_COLOR.b, 0.45)

// The sizes that follow the screen's height: on mobile (720 virtual px tall) the whole panel has to
// fit between the fight HUD and the bottom edge, about 540px.
function getSizes() {
  return isMobile()
    ? { paddingPx: 18, titleFontPx: 56, rowHeightPx: 84, portraitWidthPx: 60 }
    : { paddingPx: 26, titleFontPx: 64, rowHeightPx: 104, portraitWidthPx: 76 }
}

// The fight's result, in the middle of the screen over the world: the title pops in, then the
// summary builds up a part at a time - each round (who met whom and why it went that way), how a
// tie was decided or an upset, the star change - and Continue comes last. Every part keeps its
// space from the start, so the panel doesn't grow while it builds up.
export function FightResultPanel() {
  const fight = currentFight
  if (fight === null) return null
  const t = getFightResultTime()
  const sizes = getSizes()
  const won = fight.winner === 'attacker'
  const lost = fight.winner === 'defender'
  const popProgress = Math.min(1, t / BATTLE_RESULT_POP_DURATION)
  const titleFontPx = sizes.titleFontPx * (BATTLE_RESULT_POP_SCALE - (BATTLE_RESULT_POP_SCALE - 1) * popProgress)
  const showLaurels = won && popProgress === 1
  const special = getSpecialLine(fight)
  const rounds = fight.matchUps.length
  const rewardPart = rounds + (special === null ? 0 : 1)
  const shownParts = Math.max(0, Math.floor((t - FIRST_LINE_DELAY_S) / LINE_STEP_S) + 1)
  const done = shownParts > rewardPart
  return (
    <UiEntity
      uiTransform={{
        width: getCanvasMainWidthPx(),
        flexShrink: 0,
        flexDirection: 'column',
        alignItems: 'center',
        padding: { top: sizes.paddingPx, bottom: sizes.paddingPx, left: PANEL_SIDE_PADDING_PX, right: PANEL_SIDE_PADDING_PX }
      }}
      uiBackground={{
        textureMode: 'nine-slices',
        texture: { src: FIGHT_RESULT_PANEL_IMAGE },
        textureSlices: { top: FIGHT_RESULT_PANEL_SLICE, bottom: FIGHT_RESULT_PANEL_SLICE, left: FIGHT_RESULT_PANEL_SLICE, right: FIGHT_RESULT_PANEL_SLICE }
      }}
    >
      <UiEntity uiTransform={{ height: sizes.titleFontPx * GAME_TEXT_LINE_HEIGHT_EM, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        {showLaurels && renderIcon('laurel-left', LAUREL_LEFT_UVS, LAUREL_SIZE_PX)}
        <UiEntity key="title" uiTransform={{ width: TITLE_WIDTH_PX, height: '100%', flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
          <GameText text={won ? 'Victory!' : lost ? 'Defeat' : 'Draw'} color={won ? GOLD : lost ? LIGHT_RED : TEXT_IVORY} fontSize={titleFontPx} />
        </UiEntity>
        {showLaurels && renderIcon('laurel-right', LAUREL_RIGHT_UVS, LAUREL_SIZE_PX)}
      </UiEntity>
      {renderScore(fight)}
      {fight.matchUps.map((_, index) => renderRound(fight, index, index < shownParts))}
      <UiEntity uiTransform={{ width: '100%', height: SEPARATOR_PX, flexShrink: 0, margin: { bottom: 6 } }} uiBackground={{ color: SEPARATOR_COLOR }} />
      {special !== null && renderFooterLine('special', special.text, special.color, SPECIAL_FONT_SIZE_PX, rounds < shownParts)}
      {renderFooterLine('reward', describeStars(fight.playerStars, fight.winner), TEXT_IVORY, REWARD_FONT_SIZE_PX, done)}
      <UiEntity uiTransform={{ height: BUTTON_HEIGHT_PX, flexShrink: 0, margin: { top: 8 } }}>
        {done && (
          <UiEntity
            uiTransform={{ width: BUTTON_WIDTH_PX, height: BUTTON_HEIGHT_PX, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: MATCH_POPUP_RADIUS_PX }}
            uiBackground={{ color: GOLD }}
            onMouseDown={leaveFight}
          >
            <GameText text="Continue" color={TEXT_BROWN} fontSize={BUTTON_FONT_SIZE_PX} />
          </UiEntity>
        )}
      </UiEntity>
    </UiEntity>
  )
}

// Both players' names with the rounds each won between them, the fight winner's in gold.
function renderScore(fight: ShownFight) {
  const roundsWon = (side: string) => fight.matchUps.filter((m) => m.winner === side).length
  const digit = (side: string) => (
    <UiEntity key={side} uiTransform={{ width: SCORE_DIGIT_WIDTH_PX, flexShrink: 0, justifyContent: 'center' }}>
      <GameText text={`${roundsWon(side)}`} color={fight.winner === side ? GOLD : TEXT_IVORY} fontSize={SCORE_FONT_SIZE_PX} />
    </UiEntity>
  )
  return (
    <UiEntity uiTransform={{ width: '100%', flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
      {renderPlayerName('attacker', fight.attackerName)}
      <UiEntity uiTransform={{ width: CENTER_WIDTH_PX, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        {digit('attacker')}
        <GameText text="-" fontSize={SCORE_FONT_SIZE_PX} />
        {digit('defender')}
      </UiEntity>
      {renderPlayerName('defender', fight.defenderName)}
    </UiEntity>
  )
}

function renderPlayerName(side: string, name: string) {
  const shown = name.length > PLAYER_NAME_MAX_CHARS ? `${name.slice(0, PLAYER_NAME_MAX_CHARS - 1)}.` : name
  return (
    <UiEntity key={side} uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'row', justifyContent: 'center' }}>
      <GameText text={shown} fontSize={PLAYER_NAME_FONT_SIZE_PX} />
    </UiEntity>
  )
}

// One round: the player's monster | how it went and why | the rival's monster.
function renderRound(fight: ShownFight, index: number, shown: boolean) {
  const { winner, reason } = fight.matchUps[index]
  const outcome = winner === 'attacker' ? 'Won' : winner === 'defender' ? 'Lost' : 'Draw'
  const iconUvs = winner === 'attacker' ? ROUND_WON_UVS : winner === 'defender' ? ROUND_LOST_UVS : ROUND_DRAW_UVS
  const why = reason === 'type' ? `${outcome} by type` : reason === 'level' ? `${outcome} by level` : reason === 'captures' ? `${outcome} by power` : 'Same monster'
  return (
    <UiEntity key={`round-${index}`} uiTransform={{ width: '100%', height: getSizes().rowHeightPx, flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
      <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: SEPARATOR_PX }} uiBackground={{ color: SEPARATOR_COLOR }} />
      {shown && renderMonster('attacker', fight.attackerTeam[index])}
      {shown && (
        <UiEntity key="result" uiTransform={{ width: CENTER_WIDTH_PX, flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
          {renderIcon('icon', iconUvs, ROUND_ICON_SIZE_PX)}
          <GameText text={why} fontSize={ROUND_REASON_FONT_SIZE_PX} />
        </UiEntity>
      )}
      {shown && renderMonster('defender', fight.defenderTeam[index])}
    </UiEntity>
  )
}

// A monster's side of a round, its portrait at the panel's edge: portrait, name and level for the
// player, mirrored for the rival.
function renderMonster(side: 'attacker' | 'defender', monster: FightMonster | undefined) {
  const mine = side === 'attacker'
  const align = mine ? 'left' : 'right'
  return (
    <UiEntity key={side} uiTransform={{ width: 0, flexGrow: 1, flexDirection: mine ? 'row' : 'row-reverse', alignItems: 'center' }}>
      {monster !== undefined && renderMonsterCard(monster.slot, getSizes().portraitWidthPx, undefined, monster.captures, 1, false, false)}
      <UiEntity
        key="text"
        uiTransform={{ flexShrink: 0, flexDirection: 'column', alignItems: mine ? 'flex-start' : 'flex-end', margin: mine ? { left: PORTRAIT_GAP_PX } : { right: PORTRAIT_GAP_PX } }}
      >
        <GameText text={monster === undefined ? '?' : splitName(MONSTER_NAMES[monster.slot] ?? 'Monster')} fontSize={MONSTER_NAME_FONT_SIZE_PX} align={align} />
        {monster !== undefined && <GameText text={`Lv ${monster.level}`} color={textIvory(0.75)} fontSize={MONSTER_LEVEL_FONT_SIZE_PX} align={align} />}
      </UiEntity>
    </UiEntity>
  )
}

// A long name on two lines, broken at the space that leaves them the most even.
function splitName(name: string): string {
  if (name.length <= MONSTER_NAME_LINE_MAX_CHARS) return name
  const words = name.split(' ')
  const breaks = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])
  const longest = (lines: string[]) => Math.max(...lines.map((line) => line.length))
  return breaks.length === 0 ? name : breaks.reduce((best, lines) => (longest(lines) < longest(best) ? lines : best)).join('\n')
}

function renderIcon(key: string, uvs: number[], sizePx: number) {
  return (
    <UiEntity
      key={key}
      uiTransform={{ width: sizePx, height: sizePx, flexShrink: 0 }}
      uiBackground={{ textureMode: 'stretch', texture: { src: FIGHT_RESULT_ICONS_IMAGE }, uvs }}
    />
  )
}

// A line under the rounds; its space is there before it shows.
function renderFooterLine(key: string, text: string, color: Color4, fontSize: number, shown: boolean) {
  return (
    <UiEntity key={key} uiTransform={{ height: fontSize * GAME_TEXT_LINE_HEIGHT_EM, flexShrink: 0, justifyContent: 'center' }}>
      {shown && <GameText text={text} color={color} fontSize={fontSize} />}
    </UiEntity>
  )
}

// What the score alone doesn't say: an upset, or how a tie on rounds was settled. Never both: an
// upset is won with the lower level sum, a tie with the higher one.
function getSpecialLine(fight: ShownFight): { text: string; color: Color4 } | null {
  if (isUpsetWin(fight)) return { text: 'Upset! You beat a stronger team', color: GOLD }
  if (fight.decidedBy === 'matchUps') return null
  if (fight.decidedBy !== 'levelSum') return { text: 'Everything tied', color: TEXT_IVORY }
  const levelSum = (team: FightMonster[]) => team.reduce((sum, m) => sum + m.level, 0)
  return { text: `Rounds tied. Level sum ${levelSum(fight.attackerTeam)} vs ${levelSum(fight.defenderTeam)}`, color: TEXT_IVORY }
}

// The star change, always shown. No change on a win only happens in practice; on a loss, when the
// player had no stars to lose.
function describeStars(stars: number, winner: string): string {
  if (stars !== 0) return `${stars > 0 ? '+' : ''}${stars} ${Math.abs(stars) === 1 ? 'star' : 'stars'}`
  if (winner !== 'attacker' && winner !== 'defender') return 'Draw: 0 stars'
  return winner === 'attacker' ? 'Practice: no stars' : 'No stars lost'
}
