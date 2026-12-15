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
  BATTLE_RIVAL_CARD_GAP_PX,
  BATTLE_RIVAL_CARD_HEIGHT_PX,
  BATTLE_RIVAL_CARD_WIDTH_PX,
  BATTLE_RIVAL_FACE_SIZE_PX,
  BATTLE_RIVAL_NAME_MAX_CHARS,
  BATTLE_TEXT_FONT_SIZE_PX,
  MATCH_POPUP_BORDER_COLOR,
  SCREEN_SUBTITLE_FONT_SIZE_PX,
  SCREEN_TEXT_COLOR
} from '../layout'
import { type Rival, type ShownFight, FIGHT_TABLE_HINT, attackRival, battleHistory, historyLoaded, replayFight, battleMessage, currentFight, getFightResultTime, getHeadToHead, isNewDefense, revenge, getMatchUpAnticipation, getMatchUpRevealTime, isAwaitingFinalMatchUp, isUpsetWin, isAttacking, isFightResultShown, leaveFight, resetBattleView, RIVALS_PER_PAGE, getRivalsPageCount, rivalsLoaded, rivalsPage, stepRivalsPage, getShownRivals, rivalsRankFilter, setRivalsRankFilter } from '../../game/battle'
import { isAtFightTable } from '../../game/fightTables'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import { FALLBACK_PROFILE_PIC_IMAGE } from '../atlas'
import { renderCollectionArrow } from '../components'
import type { FightMonster } from '../../shared/combat'
import { type CornerHighlight, renderCardBack, renderMonsterCard } from '../MonsterCard'
import { getCollectionForSlot } from '../../game/collections'
import { RANKS, getRankName } from '../../shared/stars'
import { GameText, TEXT_IVORY, TEXT_BROWN, TEXT_RED, measureGameText } from '../GameText'
import { renderButton } from './BattleScreen'
import { explainMatchUp } from './FightClash'

const NO_FRAME = Color4.create(0, 0, 0, 0)
const LOSER_SHADE = Color4.create(0, 0, 0, 0.55)
const RIVAL_CARD_BACKGROUND = Color4.create(1, 1, 1, 0.25)
const RANK_FILTER_SELECTED_COLOR = Color4.create(0.79, 0.58, 0.21, 1)
const RANK_FILTER_FONT_SIZE_PX = 18
// Stands in for a round not played yet (only drawn face down; its slot sets the card's size).
const UNPLAYED_CARD: FightMonster = { slot: 0, type: 'Strength', level: 0, captures: 0 }
// Why a match-up went that way, under its WIN / LOSE: wrapped to the column (its card plus most of
// the gap), in a box as tall as the longest line needs so the columns don't move.
const WHY_FONT_SIZE_PX = BATTLE_TEXT_FONT_SIZE_PX - 4
const WHY_MAX_WIDTH_PX = BATTLE_FIGHT_CARD_WIDTH_PX * BATTLE_POP_SCALE + BATTLE_FIGHT_COLUMN_GAP_PX
const MATCH_UP_LABEL_HEIGHT_PX = 64 - WHY_FONT_SIZE_PX * 1.2 + measureGameText('Same monster: x99 beats x99 captures', WHY_FONT_SIZE_PX, WHY_MAX_WIDTH_PX).height
// The corner that decided a match-up, lit on both cards: gold on the winner, red on the loser.
const WIN_CORNER_COLOR = Color4.create(1, 0.78, 0.2, 1)
const LOSE_CORNER_COLOR = Color4.create(1, 0.4, 0.35, 1)

