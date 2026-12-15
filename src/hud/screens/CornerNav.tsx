import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import {
  ATLAS_02_IMAGE,
  BACK_IMAGE,
  BATTLE_ICON_UVS,
  CHALLENGES_ICON_UVS,
  CODEX_BUTTON_UVS,
  LEADERBOARD_BUTTON_UVS,
  LOCK_ICON_UVS
} from '../atlas'
import {
  CORNER_BUTTON_GAP_PX,
  CORNER_BUTTON_HEIGHT_PX,
  CORNER_BUTTON_ICON_SIZE_PX,
  CORNER_BUTTON_LABEL_FONT_SIZE_PX,
  CORNER_BUTTON_LABEL_GAP_PX,
  CORNER_BUTTON_LOCK_SIZE_PX,
  CORNER_BUTTON_SLOT_WIDTH_PX,
  CORNER_BUTTON_TOP_PX,
  CORNER_PANEL_PADDING_PX,
  HUD_PANEL_BACKGROUND,
  HUD_PANEL_BORDER_COLOR,
  HUD_PANEL_BORDER_PX,
  HUD_PANEL_RADIUS_PX,
  HUD_PLATE_HEIGHT_PX,
  CORNER_BUTTON_BADGE_COLOR,
  CORNER_BUTTON_BADGE_SIZE_PX,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_BORDER_PX,
  MATCH_POPUP_RADIUS_PX,
  getScreenRightMarginPx
} from '../layout'
import { elapsedTime, showBattle, showChallenges, showInventory, showLeaderboard } from '../../game/gameFlow'
import { hasOneOfEachType } from '../../game/teams'
import { getUnseenDefenseCount } from '../../game/battle'
import { GameText } from '../GameText'

interface CornerButtonProps {
  // Counts from the right edge: 0 is the rightmost button.
  slot: number
  label: string
  iconImage: string
  iconUvs: number[]
  // No handler = the screen isn't built yet: the icon shows a lock and ignores taps.
  onPress?: () => void
  // Locked until the player can use it: the icon shows a lock and a tap shows lockedHint under the
  // button for a moment instead of calling onPress.
  locked?: boolean
  lockedHint?: string
  // A count to call attention to (e.g. defences not seen yet): a red bubble on the icon when > 0.
  badge?: number
}

// The locked button's hint: which button (its slot) and when it was tapped.
const LOCKED_HINT_DURATION = 2.5 // seconds
let lockedHintSlot: number | null = null
let lockedHintAt = 0

