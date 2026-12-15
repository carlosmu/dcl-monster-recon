import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import {
  ACCENT_COLOR,
  BATTLE_FLIP_DURATION,
  CLASH_FALL_S,
  CLASH_HIT_S,
  CLASH_RESULT_S,
  CLASH_REVEAL_S,
  CLASH_RUSH_S,
  CLASH_SETTLE_S,
  FIGHT_CLASH_CARD_WIDTH_PX,
  HUD_PANEL_RADIUS_PX,
  getPlayerClearancePx
} from '../layout'
import { ATLAS_03_IMAGE, LEAF_UVS, LEAF_MIRRORED_UVS } from '../atlas'
import { currentFight, getClash } from '../../game/battle'
import { TYPE_BONUS, fightLevel, monsterPower, type FightMonster } from '../../shared/combat'
import { explainLevels } from '../../game/explainRound'
import { renderCardBack, renderMonsterCard } from '../MonsterCard'
import { GameText } from '../GameText'
import { WOOD_EDGE } from './CheckpointSelectScreen'
import { PANEL_FILL } from './FightResultPanel'
import { t, playerLabel, typeName } from '../../i18n'

// A live fight's round played out right of the player, where the rival selector opens (RivalsPanel), in step with the one over the fight
// table (game/tableFightView.ts; timing in layout.ts CLASH_*): the player's monster and the rival's
// face-down card come up, the rival's turns over, they rush at each other and crash: the winner slides to
// the middle and the loser is knocked off, falling and spinning off the screen (on a draw both bounce
// back). Then the winner grows and the score shows: the levels they fought with, the winner's in gold. Under each, its level and, once both are seen, the strong type's bonus. When it ends, the
// round turns over in the fight HUD at the top (FightHud). The hand (FightHand) steps aside while it plays.

const POP_S = 0.25 // the cards coming up, and the winner growing at the end
const WIN_SCALE = 1.12
// The loser's way out after the crash: pushed back this far, dropping this far (off the screen),
// turning over this many times.
const KNOCK_PX = 120
const FALL_PX = 900
const SPINS = 3
const PADDING_PX = 20
const BORDER_PX = 4
const SIDE_WIDTH_PX = 230 // fits "Lv 20 · Instinct +5"
const VS_WIDTH_PX = 60
const PANEL_WIDTH_PX = 2 * SIDE_WIDTH_PX + VS_WIDTH_PX + 2 * (PADDING_PX + BORDER_PX)
const TITLE_FONT_SIZE_PX = 36
const LEAF_SIZE_PX = 40
const NAME_FONT_SIZE_PX = 26
const NAME_MAX_CHARS = 14
const VS_FONT_SIZE_PX = 32
const LEVEL_FONT_SIZE_PX = 25
const SCORE_FONT_SIZE_PX = 46

