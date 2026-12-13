import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  BATTLE_RESULT_FONT_SIZE_PX,
  BATTLE_RESULT_POP_DURATION,
  BATTLE_RESULT_POP_SCALE,
  BATTLE_TEXT_FONT_SIZE_PX,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_BORDER_PX,
  MATCH_POPUP_RADIUS_PX
} from '../layout'
import { currentFight, getFightResultTime, isUpsetWin, leaveFight } from '../../game/battle'
import { MONSTER_NAMES } from '../../game/collections'
import type { FightMonster } from '../../shared/combat'
import { GameText } from '../GameText'
import { renderButton } from './BattleScreen'

const PANEL_WIDTH_PX = 720
// After the title pops in, one more line of the summary every LINE_STEP_S seconds.
const FIRST_LINE_DELAY_S = 0.5
const LINE_STEP_S = 0.45
const LINE_FONT_SIZE_PX = BATTLE_TEXT_FONT_SIZE_PX
const GOLD = MATCH_POPUP_BORDER_COLOR
const LIGHT_RED = Color4.create(1, 0.45, 0.4, 1)
const DIM_WHITE = Color4.create(1, 1, 1, 0.75)

interface SummaryLine {
  text: string
  color: Color4
  fontSize: number
}

// The fight's result, in the middle of the screen over the world (dark panel, light text): the title
// pops in, then the summary builds up a line at a time - each round (who met whom and why it went
// that way), how the fight was decided, the star change - and Continue comes last.
export function FightResultPanel() {
  const fight = currentFight
  if (fight === null) return null
  const t = getFightResultTime()
  const title = fight.winner === 'attacker' ? 'Victory!' : fight.winner === 'defender' ? 'Defeat' : 'Draw'
  const titleColor = fight.winner === 'attacker' ? GOLD : fight.winner === 'defender' ? LIGHT_RED : Color4.White()
  const popProgress = Math.min(1, t / BATTLE_RESULT_POP_DURATION)
  const titleFontPx = (BATTLE_RESULT_FONT_SIZE_PX + 20) * (BATTLE_RESULT_POP_SCALE - (BATTLE_RESULT_POP_SCALE - 1) * popProgress)
  const lines = getSummaryLines()
  const shownLines = Math.max(0, Math.floor((t - FIRST_LINE_DELAY_S) / LINE_STEP_S) + 1)
  const done = shownLines >= lines.length
  return (
    <UiEntity
      uiTransform={{
        width: PANEL_WIDTH_PX,
        flexDirection: 'column',
        alignItems: 'center',
        padding: 24,
        borderRadius: MATCH_POPUP_RADIUS_PX,
        borderWidth: MATCH_POPUP_BORDER_PX + 1,
        borderColor: GOLD
      }}
      uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
    >
      <UiEntity uiTransform={{ height: (BATTLE_RESULT_FONT_SIZE_PX + 20) * BATTLE_RESULT_POP_SCALE, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
        <GameText text={title} color={titleColor} fontSize={titleFontPx} />
      </UiEntity>
      <GameText text={`${fight.attackerName} vs ${fight.defenderName}`} color={DIM_WHITE} fontSize={LINE_FONT_SIZE_PX} uiTransform={{ margin: { bottom: 10 } }} />
      {lines.slice(0, shownLines).map((line, index) => (
        <UiEntity key={index} uiTransform={{ flexShrink: 0, margin: { top: 4 } }}>
          <GameText text={line.text} color={line.color} fontSize={line.fontSize} />
        </UiEntity>
      ))}
      {done && renderButton('Continue', leaveFight, true, 16)}
    </UiEntity>
  )
}

function getSummaryLines(): SummaryLine[] {
  const fight = currentFight
  if (fight === null) return []
  const lines: SummaryLine[] = fight.matchUps.map((matchUp, index) => {
    const mine = fight.attackerTeam[index]
    const theirs = fight.defenderTeam[index]
    const outcome = matchUp.winner === 'attacker' ? 'WIN' : matchUp.winner === 'defender' ? 'LOSE' : 'DRAW'
    const why = matchUp.reason === 'type' ? 'by type' : matchUp.reason === 'level' ? 'by level' : matchUp.reason === 'captures' ? 'by captures' : 'same monster'
    return {
      text: `${index + 1}. ${describe(mine)} vs ${describe(theirs)}: ${outcome} ${why}`,
      color: outcome === 'WIN' ? GOLD : outcome === 'LOSE' ? LIGHT_RED : Color4.White(),
      fontSize: LINE_FONT_SIZE_PX
    }
  })
  const wins = fight.matchUps.filter((m) => m.winner === 'attacker').length
  const losses = fight.matchUps.filter((m) => m.winner === 'defender').length
  const levelSum = (team: FightMonster[]) => team.reduce((sum, m) => sum + m.level, 0)
  const decided =
    fight.decidedBy === 'matchUps'
      ? `Rounds won ${wins} - ${losses}`
      : fight.decidedBy === 'levelSum'
        ? `Rounds tied ${wins} - ${losses}. Level sum ${levelSum(fight.attackerTeam)} vs ${levelSum(fight.defenderTeam)}`
        : 'Everything tied'
  lines.push({ text: decided, color: Color4.White(), fontSize: LINE_FONT_SIZE_PX + 4 })
  if (isUpsetWin(fight)) lines.push({ text: 'Upset! You beat a stronger team', color: GOLD, fontSize: LINE_FONT_SIZE_PX + 4 })
  lines.push({ text: describeStars(fight.playerStars, fight.winner), color: fight.playerStars > 0 ? GOLD : fight.playerStars < 0 ? LIGHT_RED : Color4.White(), fontSize: BATTLE_RESULT_FONT_SIZE_PX })
  return lines
}

// The star change, always shown. No change on a win only happens in practice; on a loss, when the
// player had no stars to lose.
function describeStars(stars: number, winner: string): string {
  if (stars !== 0) return `${stars > 0 ? '+' : ''}${stars} ${Math.abs(stars) === 1 ? 'star' : 'stars'}`
  if (winner === 'draw') return 'Draw: 0 stars'
  return winner === 'attacker' ? 'Practice: no stars' : 'No stars lost'
}

// "Rogue Tomato Lv1".
function describe(monster: FightMonster | undefined): string {
  if (monster === undefined) return '?'
  return `${MONSTER_NAMES[monster.slot] ?? 'Monster'} Lv${monster.level}`
}
