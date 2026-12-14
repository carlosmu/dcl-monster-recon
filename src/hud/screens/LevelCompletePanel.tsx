import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  CARD_MATCH_FLASH_DURATION,
  LEVEL_COMPLETE_BADGE_FONT_SIZE_PX,
  LEVEL_COMPLETE_COUNT,
  LEVEL_COMPLETE_PADDING_PX,
  LEVEL_COMPLETE_ROW_FONT_SIZE_PX,
  LEVEL_COMPLETE_ROW_GAP_PX,
  LEVEL_COMPLETE_STEP,
  LEVEL_COMPLETE_TITLE_FONT_SIZE_PX,
  LEVEL_COMPLETE_TOTAL_FONT_SIZE_PX,
  LEVEL_COMPLETE_WIDTH_PX,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_BORDER_PX,
  MATCH_POPUP_RADIUS_PX
} from '../layout'
import {
  elapsedTime,
  errors,
  isNewBestTime,
  lastBoardTime,
  lastErrorPenalty,
  lastPairPoints,
  lastTimeBonus,
  score,
  toastExitStartedAt,
  toastPhaseStartedAt
} from '../../game/gameFlow'
import { GameText, TEXT_IVORY } from '../GameText'

const HIDDEN = Color4.create(1, 1, 1, 0)

// Seconds since the panel's line `index` started to show (negative = not yet).
function lineElapsed(index: number): number {
  if (toastPhaseStartedAt === null) return -1
  return elapsedTime - toastPhaseStartedAt - CARD_MATCH_FLASH_DURATION - (index + 1) * LEVEL_COMPLETE_STEP
}

function countUp(index: number, value: number): number {
  return Math.round(value * Math.min(1, Math.max(0, lineElapsed(index) / LEVEL_COMPLETE_COUNT)))
}

// One "label ... value" line. Unrevealed lines are drawn transparent, so the panel keeps its size.
function renderLine(index: number, label: string, value: string, fontSize: number) {
  const color = lineElapsed(index) >= 0 ? TEXT_IVORY : HIDDEN
  return (
    <UiEntity
      key={label}
      uiTransform={{
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexShrink: 0,
        margin: { top: LEVEL_COMPLETE_ROW_GAP_PX }
      }}
    >
      <GameText text={label} fontSize={fontSize} color={color} align="left" />
      <GameText text={value} fontSize={fontSize} color={color} align="right" />
    </UiEntity>
  )
}

// "Board complete!" panel in the middle of the screen, in the match popup's claim-bite style. After
// the board's last match flash it reveals the score breakdown line by line (pairs, time bonus,
// errors, then the total), each counting up, and a "New best" badge. Closes on its own with the
// boardComplete toast phase (BOARD_COMPLETE_STAY_DURATION, gameFlow).
export function LevelCompletePanel() {
  if (toastPhaseStartedAt === null || toastExitStartedAt !== null) return null
  if (elapsedTime - toastPhaseStartedAt < CARD_MATCH_FLASH_DURATION) return null
  const penalty = countUp(2, lastErrorPenalty)
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: 0, left: 0 },
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <UiEntity
        uiTransform={{
          width: LEVEL_COMPLETE_WIDTH_PX,
          flexDirection: 'column',
          alignItems: 'center',
          padding: LEVEL_COMPLETE_PADDING_PX,
          borderRadius: MATCH_POPUP_RADIUS_PX,
          borderWidth: MATCH_POPUP_BORDER_PX,
          borderColor: MATCH_POPUP_BORDER_COLOR
        }}
        uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
      >
        <GameText text="Board complete!" fontSize={LEVEL_COMPLETE_TITLE_FONT_SIZE_PX} />
        {renderLine(0, 'Pairs', `+${countUp(0, lastPairPoints)}`, LEVEL_COMPLETE_ROW_FONT_SIZE_PX)}
        {renderLine(1, 'Time bonus', `+${countUp(1, lastTimeBonus)}`, LEVEL_COMPLETE_ROW_FONT_SIZE_PX)}
        {renderLine(2, `Errors (${errors})`, penalty > 0 ? `-${penalty}` : '0', LEVEL_COMPLETE_ROW_FONT_SIZE_PX)}
        <UiEntity
          uiTransform={{ width: '100%', height: MATCH_POPUP_BORDER_PX, flexShrink: 0, margin: { top: LEVEL_COMPLETE_ROW_GAP_PX * 2 } }}
          uiBackground={{ color: MATCH_POPUP_BORDER_COLOR }}
        />
        {renderLine(3, 'Total', `${countUp(3, score)}`, LEVEL_COMPLETE_TOTAL_FONT_SIZE_PX)}
        {isNewBestTime && (
          <UiEntity
            uiTransform={{
              flexShrink: 0,
              margin: { top: LEVEL_COMPLETE_ROW_GAP_PX * 2 },
              padding: {
                left: Math.round(LEVEL_COMPLETE_BADGE_FONT_SIZE_PX * 0.45),
                right: Math.round(LEVEL_COMPLETE_BADGE_FONT_SIZE_PX * 0.45),
                top: Math.round(LEVEL_COMPLETE_BADGE_FONT_SIZE_PX * 0.2),
                bottom: Math.round(LEVEL_COMPLETE_BADGE_FONT_SIZE_PX * 0.2)
              },
              borderRadius: MATCH_POPUP_RADIUS_PX,
              borderWidth: MATCH_POPUP_BORDER_PX,
              borderColor: lineElapsed(4) >= 0 ? MATCH_POPUP_BORDER_COLOR : HIDDEN
            }}
          >
            <GameText
              text={`New best time: ${lastBoardTime.toFixed(1)}s`}
              fontSize={LEVEL_COMPLETE_BADGE_FONT_SIZE_PX}
              color={lineElapsed(4) >= 0 ? TEXT_IVORY : HIDDEN}
            />
          </UiEntity>
        )}
      </UiEntity>
    </UiEntity>
  )
}
