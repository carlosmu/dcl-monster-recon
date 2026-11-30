import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { getPlayButtonPulseScale, getPlayGlowOpacity, showingPlayButtonSpinner } from '../anim'
import { PLAY_GLOW_SCALE, PLAY_SPINNER_SCALE, getPlayButtonBottomPercent, getPlayButtonHeightPx, getPlayButtonLeftPx, getPlayButtonWidthPx } from '../layout'
import { renderSpinner } from '../components'
import { BACK_IMAGE, PLAY_BUTTON_UVS, PLAY_GLOW_UVS } from '../atlas'
import { handlePlayPressed } from '../../game/gameFlow'

export function PlayButton() {
  const pulseScale = getPlayButtonPulseScale()
  const pulseWidth = getPlayButtonWidthPx() * pulseScale
  const pulseHeight = getPlayButtonHeightPx() * pulseScale
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        // Pinned to the bottom of the body, centered horizontally (left computed in raw
        // px from the button's own size - see getPlayButtonLeftPx()). Fixed at the
        // button's base position/size - just an anchor point for the pulsing group below.
        position: { bottom: getPlayButtonBottomPercent(), left: getPlayButtonLeftPx() },
        width: getPlayButtonWidthPx(),
        height: getPlayButtonHeightPx()
      }}
    >
      {/* Pulsing group (button + glow together): centered on the anchor's own center via
      top/left 50% + negative margin, so it grows/shrinks in place. */}
      <UiEntity
        uiTransform={{
          positionType: 'absolute',
          position: { top: '50%', left: '50%' },
          margin: { top: -pulseHeight / 2, left: -pulseWidth / 2 },
          width: pulseWidth,
          height: pulseHeight,
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        {/* Spinner: shown only for PLAY_BUTTON_SPINNER_DURATION seconds right after entering
        the play area. Rendered first (behind the glow/button) as a normal flex child of this
        centered group - oversized so it overflows symmetrically, same technique as the
        Monster Collected toast's spinner. */}
        {showingPlayButtonSpinner() && renderSpinner(pulseWidth * PLAY_SPINNER_SCALE, pulseHeight * PLAY_SPINNER_SCALE)}
        {/* Glow: dedicated sprite (PLAY_GLOW_UVS), 1.4x the button's size, pulsing opacity. */}
        <UiEntity
          uiTransform={{
            positionType: 'absolute',
            position: { top: 0, left: 0 },
            margin: {
              top: -(pulseHeight * (PLAY_GLOW_SCALE - 1)) / 2,
              left: -(pulseWidth * (PLAY_GLOW_SCALE - 1)) / 2
            },
            width: pulseWidth * PLAY_GLOW_SCALE,
            height: pulseHeight * PLAY_GLOW_SCALE
          }}
          uiBackground={{
            textureMode: 'stretch',
            texture: { src: BACK_IMAGE },
            uvs: PLAY_GLOW_UVS,
            color: Color4.create(1, 1, 1, getPlayGlowOpacity())
          }}
        />
        <UiEntity
          uiTransform={{
            positionType: 'absolute',
            position: { top: 0, left: 0 },
            width: '100%',
            height: '100%',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'flex-end'
          }}
          uiBackground={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: PLAY_BUTTON_UVS }}
          onMouseDown={() => handlePlayPressed()}
        />
      </UiEntity>
    </UiEntity>
  )
}
