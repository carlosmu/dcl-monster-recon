import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { NOTIFICATION_ACTION_FONT_SIZE_PX, NOTIFICATION_AVATAR_MARGIN_RIGHT_PX, NOTIFICATION_AVATAR_SIZE_PX, NOTIFICATION_FEED_TOP_PX, NOTIFICATION_NAME_FONT_SIZE_PX, NOTIFICATION_SIDEBAR_WIDTH_PX, NOTIFICATION_SLIDE_DISTANCE_PX, NOTIFICATION_SLIDE_DURATION, NOTIFICATION_STACK_GAP_PX, NOTIFICATION_TEXT_MAX_WIDTH_PX, getScreenRightMarginPx } from '../layout'
import { elapsedTime, notificationStack } from '../../game/gameFlow'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import { FALLBACK_PROFILE_PIC_IMAGE } from '../atlas'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE } from '../../bitmapFont'
import { getNotificationActionText } from '../components'

export function NotificationFeed() {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        // Right edge, under the corner row (CornerNav), aligned with its right margin.
        position: { top: NOTIFICATION_FEED_TOP_PX, right: getScreenRightMarginPx() },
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
        const event = item.event
        return (
          <UiEntity
            key={item.id}
            uiTransform={{
              width: '100%',
              flexDirection: 'row',
              alignItems: 'center',
              margin: { top: marginTopPx },
              padding: { top: 10, bottom: 10, left: 12, right: 20 },
              borderRadius: 16
            }}
            // Same placeholder background as the win-sequence toasts (see the toast's own
            // uiBackground below) - solid black at 85% opacity, until there's dedicated frame art.
            uiBackground={{ color: Color4.create(0, 0, 0, 0.85) }}
          >
            <UiEntity
              uiTransform={{
                width: NOTIFICATION_AVATAR_SIZE_PX,
                height: NOTIFICATION_AVATAR_SIZE_PX,
                flexShrink: 0,
                borderRadius: 999,
                margin: { right: NOTIFICATION_AVATAR_MARGIN_RIGHT_PX }
              }}
              uiBackground={{
                textureMode: 'stretch',
                texture: { src: getLeaderboardFaceUrl(event.address) ?? FALLBACK_PROFILE_PIC_IMAGE },
                uvs: [0, 0, 0, 1, 1, 1, 1, 0],
                color: Color4.White()
              }}
            />
            <UiEntity uiTransform={{ flexDirection: 'column', flexGrow: 1 }}>
              <BitmapText
                text={event.playerName}
                font={GERM_ONE_FONT}
                image={GERM_ONE_IMAGE}
                fontSize={NOTIFICATION_NAME_FONT_SIZE_PX}
                maxWidth={NOTIFICATION_TEXT_MAX_WIDTH_PX}
              />
              <BitmapText
                text={getNotificationActionText(event)}
                font={GERM_ONE_FONT}
                image={GERM_ONE_IMAGE}
                fontSize={NOTIFICATION_ACTION_FONT_SIZE_PX}
                uiTransform={{ margin: { top: 2 } }}
                maxWidth={NOTIFICATION_TEXT_MAX_WIDTH_PX}
              />
            </UiEntity>
          </UiEntity>
        )
      })}
    </UiEntity>
  )
}
