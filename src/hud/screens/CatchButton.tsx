import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { getPlayButtonPulseScale, getPlayGlowOpacity, showingPlayButtonSpinner } from '../anim'
import {
  CATCH_BUTTON_HEIGHT_PX,
  CATCH_BUTTON_SILHOUETTE_WIDTH_PX,
  CATCH_BUTTON_SUBTITLE_FONT_SIZE_PX,
  CATCH_BUTTON_TEXT_MAX_WIDTH_PX,
  CATCH_BUTTON_TITLE_FONT_SIZE_PX,
  CATCH_BUTTON_WIDTH_PX,
  PLAY_GLOW_SCALE,
  PLAY_SPINNER_SCALE,
  getCatchButtonLeftPx,
  getPlayButtonBottomPercent
} from '../layout'
import { renderSpinner } from '../components'
import { ATLAS_02_IMAGE, BACK_IMAGE, CATCH_BUTTON_UVS, PLAY_GLOW_UVS, getUvsForPrizeQuadrant } from '../atlas'
import { collectedMonsters, handlePlayPressed, highestUnlockedCheckpoint } from '../../game/gameFlow'
import { MONSTER_NAMES, getCollectionForSlot } from '../../game/collections'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE } from '../../bitmapFont'

// The next monster the player hasn't caught yet: the one at the highest unlocked level, since levels
// unlock in order. null once every monster has been caught at least once.
function getNextMonsterSlot(): number | null {
  const slot = highestUnlockedCheckpoint - 1
  return collectedMonsters[slot] ? null : slot
}

// The game's main call to action (replaces the old "Play" button, which didn't say what it did).
// It names what tapping it gets you - "Catch the Rogue Tomato / Level 1" next to that monster's
// silhouette - or, once every monster is caught, "Catch more monsters / Choose a level". Tapping it
// does what Play did: straight into level 1 for a new player, the level selector otherwise.
export function CatchButton() {
  const pulseScale = getPlayButtonPulseScale()
  const pulseWidth = CATCH_BUTTON_WIDTH_PX * pulseScale
  const pulseHeight = CATCH_BUTTON_HEIGHT_PX * pulseScale
  const nextSlot = getNextMonsterSlot()
  const title = nextSlot === null ? 'Catch more monsters' : `Catch the ${MONSTER_NAMES[nextSlot] ?? 'monster'}`
  const subtitle = nextSlot === null ? 'Choose a level' : `Level ${nextSlot + 1}`
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        // Pinned to the bottom of the body, centered horizontally. Fixed at the button's base
        // position/size - just an anchor point for the pulsing group below.
        position: { bottom: getPlayButtonBottomPercent(), left: getCatchButtonLeftPx() },
        width: CATCH_BUTTON_WIDTH_PX,
        height: CATCH_BUTTON_HEIGHT_PX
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
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: CATCH_BUTTON_UVS }}
          onMouseDown={() => handlePlayPressed()}
        >
          {nextSlot !== null && renderSilhouette(nextSlot)}
          <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'flex-start', margin: { left: nextSlot !== null ? 16 : 0 } }}>
            <BitmapText
              text={title}
              font={GERM_ONE_FONT}
              image={GERM_ONE_IMAGE}
              fontSize={CATCH_BUTTON_TITLE_FONT_SIZE_PX}
              maxWidth={CATCH_BUTTON_TEXT_MAX_WIDTH_PX}
            />
            <BitmapText
              text={subtitle}
              font={GERM_ONE_FONT}
              image={GERM_ONE_IMAGE}
              fontSize={CATCH_BUTTON_SUBTITLE_FONT_SIZE_PX}
              uiTransform={{ margin: { top: 4 } }}
            />
          </UiEntity>
        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}

// The not-yet-caught monster as a dark silhouette (the collection's "locked" sheet, same art the
// Codex uses for missing monsters), so the player sees what they're about to catch.
function renderSilhouette(slot: number) {
  const collection = getCollectionForSlot(slot)
  const heightPx = CATCH_BUTTON_SILHOUETTE_WIDTH_PX * (collection.prizeGridCols / collection.prizeGridRows)
  return (
    <UiEntity
      uiTransform={{ width: CATCH_BUTTON_SILHOUETTE_WIDTH_PX, height: heightPx, flexShrink: 0 }}
      uiBackground={{
        textureMode: 'stretch',
        texture: { src: collection.prizeImageLocked },
        uvs: getUvsForPrizeQuadrant(slot - collection.start, collection.prizeGridCols, collection.prizeGridRows)
      }}
    />
  )
}