export function FightClash() {
  const clash = getClash()
  const fight = currentFight
  if (clash === null || fight === null) return null
  const { index, time } = clash
  const attacker = fight.attackerTeam[index]
  const defender = fight.defenderTeam[index]
  const matchUp = fight.matchUps[index]
  if (attacker === undefined || defender === undefined || matchUp === undefined) return null
  return (
    <UiEntity
      uiTransform={{
        width: PANEL_WIDTH_PX,
        // The body centres it; moved so its left edge is clear of the player.
        positionType: 'relative',
        position: { left: PANEL_WIDTH_PX / 2 + getPlayerClearancePx() },
        flexDirection: 'column',
        alignItems: 'center',
        flexShrink: 0,
        padding: PADDING_PX,
        borderRadius: HUD_PANEL_RADIUS_PX,
        borderWidth: BORDER_PX,
        borderColor: WOOD_EDGE
      }}
      uiBackground={{ color: PANEL_FILL }}
    >
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
        {renderLeaf(LEAF_UVS)}
        <GameText text={t('common.round', { round: index + 1 })} color={ACCENT_COLOR} fontSize={TITLE_FONT_SIZE_PX} uiTransform={{ margin: { left: 8, right: 8 } }} />
        {renderLeaf(LEAF_MIRRORED_UVS)}
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
        {renderSide('attacker', fight.attackerName, attacker, defender, time, matchUp.winner)}
        <UiEntity uiTransform={{ width: VS_WIDTH_PX, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
          {(matchUp.winner === 'draw' || time < CLASH_HIT_S + CLASH_RUSH_S) && <GameText text="VS" fontSize={VS_FONT_SIZE_PX} />}
        </UiEntity>
        {renderSide('defender', playerLabel(fight.defenderName), defender, attacker, time, matchUp.winner)}
      </UiEntity>
      <UiEntity uiTransform={{ height: SCORE_FONT_SIZE_PX * 1.25, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        {time >= CLASH_RESULT_S && renderScore(attacker, defender, matchUp.winner, matchUp.reason)}
      </UiEntity>
    </UiEntity>
  )
}

function renderLeaf(uvs: number[]) {
  return <UiEntity uiTransform={{ width: LEAF_SIZE_PX, height: LEAF_SIZE_PX, flexShrink: 0 }} uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_03_IMAGE }, uvs }} />
}

// "8 - 7": the levels with the type bonus in. On a tie, what settled it: "Power 3 - 1", or "Draw 8 - 8".
function renderScore(attacker: FightMonster, defender: FightMonster, winner: string, reason: string) {
  const byPower = reason === 'captures'
  const label = byPower ? `${t('common.power')}  ` : winner === 'draw' ? `${t('fight.draw')}  ` : ''
  const mine = byPower ? monsterPower(attacker.captures) : fightLevel(attacker, defender)
  const theirs = byPower ? monsterPower(defender.captures) : fightLevel(defender, attacker)
  return [
    label !== '' && <GameText text={label} fontSize={SCORE_FONT_SIZE_PX * 0.7} />,
    <GameText text={`${mine}`} color={winner === 'attacker' ? ACCENT_COLOR : undefined} fontSize={SCORE_FONT_SIZE_PX} />,
    <GameText text="-" fontSize={SCORE_FONT_SIZE_PX} uiTransform={{ margin: { left: 12, right: 12 } }} />,
    <GameText text={`${theirs}`} color={winner === 'defender' ? ACCENT_COLOR : undefined} fontSize={SCORE_FONT_SIZE_PX} />
  ]
}

// One side: its player's name, the monster in a box of fixed size (so nothing moves the layout) and its
// level. The rival's monster and level are hidden until its card turns over.
function renderSide(side: 'attacker' | 'defender', name: string, monster: FightMonster, rival: FightMonster, time: number, winner: string) {
  const widthPx = FIGHT_CLASH_CARD_WIDTH_PX
  const half = BATTLE_FLIP_DURATION / 2
  const flip = time - CLASH_REVEAL_S
  const revealed = flip >= half // the rival's card
  // Coming up: squashed sideways to nothing and back. The rival's then turns over the same way.
  let squash = Math.min(1, time / POP_S)
  if (side === 'defender' && flip >= 0 && flip < BATTLE_FLIP_DURATION) squash = Math.abs(1 - flip / half)
  const faceUp = side === 'attacker' || revealed
  let cardUp = faceUp
  // The rush: towards the other one (easing in) until their edges meet. Then the winner slides on to the
  // middle (easing out), the loser is knocked back, dropping and turning over (squashed sideways and
  // back, face and back by turns) until it's gone; on a draw both go back.
  const centerPx = (SIDE_WIDTH_PX + VS_WIDTH_PX) / 2 // from a card's place to the middle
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
    cardUp = turn >= 0
  }
  offsetPx *= side === 'attacker' ? 1 : -1
  const settle = Math.max(0, Math.min(1, (time - CLASH_RESULT_S) / POP_S))
  const scale = winner === side ? 1 + (WIN_SCALE - 1) * settle : 1
  const bonus = revealed && fightLevel(monster, rival) > monster.level ? ` · ${typeName(monster.type)} +${TYPE_BONUS}` : ''
  const shown = name.length > NAME_MAX_CHARS ? `${name.slice(0, NAME_MAX_CHARS - 1)}.` : name
  return (
    <UiEntity key={side} uiTransform={{ width: SIDE_WIDTH_PX, flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
      <GameText text={shown} fontSize={NAME_FONT_SIZE_PX} />
      <UiEntity uiTransform={{ width: widthPx * WIN_SCALE, height: widthPx * 1.25 * WIN_SCALE, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
        <UiEntity uiTransform={{ flexShrink: 0, position: { left: offsetPx, top: dropPx }, display: gone ? 'none' : 'flex' }}>
          {cardUp ? renderMonsterCard(monster.slot, widthPx * scale, undefined, monster.captures, squash, false, false) : renderCardBack(`clash-${side}`, widthPx, squash)}
        </UiEntity>
      </UiEntity>
      <GameText text={faceUp ? `${t('level.short', { level: monster.level })}${bonus}` : ' '} fontSize={LEVEL_FONT_SIZE_PX} />
    </UiEntity>
  )
}

// The rule that decided the round, with the winner's value first. For the fight's
// result (FightResultPanel) and the tutorial.
export function explainMatchUp(attacker: FightMonster, defender: FightMonster, winner: string, reason: string): string {
  const [best, worst] = winner === 'defender' ? [defender, attacker] : [attacker, defender]
  if (reason === 'type' || reason === 'level') return explainLevels(best, worst)
  const level = fightLevel(best, worst)
  if (reason === 'captures') return t('explain.power', { level, best: monsterPower(best.captures), worst: monsterPower(worst.captures) })
  return t('explain.samePower', { level })
}
