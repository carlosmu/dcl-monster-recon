import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { isMobile } from '@dcl/sdk/platform'
import {
  ACCENT_COLOR,
  BATTLE_FLIP_DURATION,
  BATTLE_POP_DURATION,
  BATTLE_POP_SCALE,
  BATTLE_SHAKE_DURATION,
  BATTLE_SHAKE_OSCILLATIONS,
  BATTLE_SHAKE_PX,
  BATTLE_TREMBLE_HZ,
  BATTLE_TREMBLE_PX,
  CTA_BORDER_COLOR,
  CTA_COLOR
} from '../layout'
import {
  ATLAS_03_IMAGE,
  BACK_IMAGE,
  CHECK_ICON_UVS,
  CROSS_ICON_UVS,
  DRAW_ICON_UVS,
  FALLBACK_PROFILE_PIC_IMAGE,
  SCORE_ICON_UVS,
  SELECTOR_ARROW_LEFT_UVS,
  SELECTOR_ARROW_RIGHT_UVS
} from '../atlas'
import {
  type ShownFight,
  FIGHT_TABLE_HINT,
  battleHistory,
  battleMessage,
  historyLoaded,
  historyPage,
  isAttacking,
  isNewDefense,
  replayFight,
  resetBattleView,
  revenge,
  stepHistoryPage
} from '../../game/battle'
import { isAtFightTable } from '../../game/fightTables'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import { CODEX_LINE, CODEX_TEXT_SOFT } from '../codex/codexStyle'
import { GameText, TEXT_BROWN, TEXT_IVORY, TEXT_RED, textIvory } from '../GameText'
import { WON_COLOR } from './BattleScreen'
import { CELL_BACKGROUND, WOOD, WOOD_EDGE, renderIcon } from './CheckpointSelectScreen'

// The history's sizes. On mobile it has to fit the 486px of height inside the frame.
function getHistorySizes() {
  return isMobile()
    ? { rows: 5, row: 66, gap: 6, face: 52, faceGap: 10, nameFont: 22, textFont: 17, mark: 24, result: 100, resultFont: 22, star: 22, buttonWidth: 92, buttonHeight: 46, buttonFont: 20, status: 22, footer: 48, arrow: 36 }
    : { rows: 6, row: 94, gap: 8, face: 74, faceGap: 14, nameFont: 26, textFont: 20, mark: 30, result: 116, resultFont: 27, star: 28, buttonWidth: 104, buttonHeight: 52, buttonFont: 23, status: 30, footer: 56, arrow: 42 }
}
type HistorySizes = ReturnType<typeof getHistorySizes>

const NAME_MAX_CHARS = 16
const FACE_BORDER_PX = 3
const BUTTON_GAP_PX = 8

