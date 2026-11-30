import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { getCapturedError } from '../../errorTrap'

export function ErrorOverlay() {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: 0, left: 0 },
        // No width: the box shrinks to fit the text so the black plate hugs it instead of
        // banding across the screen. maxWidth still wraps a stack trace that runs long.
        maxWidth: '90%',
        alignSelf: 'flex-start',
        padding: 16
      }}
      uiBackground={{ color: Color4.create(0, 0, 0, 0.85) }}
    >
      <Label value={getCapturedError() ?? ''} fontSize={18} color={Color4.Red()} textAlign="top-left" />
    </UiEntity>
  )
}
