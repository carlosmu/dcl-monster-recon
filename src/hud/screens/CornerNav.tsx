import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { ATLAS_02_IMAGE, BACK_IMAGE, BATTLE_ICON_UVS, CHALLENGES_ICON_UVS, CODEX_BUTTON_UVS, LEADERBOARD_BUTTON_UVS, LOCK_ICON_UVS } from '../atlas'
import {
  CORNER_BUTTON_GAP_PX,
  CORNER_BUTTON_HEIGHT_PX,
  CORNER_BUTTON_ICON_SIZE_PX,
  CORNER_BUTTON_LABEL_FONT_SIZE_PX,
  CORNER_BUTTON_LABEL_GAP_PX,
  CORNER_BUTTON_LOCK_SIZE_PX,
  CORNER_BUTTON_SLOT_WIDTH_PX,
  CORNER_BUTTON_TOP_PX,
  getScreenRightMarginPx
} from '../layout'
import { showInventory, showLeaderboard } from '../../game/gameFlow'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE } from '../../bitmapFont'

interface CornerButtonProps {
  // Counts from the right edge: 0 is the rightmost button.
  slot: number
  label: string
  iconImage: string
  iconUvs: number[]
  // No handler = the screen isn't built yet: the icon shows a lock and ignores taps.
  onPress?: () => void
}

// An icon with its label under it, no frame (V2 mockup). The whole slot is the tap target.
function CornerButton(props: CornerButtonProps) {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: {
          top: CORNER_BUTTON_TOP_PX,
          right: getScreenRightMarginPx() + props.slot * (CORNER_BUTTON_SLOT_WIDTH_PX + CORNER_BUTTON_GAP_PX)
        },
        width: CORNER_BUTTON_SLOT_WIDTH_PX,
        height: CORNER_BUTTON_HEIGHT_PX,
        flexDirection: 'column',
        alignItems: 'center'
      }}
      onMouseDown={props.onPress}
    >
      <UiEntity
        uiTransform={{ width: CORNER_BUTTON_ICON_SIZE_PX, height: CORNER_BUTTON_ICON_SIZE_PX, flexShrink: 0 }}
        uiBackground={{ textureMode: 'stretch', texture: { src: props.iconImage }, uvs: props.iconUvs }}
      >
        {props.onPress === undefined && (
          <UiEntity
            uiTransform={{
              positionType: 'absolute',
              position: { bottom: 0, right: 0 },
              width: CORNER_BUTTON_LOCK_SIZE_PX,
              height: CORNER_BUTTON_LOCK_SIZE_PX
            }}
            uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: LOCK_ICON_UVS }}
          />
        )}
      </UiEntity>
      <BitmapText
        text={props.label}
        font={GERM_ONE_FONT}
        image={GERM_ONE_IMAGE}
        fontSize={CORNER_BUTTON_LABEL_FONT_SIZE_PX}
        uiTransform={{ margin: { top: CORNER_BUTTON_LABEL_GAP_PX } }}
      />
    </UiEntity>
  )
}

// Secondary navigation, in the screen's top-right corner: Codex, Battle, Rankings, Challenges, left to
// right. The main action is the Collect button in the middle of the screen, not a corner button.
// Battle and Challenges are locked until those screens exist (provisional lightning / calendar icons).
export function CornerNav() {
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, right: 0 }, width: '100%', height: '100%' }}>
      <CornerButton slot={3} label="Codex" iconImage={BACK_IMAGE} iconUvs={CODEX_BUTTON_UVS} onPress={showInventory} />
      <CornerButton slot={2} label="Battle" iconImage={ATLAS_02_IMAGE} iconUvs={BATTLE_ICON_UVS} />
      <CornerButton slot={1} label="Rankings" iconImage={BACK_IMAGE} iconUvs={LEADERBOARD_BUTTON_UVS} onPress={showLeaderboard} />
      <CornerButton slot={0} label="Challenges" iconImage={BACK_IMAGE} iconUvs={CHALLENGES_ICON_UVS} />
    </UiEntity>
  )
}
