import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { getPlayButtonPulseScale, showingPlayButtonSpinner } from '../anim'
import {
  COLLECT_BUTTON_FONT_SIZE_PX,
  COLLECT_BUTTON_HEIGHT_PX,
  COLLECT_BUTTON_ICON_SIZE_PX,
  COLLECT_BUTTON_RADIUS_PX,
  COLLECT_BUTTON_SHADOW_COLOR,
  COLLECT_BUTTON_WIDTH_PX,
  CTA_BORDER_COLOR,
  CTA_BORDER_PX,
  CTA_COLOR,
  FIGHT_BUTTON_BORDER_COLOR,
  FIGHT_BUTTON_COLOR,
  FIGHT_SPINNER_COLOR,
  PLAY_SPINNER_SCALE,
  getCollectButtonLeftPx,
  getPlayButtonBottomPercent
} from '../layout'
import { ATLAS_02_IMAGE, ATLAS_03_IMAGE, SWORDS_ICON_UVS } from '../atlas'
import { COLLECTION_STYLES } from '../codex/codexStyle'
import { renderSpinner } from '../components'
import { getFeaturedCollection } from '../../game/collections'
import { handlePlayPressed } from '../../game/gameFlow'
import { GameText, TEXT_BROWN, TEXT_IVORY } from '../GameText'
import { renderIcon } from './CheckpointSelectScreen'
import { t } from '../../i18n'

const SHADOW_OFFSET_PX = 4

// The game's main call to action (was "Play"): one verb, COLLECT, beside the season's emblem. What it collects - the collection,
// the level and how many monsters are still missing - is in the HUD bar above (Header.tsx). Tapping
// it does what Play did: straight into level 1 for a new player, the level selector otherwise.
// At a fight table the same button reads FIGHT, in red-orange with the fights' swords, and opens the rival selector (label/onPress).
export function CollectButton(props: { label?: string; onPress?: () => void }) {
  const pulseScale = getPlayButtonPulseScale()
  const pulseWidth = COLLECT_BUTTON_WIDTH_PX * pulseScale
  const pulseHeight = COLLECT_BUTTON_HEIGHT_PX * pulseScale
  const isFight = props.label !== undefined
  const iconUvs = isFight ? SWORDS_ICON_UVS : COLLECTION_STYLES[getFeaturedCollection().id]?.emblemUvs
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
      {/* Pulsing group (spinner + shadow + button): centered on the anchor's own center via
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
        {/* Spinner: shown only for a few seconds right after entering the play area or changing
        between COLLECT and FIGHT, behind everything else, oversized so it overflows symmetrically. */}
        {showingPlayButtonSpinner() && renderSpinner(pulseWidth * PLAY_SPINNER_SCALE, pulseHeight * PLAY_SPINNER_SCALE, isFight ? FIGHT_SPINNER_COLOR : undefined)}
        {/* The shadow: three see-through layers, each a bit bigger, so it fades out at the edges. */}
        {[2, 5, 8].map((spread) => (
          <UiEntity
            key={`shadow-${spread}`}
            uiTransform={{
              positionType: 'absolute',
              position: { top: SHADOW_OFFSET_PX - spread, left: -spread },
              width: pulseWidth + 2 * spread,
              height: pulseHeight + 2 * spread,
              borderRadius: COLLECT_BUTTON_RADIUS_PX + spread
            }}
            uiBackground={{ color: COLLECT_BUTTON_SHADOW_COLOR }}
          />
        ))}
        <UiEntity
          uiTransform={{
            positionType: 'absolute',
            position: { top: 0, left: 0 },
            width: '100%',
            height: '100%',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: COLLECT_BUTTON_RADIUS_PX,
            borderWidth: CTA_BORDER_PX,
            borderColor: isFight ? FIGHT_BUTTON_BORDER_COLOR : CTA_BORDER_COLOR
          }}
          uiBackground={{ color: isFight ? FIGHT_BUTTON_COLOR : CTA_COLOR }}
          onMouseDown={props.onPress ?? (() => handlePlayPressed())}
        >
          {iconUvs && renderIcon(isFight ? ATLAS_03_IMAGE : ATLAS_02_IMAGE, iconUvs, COLLECT_BUTTON_ICON_SIZE_PX)}
          <GameText
            text={props.label ?? t('main.collect')}
            color={isFight ? TEXT_IVORY : TEXT_BROWN}
            fontSize={COLLECT_BUTTON_FONT_SIZE_PX}
            uiTransform={{ margin: { left: iconUvs ? 12 : 0 } }}
          />
        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}
