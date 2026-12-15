import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  BATTLE_FLIP_DURATION,
  BATTLE_TEXT_FONT_SIZE_PX,
  CLASH_FALL_S,
  CLASH_HIT_S,
  CLASH_RESULT_S,
  CLASH_REVEAL_S,
  CLASH_RUSH_S,
  CLASH_SETTLE_S,
  FIGHT_CLASH_CARD_WIDTH_PX,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_BORDER_PX,
  MATCH_POPUP_RADIUS_PX
} from '../layout'
import { currentFight, getClash } from '../../game/battle'
import { explainLevels, fightLevel, monsterPower, type FightMonster, type MonsterType } from '../../shared/combat'
import { type CornerHighlight, renderCardBack, renderMonsterCard } from '../MonsterCard'
import { GameText, TEXT_IVORY } from '../GameText'

// A live fight's round played out in the middle of the screen, in step with the one over the fight
// table (game/tableFightView.ts; timing in layout.ts CLASH_*): the player's card and the rival's
// face-down one come up, the rival's turns over, they rush at each other and crash: the winner
// slides to the middle and grows, the loser is knocked off, falling and spinning off the screen,
// and WIN / LOSE shows under each (on a draw both bounce back). When it ends, the round turns over in the
// fight HUD at the top (FightHud). The hand (FightHand) steps aside while it plays.
// Why it went that way shows three ways once it's decided: a line under the cards ("Strength +5:
// Lv13 beats Lv12", "Same type: Lv12 beats Lv5"...), the deciding corner of each card lit (gold on the
// winner, red on the loser), and the type triangle under it all with the rule used lit.

const POP_S = 0.25 // the cards coming up
const WIN_SCALE = 1.2
const LABEL_FONT_SIZE_PX = 30
const NAME_FONT_SIZE_PX = 20
const NAME_MAX_CHARS = 14
const VS_WIDTH_PX = 90
// The loser's way out after the crash: pushed back this far, dropping this far (off the screen),
// turning over this many times.
const KNOCK_PX = 120
const FALL_PX = 900
const SPINS = 3
const GOLD = Color4.create(1, 0.78, 0.2, 1)
const LIGHT_RED = Color4.create(1, 0.4, 0.35, 1)
const LOSER_SHADE = Color4.create(0, 0, 0, 0.55)
const WHY_FONT_SIZE_PX = 24
const DIM = Color4.create(1, 1, 1, 0.35)
// The type triangle: Strength on top, Instinct bottom right, Focus bottom left; each edge a line of
// dots growing towards the type it beats.
const TRIANGLE_WIDTH_PX = 220
const TRIANGLE_HEIGHT_PX = 120
const TRIANGLE_NODE_WIDTH_PX = 90
const TRIANGLE_FONT_SIZE_PX = 16
const TRIANGLE_DOTS = 6
const TRIANGLE_DOT_MIN_PX = 3
const TRIANGLE_DOT_MAX_PX = 9
const TRIANGLE_NODES: Record<MonsterType, { x: number; y: number }> = {
  Strength: { x: TRIANGLE_WIDTH_PX / 2, y: 10 },
  Instinct: { x: TRIANGLE_WIDTH_PX - 40, y: TRIANGLE_HEIGHT_PX - 10 },
  Focus: { x: 40, y: TRIANGLE_HEIGHT_PX - 10 }
}
const TRIANGLE_EDGES: [MonsterType, MonsterType][] = [
  ['Strength', 'Instinct'],
  ['Instinct', 'Focus'],
  ['Focus', 'Strength']
]