// The rival selector, in the top half of the screen so the fight table stays in view: three rival
// cards at a time (face, name, rank and stars, Attack), the arrows page through the rest. The
// practice rival comes first, marked "Practice" instead of a rank. One attack per rival a day (the
// server enforces it; here it just shows).
export function renderRivalsView() {
  const shown = getShownRivals().slice(rivalsPage * RIVALS_PER_PAGE, (rivalsPage + 1) * RIVALS_PER_PAGE)
  return (
    <UiEntity key="rivals" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0, margin: { bottom: 8 } }}>
        {renderRankFilterButton(-1, 'All')}
        {RANKS.map((rank, index) => renderRankFilterButton(index, rank.name))}
      </UiEntity>
      <UiEntity uiTransform={{ width: '100%', height: BATTLE_RIVAL_CARD_HEIGHT_PX, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        {renderCollectionArrow(-1, rivalsPage, stepRivalsPage, getRivalsPageCount(), true)}
        <UiEntity uiTransform={{ height: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', margin: { left: BATTLE_RIVAL_CARD_GAP_PX, right: BATTLE_RIVAL_CARD_GAP_PX } }}>
          {!rivalsLoaded && <GameText text="Loading rivals..." color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />}
          {rivalsLoaded && shown.length === 0 && <GameText text="No rivals in this rank yet" color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />}
          {rivalsLoaded && shown.map(renderRivalCard)}
        </UiEntity>
        {renderCollectionArrow(1, rivalsPage, stepRivalsPage, getRivalsPageCount(), true)}
      </UiEntity>
      {renderFightTableHint()}
      {battleMessage !== '' && <GameText text={battleMessage} color={TEXT_RED} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 10 } }} />}
    </UiEntity>
  )
}

// One of the rank filter's buttons (index -1 = all); gold when picked.
function renderRankFilterButton(index: number, label: string) {
  const selected = rivalsRankFilter === index
  return (
    <UiEntity
      key={label}
      uiTransform={{ padding: { left: 12, right: 12, top: 4, bottom: 4 }, margin: { left: 4, right: 4 }, borderRadius: 10, borderWidth: 2, borderColor: SCREEN_TEXT_COLOR }}
      uiBackground={{ color: selected ? RANK_FILTER_SELECTED_COLOR : Color4.Clear() }}
      onMouseDown={() => setRivalsRankFilter(index)}
    >
      <GameText text={label} color={selected ? TEXT_IVORY : TEXT_BROWN} fontSize={RANK_FILTER_FONT_SIZE_PX} />
    </UiEntity>
  )
}

// Over the rivals and the history while the player isn't at a fight table: why Attack and Revenge
// are disabled.
function renderFightTableHint() {
  if (isAtFightTable()) return null
  return <GameText text={FIGHT_TABLE_HINT} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 10 } }} />
}

