import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  BATTLE_FLIP_DURATION,
  BATTLE_POP_DURATION,
  BATTLE_POP_SCALE,
  BATTLE_SHAKE_DURATION,
  BATTLE_SHAKE_OSCILLATIONS,
  BATTLE_SHAKE_PX,
  BATTLE_TREMBLE_HZ,
  BATTLE_TREMBLE_PX,
  BATTLE_RIVALS_MAX_ROWS,
  BATTLE_RIVAL_ROW_HEIGHT_PX,
  BATTLE_RIVAL_CARD_GAP_PX,
  BATTLE_RIVAL_CARD_HEIGHT_PX,
  BATTLE_RIVAL_CARD_WIDTH_PX,
  BATTLE_RIVAL_FACE_SIZE_PX,
  BATTLE_RIVAL_NAME_MAX_CHARS,
  BATTLE_TEXT_FONT_SIZE_PX,
  SCREEN_TEXT_COLOR
} from '../layout'
import { type Rival, type ShownFight, FIGHT_TABLE_HINT, attackRival, battleHistory, historyLoaded, replayFight, battleMessage, getHeadToHead, isNewDefense, revenge, isAttacking, resetBattleView, RIVALS_PER_PAGE, getRivalsPageCount, rivalsLoaded, rivalsPage, stepRivalsPage, getShownRivals, rivalsRankFilter, setRivalsRankFilter } from '../../game/battle'
import { isAtFightTable } from '../../game/fightTables'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import { FALLBACK_PROFILE_PIC_IMAGE } from '../atlas'
import { renderArrow } from '../components'
import { RANKS, getRankName } from '../../shared/stars'
import { GameText, TEXT_IVORY, TEXT_BROWN, TEXT_RED } from '../GameText'
import { renderButton } from './BattleScreen'

const RIVAL_CARD_BACKGROUND = Color4.create(1, 1, 1, 0.25)
const RANK_FILTER_SELECTED_COLOR = Color4.create(0.79, 0.58, 0.21, 1)
const RANK_FILTER_FONT_SIZE_PX = 18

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
        {renderArrow(-1, stepRivalsPage, getRivalsPageCount() > 1)}
        <UiEntity uiTransform={{ height: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', margin: { left: BATTLE_RIVAL_CARD_GAP_PX, right: BATTLE_RIVAL_CARD_GAP_PX } }}>
          {!rivalsLoaded && <GameText text="Loading rivals..." color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />}
          {rivalsLoaded && shown.length === 0 && <GameText text="No rivals in this rank yet" color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />}
          {rivalsLoaded && shown.map(renderRivalCard)}
        </UiEntity>
        {renderArrow(1, stepRivalsPage, getRivalsPageCount() > 1)}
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
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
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

// Where a fight card is in its animation (the fight HUD's and the tutorial's): face down, it turns over, then the winner pops and the loser shakes: which side is up, how squashed it is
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
