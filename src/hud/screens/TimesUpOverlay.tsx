import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE } from '../../bitmapFont'

export function TimesUpOverlay() {
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: '100%',
        positionType: 'absolute',
        position: { top: 0, left: 0 },
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <UiEntity
        uiTransform={{ padding: { top: 16, bottom: 16, left: 20, right: 20 }, borderRadius: 15 }}
        // Same placeholder background as the win-sequence toasts (see the toast's own uiBackground
        // below) - solid black at 85% opacity, until there's dedicated frame art.
        uiBackground={{ color: Color4.create(0, 0, 0, 0.85) }}
      >
        <BitmapText text="Time's up" font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={36} />
      </UiEntity>
    </UiEntity>
  )
}
