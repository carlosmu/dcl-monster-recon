import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { isMobile } from '@dcl/sdk/platform'
import {
  ACCENT_COLOR,
  CLASH_FALL_S,
  CLASH_HIT_S,
  CLASH_RESULT_S,
  CLASH_RUSH_S,
  CLASH_SETTLE_S,
  HUD_PANEL_RADIUS_PX,
  getPlayerClearancePx
} from '../layout'
import { ATLAS_03_IMAGE, LEAF_UVS, LEAF_MIRRORED_UVS } from '../atlas'
import { currentFight, getClash, getRoundPreview } from '../../game/battle'
import { TYPE_BONUS, fightLevel, monsterPower, resolveMatchUp, type FightMonster } from '../../shared/combat'
import { explainLevels } from '../../game/explainRound'
import { renderCardBack, renderCardFront } from '../MonsterCard'
import { GameText, TEXT_IVORY } from '../GameText'
import { WOOD_EDGE } from './CheckpointSelectScreen'
import { LIGHT_GREEN, LIGHT_RED, PANEL_FILL } from './FightResultPanel'
import { t, playerLabel, typeName } from '../../i18n'

// A live fight's round, right of the player, where the rival selector opens (RivalsPanel). While the
// player picks, it shows how the round would go with the monster in the middle of the hand (FightHand):
// both monsters, each one's level, type and bonus, the score that gives, who wins and why. Once
// played, the same panel plays it out in step with the one over the fight table
// (game/tableFightView.ts; timing in layout.ts CLASH_*): they rush at each other and crash: the winner slides to
// the middle and grows, and the loser is knocked off, falling and spinning off the screen (on a draw both bounce
// back). When it ends, the round turns over in the fight HUD at the top (FightHud).

const POP_S = 0.25 // the winner growing at the end
const WIN_SCALE = 1.12
// The loser's way out after the crash: pushed back this far, dropping this far (off the screen),
// turning over this many times.
const KNOCK_PX = 120
const FALL_PX = 900
const SPINS = 3
const PADDING_X_PX = 20
const BORDER_PX = 4
const SIDE_WIDTH_PX = 230 // fits "Lv 20 · Instinct +5"
const VS_WIDTH_PX = 60
const PANEL_WIDTH_PX = 2 * SIDE_WIDTH_PX + VS_WIDTH_PX + 2 * (PADDING_X_PX + BORDER_PX)
const NAME_MAX_CHARS = 14
const VS_FONT_SIZE_PX = 32

// On mobile (720 virtual px tall) it has to fit between the fight HUD's cards and the hand, about
// 350px, whose middle is a bit over the screen's (topPx).
function getSizes() {
  return isMobile()
    ? { topPx: -35, paddingPx: 10, leafPx: 30, titleFontPx: 26, nameFontPx: 22, cardWidthPx: 88, levelFontPx: 22, scoreFontPx: 36, verdictFontPx: 24, whyFontPx: 18 }
    : { topPx: 0, paddingPx: 20, leafPx: 40, titleFontPx: 36, nameFontPx: 26, cardWidthPx: 150, levelFontPx: 25, scoreFontPx: 46, verdictFontPx: 32, whyFontPx: 22 }
}