// Past fights, the NEW ones and then newest first (battle.ts), a page at a time: the rival's face and name over who attacked and when, each
// round (won / lost / drawn), the result with its stars, all from the player's side; Replay plays it
// again, and Revenge attacks back whoever attacked.
export function renderHistoryView() {
  const sizes = getHistorySizes()
  const pages = Math.max(1, Math.ceil(battleHistory.length / sizes.rows))
  const page = Math.min(historyPage, pages - 1)
  const shown = historyLoaded ? battleHistory.slice(page * sizes.rows, (page + 1) * sizes.rows) : []
  // The Revenge column is only there when a fight on the page can use it.
  const canRevenge = shown.some((fight) => !fight.playerAttacked)
  const status = battleMessage !== '' ? battleMessage : canRevenge && !isAtFightTable() ? FIGHT_TABLE_HINT : ''
  return (
    <UiEntity key="history" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      <UiEntity key="rows" uiTransform={{ width: '100%', height: sizes.rows * (sizes.row + sizes.gap), flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
        {shown.length === 0 && (
          <GameText text={historyLoaded ? 'No fights yet' : 'Loading...'} color={TEXT_BROWN} fontSize={sizes.nameFont} uiTransform={{ margin: { top: sizes.row } }} />
        )}
        {shown.map((fight) => renderHistoryRow(fight, canRevenge, sizes))}
      </UiEntity>
      <UiEntity key="status" uiTransform={{ width: '100%', height: sizes.status, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
        {status !== '' && <GameText text={status} color={battleMessage !== '' ? TEXT_RED : TEXT_BROWN} fontSize={sizes.textFont} />}
      </UiEntity>
      <UiEntity key="footer" uiTransform={{ width: '100%', height: sizes.footer, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {renderRowButton('Back', resetBattleView, true, false, sizes)}
        <UiEntity key="pager" uiTransform={{ height: '100%', flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
          {pages > 1 && renderPagerArrow('left', -1, pages, sizes)}
          {pages > 1 && <GameText text={`${page + 1} / ${pages}`} color={TEXT_BROWN} fontSize={sizes.nameFont} uiTransform={{ width: 90 }} />}
          {pages > 1 && renderPagerArrow('right', 1, pages, sizes)}
        </UiEntity>
        {/* As wide as Back, so the pager stays in the middle. */}
        <UiEntity key="space" uiTransform={{ width: sizes.buttonWidth, flexShrink: 0 }} />
      </UiEntity>
    </UiEntity>
  )
}

function renderHistoryRow(fight: ShownFight, canRevenge: boolean, sizes: HistorySizes) {
  const won = fight.winner === 'attacker'
  const lost = fight.winner === 'defender'
  const color = won ? WON_COLOR : lost ? TEXT_RED : TEXT_BROWN
  const name = fight.defenderName.length > NAME_MAX_CHARS ? `${fight.defenderName.slice(0, NAME_MAX_CHARS - 1)}.` : fight.defenderName
  return (
    <UiEntity
      key={`${fight.at}-${fight.rivalAddress}`}
      uiTransform={{
        width: '100%',
        height: sizes.row,
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        padding: { left: 8, right: 8 },
        margin: { bottom: sizes.gap },
        borderRadius: 12,
        borderWidth: 2,
        borderColor: CODEX_LINE
      }}
      uiBackground={{ color: CELL_BACKGROUND }}
    >
      {renderFace(fight, sizes)}
      <UiEntity key="info" uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'column', alignItems: 'flex-start', margin: { left: sizes.faceGap } }}>
        <GameText text={name} color={TEXT_BROWN} fontSize={sizes.nameFont} align="left" />
        <GameText text={`${getHistoryNote(fight)} · ${formatAgo(fight.at)}`} color={CODEX_TEXT_SOFT} fontSize={sizes.textFont} align="left" />
      </UiEntity>
      <UiEntity key="rounds" uiTransform={{ flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
        {fight.matchUps.map((m, index) => (
          <UiEntity key={index} uiTransform={{ flexShrink: 0 }}>
            {renderIcon(ATLAS_03_IMAGE, m.winner === 'attacker' ? CHECK_ICON_UVS : m.winner === 'defender' ? CROSS_ICON_UVS : DRAW_ICON_UVS, sizes.mark)}
          </UiEntity>
        ))}
      </UiEntity>
      <UiEntity key="result" uiTransform={{ width: sizes.result, flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
        <GameText text={won ? 'Victory' : lost ? 'Defeat' : 'Draw'} color={color} fontSize={sizes.resultFont} />
        {fight.playerStars !== 0 && (
          <UiEntity key="stars" uiTransform={{ height: sizes.star, flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
            {renderIcon(BACK_IMAGE, SCORE_ICON_UVS, sizes.star)}
            <GameText text={formatStarChange(fight.playerStars)} color={color} fontSize={sizes.textFont} uiTransform={{ margin: { left: 4 } }} />
          </UiEntity>
        )}
      </UiEntity>
      {canRevenge && (
        <UiEntity key="revenge" uiTransform={{ width: sizes.buttonWidth, flexShrink: 0, margin: { right: BUTTON_GAP_PX } }}>
          {!fight.playerAttacked && renderRowButton('Revenge', () => revenge(fight), !isAttacking() && isAtFightTable(), true, sizes)}
        </UiEntity>
      )}
      {renderRowButton('Replay', () => replayFight(fight), true, false, sizes)}
    </UiEntity>
  )
}

function getHistoryNote(fight: ShownFight): string {
  if (fight.decidedBy === 'forfeit') return fight.playerAttacked ? 'You left' : 'Rival left'
  return fight.playerAttacked ? 'You attacked' : 'Attacked you'
}

// The rival's round profile picture; a defence not seen before has a NEW tag on it.
function renderFace(fight: ShownFight, sizes: HistorySizes) {
  return (
    <UiEntity
      key="face"
      uiTransform={{ width: sizes.face, height: sizes.face, flexShrink: 0, borderRadius: sizes.face / 2, borderWidth: FACE_BORDER_PX, borderColor: WOOD_EDGE }}
      uiBackground={{ color: WOOD }}
    >
      {/* Its own entity over the fill: a face's background is see-through. */}
      <UiEntity
        key="picture"
        uiTransform={{ width: '100%', height: '100%', borderRadius: sizes.face / 2 }}
        uiBackground={{ textureMode: 'stretch', texture: { src: getLeaderboardFaceUrl(fight.rivalAddress) ?? FALLBACK_PROFILE_PIC_IMAGE }, uvs: [0, 0, 0, 1, 1, 1, 1, 0] }}
      />
      {isNewDefense(fight) && (
        <UiEntity
          key="new"
          uiTransform={{
            positionType: 'absolute',
            position: { bottom: -FACE_BORDER_PX, left: 0 },
            width: sizes.face - 2 * FACE_BORDER_PX,
            height: sizes.textFont * 1.15,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 6
          }}
          uiBackground={{ color: ACCENT_COLOR }}
        >
          <GameText text="NEW" color={TEXT_BROWN} fontSize={sizes.textFont * 0.9} />
        </UiEntity>
      )}
    </UiEntity>
  )
}

// Wood, or amber for the one that starts a fight.
function renderRowButton(label: string, onPress: () => void, enabled: boolean, main: boolean, sizes: HistorySizes) {
  const amber = main && enabled
  return (
    <UiEntity
      key={label}
      uiTransform={{
        width: sizes.buttonWidth,
        height: sizes.buttonHeight,
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 10,
        borderWidth: 3,
        borderColor: amber ? CTA_BORDER_COLOR : WOOD_EDGE
      }}
      uiBackground={{ color: amber ? CTA_COLOR : WOOD }}
      onMouseDown={enabled ? onPress : undefined}
    >
      <GameText text={label} color={amber ? TEXT_BROWN : enabled ? TEXT_IVORY : textIvory(0.4)} fontSize={sizes.buttonFont} />
    </UiEntity>
  )
}

function renderPagerArrow(key: string, delta: number, pages: number, sizes: HistorySizes) {
  return (
    <UiEntity key={key} uiTransform={{ width: 64, height: '100%', flexShrink: 0, alignItems: 'center', justifyContent: 'center' }} onMouseDown={() => stepHistoryPage(delta, pages)}>
      {renderIcon(ATLAS_03_IMAGE, delta < 0 ? SELECTOR_ARROW_LEFT_UVS : SELECTOR_ARROW_RIGHT_UVS, sizes.arrow)}
    </UiEntity>
  )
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
