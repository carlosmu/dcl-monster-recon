import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { TUTORIAL_BAR_HEIGHT_PX } from '../layout'

export function TutorialLetterbox() {
  return (
    <UiEntity uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: 0 } }}>
      <UiEntity
        uiTransform={{ width: '100%', height: TUTORIAL_BAR_HEIGHT_PX, positionType: 'absolute', position: { top: 0, left: 0 } }}
        uiBackground={{ color: Color4.Black() }}
      />
      <UiEntity
        uiTransform={{ width: '100%', height: TUTORIAL_BAR_HEIGHT_PX, positionType: 'absolute', position: { bottom: 0, left: 0 } }}
        uiBackground={{ color: Color4.Black() }}
      />
    </UiEntity>
  )
}
