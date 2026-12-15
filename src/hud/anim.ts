import { isMobile } from '@dcl/sdk/platform'
import { Color4 } from '@dcl/sdk/math'
import { CellState, TOAST_EXIT_DURATION, TOAST_SHAKE_DURATION, countdownStart, currentBoardIndex, elapsedTime, gameOver, playButtonSpinnerUntil, screen, timeRemaining, toastExitStartedAt, toastPhase, toastPhaseStartedAt, toastShakeStartedAt, totalScore, won, wonAt } from '../game/gameFlow'
import { CARD_FEEDBACK_BORDER_PX, CARD_FLIP_DURATION, CARD_MATCH_BORDER_HOLD, CARD_MATCH_BORDER_PX, CARD_MATCH_COLOR, CARD_MATCH_FLASH_DURATION, CARD_MATCH_POP_DURATION, CARD_MATCH_POP_SCALE, CARD_MISMATCH_COLOR, CARD_MISMATCH_SHAKE_DURATION, CARD_MISMATCH_SHAKE_OSCILLATIONS, CARD_MISMATCH_SHAKE_PX, MONSTER_PULSE_MAX_SCALE, MONSTER_PULSE_PERIOD, PAUSED_BLINK_PERIOD, PLAY_BUTTON_BOTTOM_PERCENT_DESKTOP, PLAY_BUTTON_BOTTOM_PERCENT_MOBILE, PLAY_BUTTON_PULSE_MAX_SCALE, PLAY_PULSE_PERIOD, SCORE_COUNT_RATE, TIMER_BEAT_MAX_SCALE, TIMER_BLINK_PERIOD, TIMER_LOW_TIME_THRESHOLD, TOAST_ENTER_DURATION, TOAST_OFFSCREEN_BOTTOM_PERCENT, TOAST_SHAKE_MAGNITUDE_PX, TOAST_SHAKE_OSCILLATIONS } from './layout'
import { SPINNER_BASE_UVS, SPINNER_DEGREES_PER_SECOND, rotateUvsAroundCenter } from './atlas'
import { TEXT_IVORY, textIvory } from './GameText'

// Visible from Play through the checkpoint's 3 boards (including the "Board complete!" toast
// between them) - hidden once the sequence moves into the prize chase, and on every other screen.
export function showingBoardProgress(): boolean {
  return screen === 'board' && toastPhase !== 'findMonster' && toastPhase !== 'monsterCollected' && toastPhase !== 'monsterNotCollected'
}

// The board window itself is up (not its countdown, win sequence or "Time's up"): the same
// condition MemoryMatchUi uses to render BoardScreen. The HUD shows the music / close buttons then,
// and the corner row and notification feed step aside.
// It also stays up for CARD_MATCH_FLASH_DURATION after the board is won, so the last pair's match
// effect plays before the window gives way to the "Board complete!" toast.
export function isBoardWindowVisible(): boolean {
  if (screen !== 'board' || gameOver || countdownStart !== null) return false
  return !won || (wonAt !== null && elapsedTime - wonAt < CARD_MATCH_FLASH_DURATION)
}

// A pip is filled as soon as its board is actually on screen, not when it's cleared - so board 1 is
// marked the moment the grid appears, and by the time board 3 is playable all three are filled.
// startBoard() sets currentBoardIndex up front, but the countdown still runs before the grid shows,
// so while it's counting the pip stays on the board the player just finished (and no pip at all is
// filled during board 1's countdown, since there's no previous board).
export function isBoardReached(boardIndex: number): boolean {
  return boardIndex <= (countdownStart !== null ? currentBoardIndex - 1 : currentBoardIndex)
}

// Same easeOutBack/easeInBack pair as the toasts, one per leg (growing/shrinking).
export function getPlayScalePulse(): number {
  const cyclePos = (elapsedTime % PLAY_PULSE_PERIOD) / PLAY_PULSE_PERIOD // 0..1 over the full period
  if (cyclePos <= 0.5) {
    return easeOutBack(cyclePos / 0.5) // 0..1 growing leg
  }
  return 1 - easeInBack((cyclePos - 0.5) / 0.5) // 0..1 shrinking leg, inverted to read as 1..0
}

