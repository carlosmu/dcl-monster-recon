import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  BATTLE_CARD_FRAME_PX,
  BATTLE_FIGHT_CARD_WIDTH_PX,
  BATTLE_FIGHT_COLUMN_GAP_PX,
  BATTLE_FLIP_DURATION,
  BATTLE_POP_DURATION,
  BATTLE_POP_SCALE,
  BATTLE_RESULT_POP_DURATION,
  BATTLE_RESULT_POP_SCALE,
  BATTLE_SHAKE_DURATION,
  BATTLE_SHAKE_OSCILLATIONS,
  BATTLE_SHAKE_PX,
  BATTLE_TREMBLE_HZ,
  BATTLE_TREMBLE_PX,
  BATTLE_RESULT_FONT_SIZE_PX,
  BATTLE_RIVALS_MAX_ROWS,
  BATTLE_RIVAL_ROW_HEIGHT_PX,
  BATTLE_TEXT_FONT_SIZE_PX,
  MATCH_POPUP_BORDER_COLOR,
  SCREEN_SUBTITLE_FONT_SIZE_PX,
  SCREEN_TEXT_COLOR
} from '../layout'
import {
  type Rival,
  type ShownFight,
  FIGHT_TABLE_HINT,
  attackRival,
  battleHistory,
  historyLoaded,
  replayFight,
  battleMessage,
  currentFight,
  getFightResultTime,
  getHeadToHead,
  isNewDefense,
  revenge,
  getMatchUpAnticipation,
  getMatchUpRevealTime,
  isAwaitingFinalMatchUp,
  isUpsetWin,
  isAttacking,
  isFightResultShown,
  leaveFight,
  resetBattleView,
  rivals,
  rivalsLoaded
} from '../../game/battle'
import { isAtFightTable } from '../../game/fightTables'
import type { FightMonster } from '../../shared/combat'
import { renderCardBack, renderMonsterCard } from '../MonsterCard'
import { getCollectionForSlot } from '../../game/collections'
import { getRankName } from '../../shared/stars'
import { GameText, TEXT_BROWN, TEXT_RED } from '../GameText'
import { renderButton } from './BattleScreen'

const NO_FRAME = Color4.create(0, 0, 0, 0)
const LOSER_SHADE = Color4.create(0, 0, 0, 0.55)

// Rival selector: everyone with a defence team, by stars, each with their rank. One
// attack per rival a day (the server enforces it; here it just shows). The practice rival always
// comes first, marked "Practice" instead of a level. The list is capped at
// BATTLE_RIVALS_MAX_ROWS, since the window doesn't scroll.
export function renderRivalsView() {
  const shown = rivals.slice(0, BATTLE_RIVALS_MAX_ROWS)
  return (
    <UiEntity key="rivals" uiTransform={{ width: '90%', flexDirection: 'column', alignItems: 'center' }}>
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <GameText text="Find a rival" color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} />
        {renderButton('Back', resetBattleView, true)}
      </UiEntity>
      {renderFightTableHint()}
      {!rivalsLoaded && <GameText text="Loading rivals..." color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 20 } }} />}
      {rivalsLoaded && shown.map(renderRivalRow)}
      {battleMessage !== '' && <GameText text={battleMessage} color={TEXT_RED} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 10 } }} />}
    </UiEntity>
  )
}

// Over the rivals and the history while the player isn't at a fight table: why Attack and Revenge
// are disabled.
function renderFightTableHint() {
  if (isAtFightTable()) return null
  return <GameText text={FIGHT_TABLE_HINT} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 10 } }} />
}

