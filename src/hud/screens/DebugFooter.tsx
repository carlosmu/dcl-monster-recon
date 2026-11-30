import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { isMobile } from '@dcl/sdk/platform'
import { Color4 } from '@dcl/sdk/math'
import { UiCanvasInformation, engine } from '@dcl/sdk/ecs'
import { DEBUG_BORDER_RED, DEBUG_CANVAS_INFO, DEBUG_LAYOUT_BORDERS, isPreviewRealm } from '../../debugFlags'
import { SERVER_OFFLINE_THRESHOLD, elapsedTime, lastServerTick, lastServerTickAt } from '../../game/gameFlow'

export function DebugFooter() {
  return (
    // Floats over the bottom of the column instead of reserving a row of its own: it only carries
    // preview-only debug readouts, and the row used to cost the board 100px of height on desktop.
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { bottom: 0, left: 0 },
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
        borderColor: DEBUG_BORDER_RED
      }}
    >
      {isPreviewRealm() && (() => {
        const serverOnline = lastServerTickAt !== null && elapsedTime - lastServerTickAt < SERVER_OFFLINE_THRESHOLD
        return (
          <UiEntity
            uiTransform={{
              positionType: 'absolute',
              position: { bottom: 4, right: 4 },
              padding: { top: 2, bottom: 2, left: 4, right: 4 }
            }}
            uiBackground={{ color: Color4.create(0, 0, 0, 0.5) }}
          >
            <Label
              value={serverOnline ? `Server online (tick ${lastServerTick})` : 'Server offline'}
              fontSize={isMobile() ? 18 : 12}
              color={serverOnline ? Color4.create(0.2, 0.7, 0.3, 1) : Color4.create(0.9, 0.3, 0.3, 1)}
              // Explicit box: on the Unity explorer an unsized Label takes no layout space.
              uiTransform={{ width: 260, height: (isMobile() ? 18 : 12) * 1.3 }}
            />
          </UiEntity>
        )
      })()}
      {DEBUG_CANVAS_INFO && isPreviewRealm() &&
        (() => {
          const canvasInfo = UiCanvasInformation.getOrNull(engine.RootEntity)
          return (
            <UiEntity
              uiTransform={{
                positionType: 'absolute',
                position: { bottom: 4, left: 4 },
                padding: { top: 2, bottom: 2, left: 4, right: 4 }
              }}
              uiBackground={{ color: Color4.create(0, 0, 0, 0.5) }}
            >
              <Label
                value={
                  canvasInfo
                    ? `canvas ${canvasInfo.width.toFixed(0)}x${canvasInfo.height.toFixed(0)} dpr=${canvasInfo.devicePixelRatio.toFixed(2)} mobile=${isMobile()}`
                    : 'canvas: null'
                }
                fontSize={isMobile() ? 18 : 12}
                color={Color4.Yellow()}
                uiTransform={{ width: 380, height: (isMobile() ? 18 : 12) * 1.3 }}
              />
            </UiEntity>
          )
        })()}
    </UiEntity>
  )
}