export function getPlayButtonPulseScale(): number {
  return 1 + getPlayScalePulse() * (PLAY_BUTTON_PULSE_MAX_SCALE - 1)
}

export function showingPlayButtonSpinner(): boolean {
  return playButtonSpinnerUntil !== null && elapsedTime < playButtonSpinnerUntil
}

// easeOutBack: fast entrance that overshoots past 1 before settling - see easings.net. c1 controls
// how big the overshoot is (1.70158 is the "standard" amount; bumped up for a punchier bounce).
export function easeOutBack(t: number): number {
  const c1 = 3.2
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

// easeInBack: mirrors easeOutBack's overshoot but at the start instead of the end - dips backward
// (here: up, since exiting means animating toward a "smaller" bottom%) before rushing to 1, i.e. a
// small anticipation rise before the fast drop.
export function easeInBack(t: number): number {
  const c1 = 3.2
  const c3 = c1 + 1
  return c3 * t * t * t - c1 * t * t
}

export function getToastBottomPercent(): number {
  const restPercent = isMobile() ? PLAY_BUTTON_BOTTOM_PERCENT_MOBILE : PLAY_BUTTON_BOTTOM_PERCENT_DESKTOP
  if (toastExitStartedAt !== null) {
    const t = Math.min(1, (elapsedTime - toastExitStartedAt) / TOAST_EXIT_DURATION)
    return restPercent + (TOAST_OFFSCREEN_BOTTOM_PERCENT - restPercent) * easeInBack(t)
  }
  const t = Math.min(1, (elapsedTime - (toastPhaseStartedAt ?? elapsedTime)) / TOAST_ENTER_DURATION)
  return TOAST_OFFSCREEN_BOTTOM_PERCENT + (restPercent - TOAST_OFFSCREEN_BOTTOM_PERCENT) * easeOutBack(t)
}

export function getToastShakeOffsetPx(): number {
  if (toastShakeStartedAt === null) return 0
  const t = elapsedTime - toastShakeStartedAt
  if (t >= TOAST_SHAKE_DURATION) return 0
  const decay = 1 - t / TOAST_SHAKE_DURATION
  return Math.sin(t * TOAST_SHAKE_OSCILLATIONS * Math.PI * 2) * TOAST_SHAKE_MAGNITUDE_PX * decay
}

// Timer size multiplier: 1 normally; in the last TIMER_LOW_TIME_THRESHOLD seconds it jumps to
// TIMER_BEAT_MAX_SCALE each time the shown second changes, then eases back down within that second.
export function getTimerScale(): number {
  if (timeRemaining > TIMER_LOW_TIME_THRESHOLD || timeRemaining <= 0) return 1
  const intoSecond = 1 - (timeRemaining - Math.floor(timeRemaining)) // 0 right after a tick, -> 1
  return 1 + (TIMER_BEAT_MAX_SCALE - 1) * Math.pow(1 - intoSecond, 3)
}

// The score the plate shows: counts up to totalScore while a board is up (a win adds the board's
// points), and snaps to it otherwise (scene load, server sync, week rollover).
let shownScore = 0
let shownScoreAt = 0
export function getShownScore(): number {
  const dt = Math.max(0, elapsedTime - shownScoreAt)
  shownScoreAt = elapsedTime
  if (screen !== 'board' || totalScore < shownScore) {
    shownScore = totalScore
  } else if (shownScore < totalScore) {
    shownScore = Math.min(totalScore, shownScore + Math.max(1, Math.ceil((totalScore - shownScore) * Math.min(1, dt * SCORE_COUNT_RATE))))
  }
  return shownScore
}

export function getTimerColor(): Color4 {
  if (timeRemaining > TIMER_LOW_TIME_THRESHOLD) return TEXT_IVORY
  const phase = ((elapsedTime % TIMER_BLINK_PERIOD) / TIMER_BLINK_PERIOD) * 2 // 0..2
  const triangle = phase <= 1 ? phase : 2 - phase // 0..1..0 - ivory (0) to red (1) and back
  return Color4.lerp(TEXT_IVORY, Color4.Red(), triangle)
}

export function getPausedBlinkColor(): Color4 {
  const phase = ((elapsedTime % PAUSED_BLINK_PERIOD) / PAUSED_BLINK_PERIOD) * 2 // 0..2
  const triangle = phase <= 1 ? phase : 2 - phase // 0..1..0
  return textIvory(0.3 + triangle * 0.7) // alpha 0.3..1..0.3
}

export function getSpinnerUvs(): number[] {
  const angle = (elapsedTime * SPINNER_DEGREES_PER_SECOND) % 360
  return rotateUvsAroundCenter(SPINNER_BASE_UVS, angle)
}

export function getMonsterPulseScale(): number {
  const phase = ((elapsedTime % MONSTER_PULSE_PERIOD) / MONSTER_PULSE_PERIOD) * 2 // 0..2
  const triangle = phase <= 1 ? phase : 2 - phase // 0..1..0
  return 1 + triangle * (MONSTER_PULSE_MAX_SCALE - 1)
}

// A board card turning over: which side shows (it swaps halfway, edge-on) and its width as a share of
// the full one, following a real turn's cosine. Never 0, so the card always has a size to draw.
export function getCardFlip(cell: CellState): { faceUp: boolean; widthScale: number } {
  const startedAt = cell.revealed ? cell.flippedAt : cell.hiddenAt
  const t = startedAt === null ? 1 : Math.min(1, (elapsedTime - startedAt) / CARD_FLIP_DURATION)
  return { faceUp: t >= 0.5 ? cell.revealed : !cell.revealed, widthScale: Math.max(0.02, Math.abs(Math.cos(t * Math.PI))) }
}

export interface CardFeedback {
  // 'mismatch' is drawn on the card itself; 'match' as a copy in a layer over the grid (BoardScreen),
  // so the card can grow over its neighbours without touching the grid's layout or sibling order.
  kind: 'match' | 'mismatch'
  borderWidth: number
  borderColor: Color4
  // Sideways offset in px, applied as a relative position so the card's neighbours don't move.
  offsetX: number
  // Size multiplier (1 = normal).
  scale: number
}

// Match / mismatch feedback for one card (see CARD_* in layout.ts), from when the pair's second card
// has turned over. null when there's nothing to show.
export function getCardFeedback(cell: CellState): CardFeedback | null {
  if (cell.mismatchedAt !== null && cell.revealed) {
    const t = elapsedTime - cell.mismatchedAt - CARD_FLIP_DURATION
    if (t < 0) return null
    const offsetX =
      t < CARD_MISMATCH_SHAKE_DURATION
        ? Math.sin((t / CARD_MISMATCH_SHAKE_DURATION) * CARD_MISMATCH_SHAKE_OSCILLATIONS * Math.PI * 2) *
          CARD_MISMATCH_SHAKE_PX *
          (1 - t / CARD_MISMATCH_SHAKE_DURATION)
        : 0
    return { kind: 'mismatch', borderWidth: CARD_FEEDBACK_BORDER_PX, borderColor: CARD_MISMATCH_COLOR, offsetX, scale: 1 }
  }
  if (cell.matchedAt !== null) {
    const t = elapsedTime - cell.matchedAt - CARD_FLIP_DURATION
    const duration = CARD_MATCH_FLASH_DURATION - CARD_FLIP_DURATION
    if (t >= 0 && t < duration) {
      // Pop: up to CARD_MATCH_POP_SCALE and back with an overshoot, over CARD_MATCH_POP_DURATION.
      const popT = Math.min(1, t / CARD_MATCH_POP_DURATION)
      const scale = 1 + (CARD_MATCH_POP_SCALE - 1) * Math.sin(popT * Math.PI) * (1 - 0.3 * popT)
      // Frame: full width for CARD_MATCH_BORDER_HOLD, then shrinks to nothing by the end.
      const fadeT = Math.max(0, (t - CARD_MATCH_BORDER_HOLD) / (duration - CARD_MATCH_BORDER_HOLD))
      const width = Math.max(1, Math.round(CARD_MATCH_BORDER_PX * (1 - fadeT)))
      return { kind: 'match', borderWidth: width, borderColor: CARD_MATCH_COLOR, offsetX: 0, scale }
    }
  }
  return null
}
