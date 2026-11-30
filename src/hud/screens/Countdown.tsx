import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { countdownStart, elapsedTime } from '../../game/gameFlow'
import { COUNTDOWN_BASE_FONT_SIZE, COUNTDOWN_CIRCLE_SIZE, COUNTDOWN_SCALE_MAX, COUNTDOWN_STEP_DURATION } from '../layout'
import { BACK_IMAGE, COUNTDOWN_BACKGROUND_UVS } from '../atlas'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE } from '../../bitmapFont'

export function Countdown() {
  // Only rendered while countdownStart is set (see MemoryMatchUi); this just restores the narrowing.
  if (countdownStart === null) return null
  const elapsed = elapsedTime - countdownStart
  const value = 3 - Math.floor(elapsed / COUNTDOWN_STEP_DURATION)
  const stepProgress = (elapsed % COUNTDOWN_STEP_DURATION) / COUNTDOWN_STEP_DURATION
  const fontSize = COUNTDOWN_BASE_FONT_SIZE * (1 + (COUNTDOWN_SCALE_MAX - 1) * stepProgress)
  return (
    <UiEntity
      uiTransform={{
        width: COUNTDOWN_CIRCLE_SIZE,
        height: COUNTDOWN_CIRCLE_SIZE,
        alignItems: 'center',
        justifyContent: 'center'
      }}
      uiBackground={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: COUNTDOWN_BACKGROUND_UVS }}
    >
      <BitmapText text={`${value}`} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={fontSize} />
    </UiEntity>
  )
}