export function FightClash() {
  const clash = getClash()
  const fight = currentFight
  if (clash === null || fight === null) return null
  const { index, time } = clash
  const attacker = fight.attackerTeam[index]
  const defender = fight.defenderTeam[index]
  const matchUp = fight.matchUps[index]
  if (attacker === undefined || defender === undefined || matchUp === undefined) return null
  const resulted = time >= CLASH_RESULT_S
  const crashed = time >= CLASH_HIT_S + CLASH_RUSH_S
  const why = explainMatchUp(attacker, defender, matchUp.winner, matchUp.reason)
  return (
    <UiEntity
      uiTransform={{
        flexDirection: 'column',
        alignItems: 'center',
        padding: 20,
        borderRadius: MATCH_POPUP_RADIUS_PX,
        borderWidth: MATCH_POPUP_BORDER_PX,
        borderColor: MATCH_POPUP_BORDER_COLOR
      }}
      uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
    >
      <GameText text={`Round ${index + 1}`} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { bottom: 8 } }} />
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
        {renderSide('attacker', fight.attackerName, attacker, time, matchUp.winner, matchUp.reason)}
        <UiEntity uiTransform={{ width: VS_WIDTH_PX, flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
          {!(crashed && matchUp.winner !== 'draw') && <GameText text="VS" fontSize={LABEL_FONT_SIZE_PX} />}
        </UiEntity>
        {renderSide('defender', fight.defenderName, defender, time, matchUp.winner, matchUp.reason)}
      </UiEntity>
      <UiEntity uiTransform={{ height: WHY_FONT_SIZE_PX * 1.4, flexShrink: 0, alignItems: 'center', justifyContent: 'center', margin: { top: 4 } }}>
        {resulted && <GameText text={why} color={GOLD} fontSize={WHY_FONT_SIZE_PX} />}
      </UiEntity>
      {renderTriangle(resulted ? attacker : undefined, resulted ? defender : undefined, matchUp.winner, matchUp.reason)}
    </UiEntity>
  )
}