function renderRivalCard(rival: Rival, index: number) {
  const name = rival.playerName.length > BATTLE_RIVAL_NAME_MAX_CHARS ? `${rival.playerName.slice(0, BATTLE_RIVAL_NAME_MAX_CHARS - 1)}.` : rival.playerName
  const rank = rival.practice ? 'Practice' : `${getRankName(rival.stars)}${rival.weeklyPosition > 0 ? `  #${rival.weeklyPosition}` : ''}`
  return (
    <UiEntity
      key={rival.address}
      uiTransform={{
        width: BATTLE_RIVAL_CARD_WIDTH_PX,
        height: BATTLE_RIVAL_CARD_HEIGHT_PX,
        flexShrink: 0,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 10,
        margin: { left: index === 0 ? 0 : BATTLE_RIVAL_CARD_GAP_PX },
        borderRadius: 12,
        borderWidth: 2,
        borderColor: SCREEN_TEXT_COLOR
      }}
      uiBackground={{ color: RIVAL_CARD_BACKGROUND }}
    >
      <UiEntity
        uiTransform={{ width: BATTLE_RIVAL_FACE_SIZE_PX, height: BATTLE_RIVAL_FACE_SIZE_PX, flexShrink: 0, borderRadius: 999 }}
        uiBackground={{
          textureMode: 'stretch',
          texture: { src: getLeaderboardFaceUrl(rival.address) ?? FALLBACK_PROFILE_PIC_IMAGE },
          uvs: [0, 0, 0, 1, 1, 1, 1, 0],
          color: Color4.White()
        }}
      />
      <GameText text={name} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX + 2} />
      <GameText text={rank} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />
      {!rival.practice && <GameText text={`${formatStars(rival.stars)}${formatHeadToHead(rival.address)}`} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />}
      {rival.attackedToday ? (
        <GameText text="Attacked today" color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />
      ) : (
        renderButton('Attack', () => attackRival(rival.address), !isAttacking() && isAtFightTable())
      )}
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
  // A live fight's rounds not played yet: both cards face down.
  const matchUp = fight.matchUps[index] ?? { winner: '', reason: '' }
  const attackerWon = matchUp.winner === 'attacker'
  const defenderWon = matchUp.winner === 'defender'
  const label = matchUp.winner === 'draw' ? 'DRAW' : attackerWon ? 'WIN' : 'LOSE'
  const attacker = fight.attackerTeam[index] ?? UNPLAYED_CARD
  const defender = fight.defenderTeam[index] ?? UNPLAYED_CARD
  const why = explainMatchUp(attacker, defender, matchUp.winner, matchUp.reason)
  const corner = matchUp.reason === 'type' || matchUp.reason === 'level' || matchUp.reason === 'captures' ? matchUp.reason : undefined
  return (
    <UiEntity
      key={index}
      uiTransform={{ flexDirection: 'column', alignItems: 'center', flexShrink: 0, margin: { left: index === 0 ? 0 : BATTLE_FIGHT_COLUMN_GAP_PX } }}
    >
      {renderFightCard(`d${index}`, defender, revealTime, getMatchUpAnticipation(index), defenderWon, attackerWon, undefined, corner)}
      <UiEntity uiTransform={{ height: MATCH_UP_LABEL_HEIGHT_PX, flexShrink: 0, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        {index === 2 && isAwaitingFinalMatchUp() && <GameText text="Final match-up!" color={TEXT_RED} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />}
        {revealed && <GameText text={label} color={label === 'LOSE' ? TEXT_RED : TEXT_BROWN} fontSize={BATTLE_RESULT_FONT_SIZE_PX} />}
        {revealed && <GameText text={why} color={TEXT_BROWN} fontSize={WHY_FONT_SIZE_PX} maxWidth={WHY_MAX_WIDTH_PX} />}
      </UiEntity>
      {renderFightCard(`a${index}`, attacker, revealTime, getMatchUpAnticipation(index), attackerWon, defenderWon, undefined, corner)}
    </UiEntity>
  )
}

// One card of a match-up, animated off revealTime (seconds since it started turning over): face
// down, then the back squashes to nothing and the front grows back (the flip), then the winner pops
// in a gold frame and the loser shakes under a shade. Drawn in a box of fixed size, so the
// animation never moves the other cards. corner: the one that decided the match-up, lit once it's settled.
export function renderFightCard(key: string, monster: FightMonster, revealTime: number, anticipation: number, won: boolean, lost: boolean, widthPx: number = BATTLE_FIGHT_CARD_WIDTH_PX, corner?: CornerHighlight['corner']) {
  const collection = getCollectionForSlot(monster.slot)
  const heightPx = widthPx * (collection.prizeGridCols / collection.prizeGridRows)
  const { faceUp, squash, settled, scale, offsetPx } = getFightCardMotion(revealTime, anticipation, won, lost)
  const highlight: CornerHighlight | undefined = corner !== undefined && settled >= 0 && (won || lost) ? { corner, color: won ? WIN_CORNER_COLOR : LOSE_CORNER_COLOR } : undefined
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
          position: { left: offsetPx },
          borderWidth: BATTLE_CARD_FRAME_PX,
          borderColor: settled >= 0 && won ? MATCH_POPUP_BORDER_COLOR : NO_FRAME,
          borderRadius: 8
        }}
      >
        {faceUp
          ? renderMonsterCard(monster.slot, widthPx * scale, undefined, monster.captures, squash, true, true, undefined, highlight)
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

// Where a fight card is in its animation (see renderFightCard): which side is up, how squashed it is
// by the flip, seconds since it settled (negative = not yet), its pop scale and its sideways offset.
export function getFightCardMotion(revealTime: number, anticipation: number, won: boolean, lost: boolean) {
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
  return { faceUp, squash, settled, scale, offsetPx: shakePx + tremblePx }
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
