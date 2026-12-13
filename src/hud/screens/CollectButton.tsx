import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { getPlayButtonPulseScale, getPlayGlowOpacity, showingPlayButtonSpinner } from '../anim'
import {
  COLLECT_BUTTON_FONT_SIZE_PX,
  COLLECT_BUTTON_HEIGHT_PX,
  COLLECT_BUTTON_WIDTH_PX,
  PLAY_GLOW_SCALE,
  PLAY_SPINNER_SCALE,
  getCollectButtonLeftPx,
  getPlayButtonBottomPercent
} from '../layout'
import { renderSpinner } from '../components'
import { ATLAS_02_IMAGE, BACK_IMAGE, COLLECT_BUTTON_UVS, PLAY_GLOW_UVS } from '../atlas'
import { handlePlayPressed } from '../../game/gameFlow'
import { GameText } from '../GameText'

// The game's main call to action (was "Play"): one verb, COLLECT. What it collects - the collection,
// the level and how many monsters are still missing - is in the HUD bar above (Header.tsx). Tapping
// it does what Play did: straight into level 1 for a new player, the level selector otherwise.
// PLACEHOLDER ART: the green claim plank (atlas_02 F7-H7) until the final button sprite lands.
// At a fight table the same button reads FIGHT and opens the rival selector (label/onPress).
export function CollectButton(props: { label?: string; onPress?: () => void }) {
  const pulseScale = getPlayButtonPulseScale()
  const pulseWidth = COLLECT_BUTTON_WIDTH_PX * pulseScale
  const pulseHeight = COLLECT_BUTTON_HEIGHT_PX * pulseScale
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        // Pinned to the bottom of the body, centered horizontally. Fixed at the button's base
        // position/size - just an anchor point for the pulsing group below.
        position: { bottom: getPlayButtonBottomPercent(), left: getCollectButtonLeftPx() },
        width: COLLECT_BUTTON_WIDTH_PX,
        height: COLLECT_BUTTON_HEIGHT_PX
      }}
    >
      {/* Pulsing group (spinner + glow + button): centered on the anchor's own center via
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
        {/* Spinner: shown only for a few seconds right after entering the play area, behind
        everything else, oversized so it overflows symmetrically. */}
        {showingPlayButtonSpinner() && renderSpinner(pulseWidth * PLAY_SPINNER_SCALE, pulseHeight * PLAY_SPINNER_SCALE)}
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
            alignItems: 'center',
            justifyContent: 'center'
          }}
          uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: COLLECT_BUTTON_UVS }}
          onMouseDown={props.onPress ?? (() => handlePlayPressed())}
        >
          <GameText text={props.label ?? 'COLLECT'} fontSize={COLLECT_BUTTON_FONT_SIZE_PX} />
        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}
