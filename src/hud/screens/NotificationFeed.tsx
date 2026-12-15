import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  ACCENT_COLOR,
  MATCH_POPUP_BORDER_COLOR,
  NOTIFICATION_ACTION_FONT_SIZE_PX,
  NOTIFICATION_AVATAR_SIZE_PX,
  NOTIFICATION_FEED_TOP_PX,
  NOTIFICATION_GAP_PX,
  NOTIFICATION_HEIGHT_PX,
  NOTIFICATION_ICON_SIZE_PX,
  NOTIFICATION_NAME_FONT_SIZE_PX,
  NOTIFICATION_PADDING_PX,
  NOTIFICATION_SIDEBAR_WIDTH_PX,
  NOTIFICATION_SLIDE_DISTANCE_PX,
  NOTIFICATION_SLIDE_DURATION,
  NOTIFICATION_STACK_GAP_PX,
  NOTIFICATION_TEXT_WIDTH_PX,
  getScreenRightMarginPx
} from '../layout'
import { NotificationEvent, elapsedTime, notificationStack } from '../../game/gameFlow'
import { getCollectionForSlot } from '../../game/collections'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import { ATLAS_02_IMAGE, BACK_IMAGE, FALLBACK_PROFILE_PIC_IMAGE, SCORE_ICON_UVS, TROPHY_ICON_UVS } from '../atlas'
import { COLLECTION_STYLES } from '../codex/codexStyle'
import { GameText, fitGameText, measureLineWidth } from '../GameText'
import { getNotificationActionText } from '../components'
import { getUpgradeHintHeightPx } from './CornerNav'

// The other players' activity, in the HUD bar's brown: who (gold), what they did (ivory, the part that
// matters highlighted) and the event's icon.
const BACKGROUND = Color4.fromHexString('#2A1A0FD9') // HUD_PANEL_BACKGROUND at 85%
const AVATAR_FILL = Color4.fromHexString('#5B3A1E')
const HIGHLIGHT_COLOR = Color4.fromHexString('#FFD04A')

export function NotificationFeed() {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        // Right edge, under the corner row (CornerNav) and its hint, aligned with its right margin.
        position: { top: NOTIFICATION_FEED_TOP_PX + getUpgradeHintHeightPx(), right: getScreenRightMarginPx() },
        width: NOTIFICATION_SIDEBAR_WIDTH_PX,
        minHeight: 100,
        flexDirection: 'column',
        alignItems: 'center'
      }}
    >
      {notificationStack.map((item, index) => {
        // Own entrance slide-in, independent of the others - an item that's been sitting in the
        // stack for a while (slideProgress already at 1) doesn't re-animate when a new one is
        // pushed below it, it just gets an extra top gap from NOTIFICATION_STACK_GAP_PX.
        const slideProgress = Math.min(1, (elapsedTime - item.enteredAt) / NOTIFICATION_SLIDE_DURATION)
        const marginTopPx = (1 - slideProgress) * NOTIFICATION_SLIDE_DISTANCE_PX + (index > 0 ? NOTIFICATION_STACK_GAP_PX : 0)
        return (
          <UiEntity
            key={item.id}
            uiTransform={{
              width: '100%',
              height: NOTIFICATION_HEIGHT_PX,
              flexShrink: 0,
              flexDirection: 'row',
              alignItems: 'center',
              margin: { top: marginTopPx },
              padding: { left: NOTIFICATION_PADDING_PX, right: NOTIFICATION_PADDING_PX },
              borderRadius: 16
            }}
            uiBackground={{ color: BACKGROUND }}
          >
            {renderAvatar(item.event.address)}
            {renderTexts(item.event)}
            {renderIcon(item.event)}
          </UiEntity>
        )
      })}
    </UiEntity>
  )
}

// A round picture: the Unity explorer doesn't clip a texture to its own borderRadius, so the round box
// around it does (overflow hidden).
function renderAvatar(address: string) {
  return (
    <UiEntity
      uiTransform={{
        width: NOTIFICATION_AVATAR_SIZE_PX,
        height: NOTIFICATION_AVATAR_SIZE_PX,
        flexShrink: 0,
        borderRadius: NOTIFICATION_AVATAR_SIZE_PX / 2,
        borderWidth: 2,
        borderColor: MATCH_POPUP_BORDER_COLOR,
        overflow: 'hidden'
      }}
      uiBackground={{ color: AVATAR_FILL }}
    >
      <UiEntity
        uiTransform={{ width: '100%', height: '100%' }}
        uiBackground={{
          textureMode: 'stretch',
          texture: { src: getLeaderboardFaceUrl(address) ?? FALLBACK_PROFILE_PIC_IMAGE },
          uvs: [0, 0, 0, 1, 1, 1, 1, 0],
          color: Color4.White()
        }}
      />
    </UiEntity>
  )
}

function renderTexts(event: NotificationEvent) {
  const [plain, highlighted] = getNotificationActionText(event)
  const plainWidthPx = measureLineWidth(plain, NOTIFICATION_ACTION_FONT_SIZE_PX)
  const highlightWidthPx = NOTIFICATION_TEXT_WIDTH_PX - plainWidthPx
  return (
    <UiEntity uiTransform={{ width: NOTIFICATION_TEXT_WIDTH_PX, flexShrink: 0, flexDirection: 'column', margin: { left: NOTIFICATION_GAP_PX, right: NOTIFICATION_GAP_PX } }}>
      <GameText
        text={fitGameText(event.playerName, NOTIFICATION_NAME_FONT_SIZE_PX, NOTIFICATION_TEXT_WIDTH_PX)}
        color={ACCENT_COLOR}
        fontSize={NOTIFICATION_NAME_FONT_SIZE_PX}
        uiTransform={{ width: NOTIFICATION_TEXT_WIDTH_PX }}
        align="left"
      />
      <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0, margin: { top: 2 } }}>
        <GameText text={plain} fontSize={NOTIFICATION_ACTION_FONT_SIZE_PX} uiTransform={{ width: plainWidthPx }} align="left" />
        <GameText
          text={fitGameText(highlighted, NOTIFICATION_ACTION_FONT_SIZE_PX, highlightWidthPx)}
          color={HIGHLIGHT_COLOR}
          fontSize={NOTIFICATION_ACTION_FONT_SIZE_PX}
          uiTransform={{ width: highlightWidthPx }}
          align="left"
        />
      </UiEntity>
    </UiEntity>
  )
}

// Points: the star. A catch: its monster's collection emblem. A best time: the trophy.
function renderIcon(event: NotificationEvent) {
  const caught = event.kind === 'captured'
  const uvs = caught ? COLLECTION_STYLES[getCollectionForSlot(event.checkpoint - 1).id]?.emblemUvs : event.kind === 'points' ? SCORE_ICON_UVS : TROPHY_ICON_UVS
  if (uvs === undefined) return null
  return (
    <UiEntity
      uiTransform={{ width: NOTIFICATION_ICON_SIZE_PX, height: NOTIFICATION_ICON_SIZE_PX, flexShrink: 0 }}
      uiBackground={{ textureMode: 'stretch', texture: { src: caught ? ATLAS_02_IMAGE : BACK_IMAGE }, uvs }}
    />
  )
}