// An icon with its label above it, no frame (V2 mockup). The whole slot is the tap target.
function CornerButton(props: CornerButtonProps) {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: {
          top: CORNER_BUTTON_TOP_PX + (HUD_PLATE_HEIGHT_PX - CORNER_BUTTON_HEIGHT_PX) / 2,
          right: getScreenRightMarginPx() + props.slot * (CORNER_BUTTON_SLOT_WIDTH_PX + CORNER_BUTTON_GAP_PX)
        },
        width: CORNER_BUTTON_SLOT_WIDTH_PX,
        height: CORNER_BUTTON_HEIGHT_PX,
        flexDirection: 'column',
        alignItems: 'center'
      }}
      onMouseDown={
        props.locked === true
          ? () => {
              lockedHintSlot = props.slot
              lockedHintAt = elapsedTime
            }
          : props.onPress
      }
    >
      <GameText
        text={props.label}
        fontSize={CORNER_BUTTON_LABEL_FONT_SIZE_PX}
        uiTransform={{ margin: { bottom: CORNER_BUTTON_LABEL_GAP_PX } }}
      />
      <UiEntity
        uiTransform={{ width: CORNER_BUTTON_ICON_SIZE_PX, height: CORNER_BUTTON_ICON_SIZE_PX, flexShrink: 0 }}
        uiBackground={{ textureMode: 'stretch', texture: { src: props.iconImage }, uvs: props.iconUvs }}
      >
        {props.badge !== undefined && props.badge > 0 && props.locked !== true && (
          <UiEntity
            uiTransform={{
              positionType: 'absolute',
              position: { top: -6, right: -6 },
              width: CORNER_BUTTON_BADGE_SIZE_PX,
              height: CORNER_BUTTON_BADGE_SIZE_PX,
              borderRadius: CORNER_BUTTON_BADGE_SIZE_PX / 2,
              alignItems: 'center',
              justifyContent: 'center'
            }}
            uiBackground={{ color: CORNER_BUTTON_BADGE_COLOR }}
          >
            <GameText text={`${props.badge}`} fontSize={CORNER_BUTTON_BADGE_SIZE_PX * 0.6} />
          </UiEntity>
        )}
        {(props.onPress === undefined || props.locked === true) && (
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
      {props.locked === true && props.lockedHint !== undefined && lockedHintSlot === props.slot && elapsedTime - lockedHintAt < LOCKED_HINT_DURATION && (
        <UiEntity
          uiTransform={{
            positionType: 'absolute',
            position: { top: CORNER_BUTTON_HEIGHT_PX + 4, right: 0 },
            padding: { left: 12, right: 12, top: 4, bottom: 4 },
            borderRadius: MATCH_POPUP_RADIUS_PX,
            borderWidth: MATCH_POPUP_BORDER_PX,
            borderColor: MATCH_POPUP_BORDER_COLOR
          }}
          uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
        >
          <GameText text={props.lockedHint} fontSize={CORNER_BUTTON_LABEL_FONT_SIZE_PX} />
        </UiEntity>
      )}
    </UiEntity>
  )
}

// Secondary navigation, in the screen's top-right corner: Codex, Defense, Rankings, Challenges, left
// to right. The main action is the Collect button in the middle of the screen, not a corner button.
// Defense (the battle screen's defence team, rank and history; fights start at the fight tables)
// unlocks with one caught monster of each type (provisional lightning / calendar icons for Defense
// and Challenges). One panel, as tall as the HUD bar, sits behind the four.
const CORNER_BUTTON_COUNT = 4

export function CornerNav() {
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, right: 0 }, width: '100%', height: '100%' }}>
      {/* First, so the buttons draw over it. */}
      <UiEntity
        uiTransform={{
          positionType: 'absolute',
          position: { top: CORNER_BUTTON_TOP_PX, right: getScreenRightMarginPx() - CORNER_PANEL_PADDING_PX },
          width: CORNER_BUTTON_COUNT * CORNER_BUTTON_SLOT_WIDTH_PX + (CORNER_BUTTON_COUNT - 1) * CORNER_BUTTON_GAP_PX + 2 * CORNER_PANEL_PADDING_PX,
          height: HUD_PLATE_HEIGHT_PX,
          borderWidth: HUD_PANEL_BORDER_PX,
          borderColor: HUD_PANEL_BORDER_COLOR,
          borderRadius: HUD_PANEL_RADIUS_PX
        }}
        uiBackground={{ color: HUD_PANEL_BACKGROUND }}
      />
      <CornerButton slot={3} label="Codex" iconImage={BACK_IMAGE} iconUvs={CODEX_BUTTON_UVS} onPress={showInventory} />
      <CornerButton
        slot={2}
        label="Defense"
        iconImage={ATLAS_02_IMAGE}
        iconUvs={BATTLE_ICON_UVS}
        onPress={showBattle}
        locked={!hasOneOfEachType()}
        badge={getUnseenDefenseCount()}
        lockedHint="Catch one monster of each type"
      />
      <CornerButton slot={1} label="Rankings" iconImage={BACK_IMAGE} iconUvs={LEADERBOARD_BUTTON_UVS} onPress={showLeaderboard} />
      <CornerButton slot={0} label="Challenges" iconImage={BACK_IMAGE} iconUvs={CHALLENGES_ICON_UVS} onPress={showChallenges} />
    </UiEntity>
  )
}
