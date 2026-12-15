import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { countdownStart, elapsedTime } from '../../game/gameFlow'
import {
  ACCENT_COLOR,
  BATTLE_RESULT_POP_DURATION,
  BATTLE_RESULT_POP_SCALE,
  COUNTDOWN_CIRCLE_SIZE_PX,
  COUNTDOWN_FONT_SIZE_PX,
  COUNTDOWN_RING_SCALE,
  COUNTDOWN_STEP_DURATION,
  MATCH_POPUP_BORDER_COLOR
} from '../layout'
import { GameText } from '../GameText'
import { PANEL_FILL, ROUND_BORDER } from './FightResultPanel'

const EDGE_PX = 6
const INNER_RING_INSET_PX = 8 // from the gold edge
const INNER_RING_PX = 2

// "3, 2, 1" before a board, in the result panels' look: a dark circle with a gold edge and the number in gold.
export function Countdown() {
  // Only rendered while countdownStart is set (see MemoryMatchUi); this just restores the narrowing.
  if (countdownStart === null) return null
  const elapsed = elapsedTime - countdownStart
  const value = 3 - Math.floor(elapsed / COUNTDOWN_STEP_DURATION)
  const stepElapsed = elapsed % COUNTDOWN_STEP_DURATION
  const stepProgress = stepElapsed / COUNTDOWN_STEP_DURATION
  const popProgress = Math.min(1, stepElapsed / BATTLE_RESULT_POP_DURATION)
  const fontSize = COUNTDOWN_FONT_SIZE_PX * (BATTLE_RESULT_POP_SCALE - (BATTLE_RESULT_POP_SCALE - 1) * popProgress)
  const ringSize = COUNTDOWN_CIRCLE_SIZE_PX * (1 + (COUNTDOWN_RING_SCALE - 1) * stepProgress)
  const ringOffset = (COUNTDOWN_CIRCLE_SIZE_PX - ringSize) / 2
  return (
    <UiEntity uiTransform={{ width: COUNTDOWN_CIRCLE_SIZE_PX, height: COUNTDOWN_CIRCLE_SIZE_PX, flexShrink: 0 }}>
      <UiEntity
        key="ring"
        uiTransform={{
          positionType: 'absolute',
          position: { top: ringOffset, left: ringOffset },
          width: ringSize,
          height: ringSize,
          borderRadius: ringSize / 2,
          borderWidth: EDGE_PX,
          borderColor: Color4.create(ACCENT_COLOR.r, ACCENT_COLOR.g, ACCENT_COLOR.b, 0.7 * (1 - stepProgress))
        }}
      />
      <UiEntity
        key="circle"
        uiTransform={{
          width: '100%',
          height: '100%',
          padding: INNER_RING_INSET_PX,
          borderRadius: COUNTDOWN_CIRCLE_SIZE_PX / 2,
          borderWidth: EDGE_PX,
          borderColor: MATCH_POPUP_BORDER_COLOR
        }}
        uiBackground={{ color: PANEL_FILL }}
      >
        <UiEntity
          uiTransform={{
            width: '100%',
            height: '100%',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: COUNTDOWN_CIRCLE_SIZE_PX / 2,
            borderWidth: INNER_RING_PX,
            borderColor: ROUND_BORDER
          }}
        >
          <GameText text={`${value}`} color={ACCENT_COLOR} fontSize={fontSize} />
        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}
