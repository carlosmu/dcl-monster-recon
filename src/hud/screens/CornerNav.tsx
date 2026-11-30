import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { ATLAS_02_IMAGE, BACK_IMAGE, BATTLE_ICON_UVS, CHALLENGES_ICON_UVS, CODEX_BUTTON_UVS, CORNER_BUTTON_FRAME_UVS, LEADERBOARD_BUTTON_UVS, LOCK_ICON_UVS } from '../atlas'
import {
  CORNER_BUTTON_GAP_PX,
  CORNER_BUTTON_ICON_SIZE_PX,
  CORNER_BUTTON_LOCK_SIZE_PX,
  CORNER_BUTTON_SIZE_PX,
  CORNER_BUTTON_TOP_PX,
  getScreenRightMarginPx
} from '../layout'
import { showInventory, showLeaderboard } from '../../game/gameFlow'

interface CornerButtonProps {
  // Counts from the right edge: 0 is the rightmost button.
  slot: number
  iconImage: string
  iconUvs: number[]
  // No handler = the screen isn't built yet: the button shows a lock and ignores taps.
  onPress?: () => void
}

function CornerButton(props: CornerButtonProps) {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: {
          top: CORNER_BUTTON_TOP_PX,
          right: getScreenRightMarginPx() + props.slot * (CORNER_BUTTON_SIZE_PX + CORNER_BUTTON_GAP_PX)
        },
        width: CORNER_BUTTON_SIZE_PX,
        height: CORNER_BUTTON_SIZE_PX,
        alignItems: 'center',
        justifyContent: 'center'
      }}
      uiBackground={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: CORNER_BUTTON_FRAME_UVS }}
      onMouseDown={props.onPress}
    >
      <UiEntity
        uiTransform={{ width: CORNER_BUTTON_ICON_SIZE_PX, height: CORNER_BUTTON_ICON_SIZE_PX, flexShrink: 0 }}
        uiBackground={{ textureMode: 'stretch', texture: { src: props.iconImage }, uvs: props.iconUvs }}
      />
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
  )
}

// Secondary navigation, in the screen's top-right corner (claim-bite's layout): Codex, Battle,
// Rankings, Challenges, left to right. The main action (catching monsters) is the Catch button in
// the middle of the screen, not a corner button. Battle and Challenges are locked until they exist.
export function CornerNav() {
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, right: 0 }, width: '100%', height: '100%' }}>
      <CornerButton slot={3} iconImage={BACK_IMAGE} iconUvs={CODEX_BUTTON_UVS} onPress={showInventory} />
      <CornerButton slot={2} iconImage={ATLAS_02_IMAGE} iconUvs={BATTLE_ICON_UVS} />
      <CornerButton slot={1} iconImage={BACK_IMAGE} iconUvs={LEADERBOARD_BUTTON_UVS} onPress={showLeaderboard} />
      <CornerButton slot={0} iconImage={BACK_IMAGE} iconUvs={CHALLENGES_ICON_UVS} />
    </UiEntity>
  )
}