export function FightClash() {
  const clash = getClash()
  const preview = getRoundPreview()
  const fight = currentFight
  if (fight === null) return null
  // Still picking: the cards stand still, as at the clash's start.
  const time = clash?.time ?? 0
  const index = clash?.index ?? preview?.index ?? 0
  const attacker = clash !== null ? fight.attackerTeam[index] : preview?.attacker
  const defender = clash !== null ? fight.defenderTeam[index] : preview?.defender
  if (attacker === undefined || defender === undefined) return null
  // The server's own rule (shared/combat.ts), so what it says before playing is what happens.
  const { winner, reason } = clash !== null ? fight.matchUps[index] : resolveMatchUp(attacker, defender)
  const sizes = getSizes()
  const [verdict, verdictColor] = winner === 'attacker' ? [t('round.win'), LIGHT_GREEN] as const : winner === 'defender' ? [t('round.lose'), LIGHT_RED] as const : [t('round.draw'), TEXT_IVORY] as const
  return (
    <UiEntity
      uiTransform={{
        width: PANEL_WIDTH_PX,
        // The body centres it; moved so its left edge is clear of the player.
        positionType: 'relative',
        position: { left: PANEL_WIDTH_PX / 2 + getPlayerClearancePx(), top: sizes.topPx },
        flexDirection: 'column',
        alignItems: 'center',
        flexShrink: 0,
        padding: { top: sizes.paddingPx, bottom: sizes.paddingPx, left: PADDING_X_PX, right: PADDING_X_PX },
        borderRadius: HUD_PANEL_RADIUS_PX,
        borderWidth: BORDER_PX,
        borderColor: WOOD_EDGE
      }}
      uiBackground={{ color: PANEL_FILL }}
    >
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
        {renderLeaf(LEAF_UVS, sizes.leafPx)}
        <GameText text={t('common.round', { round: index + 1 })} color={ACCENT_COLOR} fontSize={sizes.titleFontPx} uiTransform={{ margin: { left: 8, right: 8 } }} />
        {renderLeaf(LEAF_MIRRORED_UVS, sizes.leafPx)}
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
        {renderSide('attacker', fight.attackerName, attacker, defender, time, winner)}
        <UiEntity uiTransform={{ width: VS_WIDTH_PX, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
          {(winner === 'draw' || time < CLASH_HIT_S + CLASH_RUSH_S) && <GameText text="VS" fontSize={VS_FONT_SIZE_PX} />}
        </UiEntity>
        {renderSide('defender', playerLabel(fight.defenderName), defender, attacker, time, winner)}
      </UiEntity>
      <UiEntity uiTransform={{ height: sizes.scoreFontPx * 1.25, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        {renderScore(attacker, defender, winner, reason)}
      </UiEntity>
      <GameText text={verdict} color={verdictColor} fontSize={sizes.verdictFontPx} />
      <GameText text={explainRound(attacker, defender, winner, reason)} fontSize={sizes.whyFontPx} />
    </UiEntity>
  )
}

// Why, with the type that beats the other one when there is one; its bonus is already in the score.
function explainRound(attacker: FightMonster, defender: FightMonster, winner: string, reason: string): string {
  const strong = fightLevel(attacker, defender) > attacker.level ? attacker : fightLevel(defender, attacker) > defender.level ? defender : null
  if (strong === null || reason === 'captures' || reason === 'draw') return explainMatchUp(attacker, defender, winner, reason)
  const other = strong === attacker ? defender : attacker
  return t('round.typeBonus', { type: typeName(strong.type), other: typeName(other.type), bonus: TYPE_BONUS })
}

function renderLeaf(uvs: number[], sizePx: number) {
  return <UiEntity uiTransform={{ width: sizePx, height: sizePx, flexShrink: 0 }} uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_03_IMAGE }, uvs }} />
}

// "8 - 7": the levels with the type bonus in. On a tie, what settled it: "Power 3 - 1", or "Draw 8 - 8".
function renderScore(attacker: FightMonster, defender: FightMonster, winner: string, reason: string) {
  const { scoreFontPx } = getSizes()
  const byPower = reason === 'captures'
  const label = byPower ? `${t('common.power')}  ` : winner === 'draw' ? `${t('fight.draw')}  ` : ''
  const mine = byPower ? monsterPower(attacker.captures) : fightLevel(attacker, defender)
  const theirs = byPower ? monsterPower(defender.captures) : fightLevel(defender, attacker)
  return [
    label !== '' && <GameText text={label} fontSize={scoreFontPx * 0.7} />,
    <GameText text={`${mine}`} color={winner === 'attacker' ? ACCENT_COLOR : undefined} fontSize={scoreFontPx} />,
    <GameText text="-" fontSize={scoreFontPx} uiTransform={{ margin: { left: 12, right: 12 } }} />,
    <GameText text={`${theirs}`} color={winner === 'defender' ? ACCENT_COLOR : undefined} fontSize={scoreFontPx} />
  ]
}

// One side: its player's name, the monster in a box of fixed size (so nothing moves the layout) and its
// level and type, in gold with the bonus when its type is the strong one.
function renderSide(side: 'attacker' | 'defender', name: string, monster: FightMonster, rival: FightMonster, time: number, winner: string) {
  const { cardWidthPx: widthPx, nameFontPx, levelFontPx } = getSizes()
  let squash = 1
  let cardUp = true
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
  const strong = fightLevel(monster, rival) > monster.level
  const shown = name.length > NAME_MAX_CHARS ? `${name.slice(0, NAME_MAX_CHARS - 1)}.` : name
  return (
    <UiEntity key={side} uiTransform={{ width: SIDE_WIDTH_PX, flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
      <GameText text={shown} fontSize={nameFontPx} />
      <UiEntity uiTransform={{ width: widthPx * WIN_SCALE, height: widthPx * 1.25 * WIN_SCALE, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
        <UiEntity uiTransform={{ flexShrink: 0, position: { left: offsetPx, top: dropPx }, display: gone ? 'none' : 'flex' }}>
          {cardUp ? renderCardFront(monster.slot, widthPx * scale, monster.captures, squash) : renderCardBack(`clash-${side}`, widthPx, squash)}
        </UiEntity>
      </UiEntity>
      <GameText
        text={`${t('level.short', { level: monster.level })} · ${typeName(monster.type)}${strong ? ` +${TYPE_BONUS}` : ''}`}
        color={strong ? ACCENT_COLOR : undefined}
        fontSize={levelFontPx}
      />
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