function renderRivalRow(rival: Rival) {
  return (
    <UiEntity
      key={rival.address}
      uiTransform={{
        width: '100%',
        height: BATTLE_RIVAL_ROW_HEIGHT_PX,
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: { bottom: 1, top: 0, left: 0, right: 0 },
        borderColor: SCREEN_TEXT_COLOR
      }}
    >
      <GameText text={rival.playerName} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX + 4} align="left" uiTransform={{ width: 0, flexGrow: 1 }} />
      <GameText text={rival.practice ? 'Practice' : `${getRankName(rival.stars)}  ${formatStars(rival.stars)}${rival.weeklyPosition > 0 ? `  #${rival.weeklyPosition}` : ''}${formatHeadToHead(rival.address)}`} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ width: 400 }} />
      <UiEntity uiTransform={{ width: 200, flexShrink: 0, alignItems: 'center', justifyContent: 'flex-end', flexDirection: 'row' }}>
        {rival.attackedToday ? (
          <GameText text="Attacked today" color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />
        ) : (
          renderButton('Attack', () => attackRival(rival.address), !isAttacking() && isAtFightTable())
        )}
      </UiEntity>
    </UiEntity>
  )
}

// Past fights, newest first: when, who attacked whom (defences not seen before marked NEW), the
// result and each match-up (W / L / D), all from the player's side; Replay plays it again, and
// Revenge attacks back whoever attacked. Capped at BATTLE_RIVALS_MAX_ROWS like the rivals.
export function renderHistoryView() {
  return (
    <UiEntity key="history" uiTransform={{ width: '90%', flexDirection: 'column', alignItems: 'center' }}>
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <GameText text="History" color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} />
        {renderButton('Back', resetBattleView, true)}
      </UiEntity>
      {renderFightTableHint()}
      {!historyLoaded && <GameText text="Loading..." color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 20 } }} />}
      {historyLoaded && battleHistory.length === 0 && (
        <GameText text="No fights yet." color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 20 } }} />
      )}
      {historyLoaded && battleHistory.slice(0, BATTLE_RIVALS_MAX_ROWS).map(renderHistoryRow)}
      {battleMessage !== '' && <GameText text={battleMessage} color={TEXT_RED} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 10 } }} />}
    </UiEntity>
  )
}

function renderHistoryRow(fight: ShownFight, index: number) {
  const who = fight.playerAttacked ? `You attacked ${fight.defenderName}` : `${isNewDefense(fight) ? 'NEW  ' : ''}${fight.defenderName} attacked you`
  const marks = fight.matchUps.map((m) => (m.winner === 'attacker' ? 'W' : m.winner === 'defender' ? 'L' : 'D')).join(' ')
  const outcome = fight.winner === 'attacker' ? 'Victory' : fight.winner === 'defender' ? 'Defeat' : 'Draw'
  const result = fight.playerStars === 0 ? outcome : `${outcome} ${formatStarChange(fight.playerStars)}`
  return (
    <UiEntity
      key={`${fight.at}-${index}`}
      uiTransform={{
        width: '100%',
        height: BATTLE_RIVAL_ROW_HEIGHT_PX,
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: { bottom: 1, top: 0, left: 0, right: 0 },
        borderColor: SCREEN_TEXT_COLOR
      }}
    >
      <GameText text={formatAgo(fight.at)} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} align="left" uiTransform={{ width: 90 }} />
      <GameText text={who} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} align="left" uiTransform={{ width: 0, flexGrow: 1 }} />
      {/* The result over each match-up's W / L / D, in one column to leave room for the buttons. */}
      <GameText text={`${result}
${marks}`} color={fight.winner === 'defender' ? TEXT_RED : TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ width: 130 }} />
      {renderButton('Replay', () => replayFight(fight), true)}
      {!fight.playerAttacked && renderButton('Revenge', () => revenge(fight), !isAttacking() && isAtFightTable(), 0, 8)}
    </UiEntity>
  )
}

// "  You 2-1": the player's record against a rival, when they've fought before.
function formatHeadToHead(address: string): string {
  const { won, lost } = getHeadToHead(address)
  return won + lost === 0 ? '' : `  You ${won}-${lost}`
}

// "12 stars", "1 star".
export function formatStars(stars: number): string {
  return `${stars} ${stars === 1 ? 'star' : 'stars'}`
}

// "+3", "-1".
function formatStarChange(change: number): string {
  return change > 0 ? `+${change}` : `${change}`
}