// One side: its player's name, the card in a box of fixed size (so nothing moves the layout), and
// WIN / LOSE / DRAW once the round is decided.
function renderSide(side: 'attacker' | 'defender', name: string, monster: FightMonster, time: number, winner: string, reason: string) {
  const widthPx = FIGHT_CLASH_CARD_WIDTH_PX
  const heightPx = widthPx * 1.25
  const resultTime = time - CLASH_RESULT_S
  const won = resultTime >= 0 && winner === side
  const lost = resultTime >= 0 && winner !== side && winner !== 'draw'
  const scale = won ? 1 + (WIN_SCALE - 1) * Math.min(1, resultTime / POP_S) : 1
  // Coming up: squashed sideways to nothing and back. The rival's then turns over the same way.
  let squash = Math.min(1, time / POP_S)
  let faceUp = true
  if (side === 'defender') {
    const flip = time - CLASH_REVEAL_S
    const half = BATTLE_FLIP_DURATION / 2
    faceUp = flip >= half
    if (flip >= 0 && flip < half) squash = 1 - flip / half
    else if (flip >= half && flip < BATTLE_FLIP_DURATION) squash = (flip - half) / half
  }
  // The rush: towards the other card (easing in) until their edges meet. Then the winner slides on
  // to the middle (easing out), the loser is knocked back, dropping and turning over (squashed
  // sideways and back, face and back by turns) until it's gone; on a draw both go back.
  const centerPx = (widthPx * WIN_SCALE + VS_WIDTH_PX) / 2 // from a card's place to the middle
  const meetPx = centerPx - widthPx / 2
  const hit = time - CLASH_HIT_S
  const crash = hit - CLASH_RUSH_S
  let offsetPx = 0
  let dropPx = 0
  let gone = false
  if (hit >= 0 && crash < 0) offsetPx = meetPx * (hit / CLASH_RUSH_S) ** 2
  else if (crash >= 0 && winner === 'draw') offsetPx = crash < CLASH_RUSH_S ? meetPx * (1 - crash / CLASH_RUSH_S) ** 2 : 0
  else if (crash >= 0 && winner === side) offsetPx = meetPx + (centerPx - meetPx) * (1 - (1 - Math.min(1, crash / CLASH_SETTLE_S)) ** 2)
  else if (crash >= 0) {
    const fall = crash / CLASH_FALL_S
    gone = fall >= 1
    offsetPx = meetPx - KNOCK_PX * fall
    dropPx = FALL_PX * fall ** 2
    const turn = Math.cos(SPINS * 2 * Math.PI * fall)
    squash = Math.abs(turn)
    faceUp = turn >= 0
  }
  offsetPx *= side === 'attacker' ? 1 : -1
  const label = winner === 'draw' ? 'DRAW' : won ? 'WIN' : 'LOSE'
  const corner = reason === 'type' || reason === 'level' || reason === 'captures' ? reason : undefined
  const highlight: CornerHighlight | undefined = corner !== undefined && (won || lost) ? { corner, color: won ? GOLD : LIGHT_RED } : undefined
  const shown = name.length > NAME_MAX_CHARS ? `${name.slice(0, NAME_MAX_CHARS - 1)}.` : name
  return (
    <UiEntity key={side} uiTransform={{ flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
      <GameText text={shown} fontSize={NAME_FONT_SIZE_PX} uiTransform={{ margin: { bottom: 4 } }} />
      <UiEntity uiTransform={{ width: widthPx * WIN_SCALE, height: heightPx * WIN_SCALE, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
        <UiEntity uiTransform={{ flexShrink: 0, position: { left: offsetPx, top: dropPx }, display: gone ? 'none' : 'flex' }}>
          {faceUp ? renderMonsterCard(monster.slot, widthPx * scale, undefined, monster.captures, squash, true, true, undefined, highlight) : renderCardBack(`clash-${side}`, widthPx, squash)}
          {lost && (
            <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%' }} uiBackground={{ color: LOSER_SHADE }} />
          )}
        </UiEntity>
      </UiEntity>
      <UiEntity uiTransform={{ height: LABEL_FONT_SIZE_PX * 1.4, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
        {resultTime >= 0 && <GameText text={label} color={label === 'WIN' ? GOLD : label === 'LOSE' ? LIGHT_RED : TEXT_IVORY} fontSize={LABEL_FONT_SIZE_PX} />}
      </UiEntity>
    </UiEntity>
  )
}

// The rule that decided the round, with the winner's value first. The replay (BattleFight) uses it too.
export function explainMatchUp(attacker: FightMonster, defender: FightMonster, winner: string, reason: string): string {
  const [best, worst] = winner === 'defender' ? [defender, attacker] : [attacker, defender]
  if (reason === 'type' || reason === 'level') return explainLevels(best, worst)
  const tied = `Tied at Lv${fightLevel(best, worst)}`
  if (reason === 'captures') return `${tied}: power ${monsterPower(best.captures)} beats ${monsterPower(worst.captures)}`
  return `${tied}, same power: draw`
}

// The type triangle. Before the round is decided (no monsters given) it's all dim; then both
// types light up, and when type decided it the edge used lights gold from winner to loser.
function renderTriangle(attacker: FightMonster | undefined, defender: FightMonster | undefined, winner: string, reason: string) {
  const types = [attacker?.type, defender?.type]
  const winnerType = winner === 'attacker' ? attacker?.type : winner === 'defender' ? defender?.type : undefined
  const loserType = winner === 'attacker' ? defender?.type : winner === 'defender' ? attacker?.type : undefined
  const nodeColor = (type: MonsterType) => (reason !== 'type' ? (types.includes(type) ? TEXT_IVORY : DIM) : type === winnerType ? GOLD : type === loserType ? LIGHT_RED : DIM)
  return (
    <UiEntity uiTransform={{ width: TRIANGLE_WIDTH_PX, height: TRIANGLE_HEIGHT_PX, flexShrink: 0, margin: { top: 4 } }}>
      {TRIANGLE_EDGES.map(([from, to]) => {
        const lit = reason === 'type' && from === winnerType && to === loserType
        const a = TRIANGLE_NODES[from]
        const b = TRIANGLE_NODES[to]
        return Array.from({ length: TRIANGLE_DOTS }, (_, i) => {
          // Dots across the middle of the edge (clear of the names), growing towards the target.
          const t = 0.3 + (0.4 * i) / (TRIANGLE_DOTS - 1)
          const size = TRIANGLE_DOT_MIN_PX + ((TRIANGLE_DOT_MAX_PX - TRIANGLE_DOT_MIN_PX) * i) / (TRIANGLE_DOTS - 1)
          return (
            <UiEntity
              key={`${from}-${i}`}
              uiTransform={{ positionType: 'absolute', position: { left: a.x + (b.x - a.x) * t - size / 2, top: a.y + (b.y - a.y) * t - size / 2 }, width: size, height: size, borderRadius: size / 2 }}
              uiBackground={{ color: lit ? GOLD : DIM }}
            />
          )
        })
      })}
      {(Object.keys(TRIANGLE_NODES) as MonsterType[]).map((type) => (
        <UiEntity
          key={type}
          uiTransform={{ positionType: 'absolute', position: { left: TRIANGLE_NODES[type].x - TRIANGLE_NODE_WIDTH_PX / 2, top: TRIANGLE_NODES[type].y - TRIANGLE_FONT_SIZE_PX / 2 - 2 }, width: TRIANGLE_NODE_WIDTH_PX, justifyContent: 'center' }}
        >
          <GameText text={type} color={nodeColor(type)} fontSize={TRIANGLE_FONT_SIZE_PX} />
        </UiEntity>
      ))}
    </UiEntity>
  )
}