// "just now", "5m ago", "3h ago", "2d ago".
function formatAgo(at: number): string {
  const minutes = Math.floor((Date.now() - at) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

// The fight, from the player's side (attacker or defender, see ShownFight): the rival's trio on top, the player's below,
// match-up by match-up in columns. Both start face down and turn over one match-up at a time; the
// winner of each is framed in gold, the loser shaded, with why it won between them. Then the result.
export function renderFightView() {
  const fight = currentFight
  if (fight === null) return null
  return (
    <UiEntity key="fight" uiTransform={{ width: '90%', flexDirection: 'column', alignItems: 'center' }}>
      <GameText text={fight.defenderName} color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} />
      <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0, margin: { top: 6 } }}>
        {[0, 1, 2].map((index) => renderMatchUpColumn(index))}
      </UiEntity>
      <GameText text="You" color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} uiTransform={{ margin: { top: 6 } }} />
      {isFightResultShown() && renderFightResult()}
    </UiEntity>
  )
}

function renderMatchUpColumn(index: number) {
  const fight = currentFight
  if (fight === null) return null
  const revealTime = getMatchUpRevealTime(index)
  // The label shows once the cards have turned over.
  const revealed = revealTime >= BATTLE_FLIP_DURATION
  const matchUp = fight.matchUps[index]
  const attackerWon = matchUp.winner === 'attacker'
  const defenderWon = matchUp.winner === 'defender'
  const label = matchUp.winner === 'draw' ? 'DRAW' : attackerWon ? 'WIN' : 'LOSE'
  const reason = matchUp.reason === 'type' ? 'by type' : matchUp.reason === 'level' ? 'by level' : 'same type and level'
  return (
    <UiEntity
      key={index}
      uiTransform={{ flexDirection: 'column', alignItems: 'center', flexShrink: 0, margin: { left: index === 0 ? 0 : BATTLE_FIGHT_COLUMN_GAP_PX } }}
    >
      {renderFightCard(`d${index}`, fight.defenderTeam[index], revealTime, getMatchUpAnticipation(index), defenderWon, attackerWon)}
      <UiEntity uiTransform={{ height: 64, flexShrink: 0, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        {index === 2 && isAwaitingFinalMatchUp() && <GameText text="Final match-up!" color={TEXT_RED} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />}
        {revealed && <GameText text={label} color={label === 'LOSE' ? TEXT_RED : TEXT_BROWN} fontSize={BATTLE_RESULT_FONT_SIZE_PX} />}
        {revealed && <GameText text={reason} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX - 4} />}
      </UiEntity>
      {renderFightCard(`a${index}`, fight.attackerTeam[index], revealTime, getMatchUpAnticipation(index), attackerWon, defenderWon)}
    </UiEntity>
  )
}

// One card of a match-up, animated off revealTime (seconds since it started turning over): face
// down, then the back squashes to nothing and the front grows back (the flip), then the winner pops
// in a gold frame and the loser shakes under a shade. Drawn in a box of fixed size, so the
// animation never moves the other cards.
function renderFightCard(key: string, monster: FightMonster, revealTime: number, anticipation: number, won: boolean, lost: boolean) {
  const widthPx = BATTLE_FIGHT_CARD_WIDTH_PX
  const collection = getCollectionForSlot(monster.slot)
  const heightPx = widthPx * (collection.prizeGridCols / collection.prizeGridRows)
  const half = BATTLE_FLIP_DURATION / 2
  const faceUp = revealTime >= half
  const squash = revealTime <= 0 ? 1 : revealTime < half ? 1 - revealTime / half : Math.min(1, (revealTime - half) / half)
  const settled = revealTime - BATTLE_FLIP_DURATION
  const popProgress = won && settled >= 0 && settled < BATTLE_POP_DURATION ? settled / BATTLE_POP_DURATION : -1
  const scale = popProgress >= 0 ? 1 + (BATTLE_POP_SCALE - 1) * Math.sin(Math.PI * popProgress) : 1
  const shakeProgress = lost && settled >= 0 && settled < BATTLE_SHAKE_DURATION ? settled / BATTLE_SHAKE_DURATION : -1
  const shakePx = shakeProgress >= 0 ? BATTLE_SHAKE_PX * Math.sin(shakeProgress * BATTLE_SHAKE_OSCILLATIONS * 2 * Math.PI) * (1 - shakeProgress) : 0
  // Before turning over, the face-down card trembles harder and harder (anticipation).
  const tremblePx = anticipation > 0 ? BATTLE_TREMBLE_PX * anticipation * Math.sin(revealTime * BATTLE_TREMBLE_HZ * 2 * Math.PI) : 0
  return (
    <UiEntity
      key={key}
      uiTransform={{
        width: widthPx * BATTLE_POP_SCALE + 2 * BATTLE_CARD_FRAME_PX,
        height: heightPx * BATTLE_POP_SCALE + 2 * BATTLE_CARD_FRAME_PX,
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <UiEntity
        uiTransform={{
          flexShrink: 0,
          position: { left: shakePx + tremblePx },
          borderWidth: BATTLE_CARD_FRAME_PX,
          borderColor: settled >= 0 && won ? MATCH_POPUP_BORDER_COLOR : NO_FRAME,
          borderRadius: 8
        }}
      >
        {faceUp
          ? renderMonsterCard(monster.slot, widthPx * scale, undefined, monster.level, squash)
          : renderCardBack(key, widthPx, squash)}
        {settled >= 0 && lost && (
          <UiEntity
            uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%' }}
            uiBackground={{ color: LOSER_SHADE }}
          />
        )}
      </UiEntity>
    </UiEntity>
  )
}

function renderFightResult() {
  const fight = currentFight
  if (fight === null) return null
  const title = fight.winner === 'attacker' ? 'Victory!' : fight.winner === 'defender' ? 'Defeat' : 'Draw'
  const wins = fight.matchUps.filter((m) => m.winner === 'attacker').length
  const losses = fight.matchUps.filter((m) => m.winner === 'defender').length
  const levelSum = (team: FightMonster[]) => team.reduce((sum, m) => sum + m.level, 0)
  const detail =
    fight.decidedBy === 'matchUps'
      ? `${wins} - ${losses} in match-ups`
      : fight.decidedBy === 'levelSum'
        ? `Tied match-ups. Level sum ${levelSum(fight.attackerTeam)} vs ${levelSum(fight.defenderTeam)}`
        : 'Everything tied'
  // The title pops in: starts RESULT_POP_SCALE times bigger and settles.
  const popProgress = Math.min(1, getFightResultTime() / BATTLE_RESULT_POP_DURATION)
  const titleScale = BATTLE_RESULT_POP_SCALE - (BATTLE_RESULT_POP_SCALE - 1) * popProgress
  const titleFontPx = BATTLE_RESULT_FONT_SIZE_PX + 16
  return (
    <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', flexShrink: 0, margin: { top: 10 } }}>
      <UiEntity uiTransform={{ height: titleFontPx * BATTLE_RESULT_POP_SCALE * 1.2, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
        <GameText text={title} color={fight.winner === 'defender' ? TEXT_RED : TEXT_BROWN} fontSize={titleFontPx * titleScale} />
      </UiEntity>
      {isUpsetWin(fight) && (
        <UiEntity uiTransform={{ height: BATTLE_RESULT_FONT_SIZE_PX * BATTLE_RESULT_POP_SCALE * 1.2, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
          <GameText text="Upset! You beat a stronger team" color={MATCH_POPUP_BORDER_COLOR} fontSize={BATTLE_RESULT_FONT_SIZE_PX * titleScale} />
        </UiEntity>
      )}
      <GameText text={detail} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />
      {fight.playerStars !== 0 && (
        <GameText text={`${formatStarChange(fight.playerStars)} ${Math.abs(fight.playerStars) === 1 ? 'star' : 'stars'}`} color={fight.playerStars < 0 ? TEXT_RED : TEXT_BROWN} fontSize={BATTLE_RESULT_FONT_SIZE_PX} />
      )}
      {renderButton('Continue', leaveFight, true, 10)}
    </UiEntity>
  )
}
