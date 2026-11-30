import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { CHECKPOINT_SELECT_COLS, CHECKPOINT_SELECT_ROWS, CLOSE_BUTTON_SIZE_PX, SCREEN_TEXT_COLOR, SCREEN_TITLE_FONT_SIZE_PX, getCheckpointSelectLockIconSizePx, getCheckpointSelectRowHeightPx, getFramePaddingPx } from '../layout'
import { DEBUG_BORDER_BLUE, DEBUG_BORDER_GREEN, DEBUG_BORDER_RED, DEBUG_BORDER_WHITE, DEBUG_LAYOUT_BORDERS } from '../../debugFlags'
import { ATLAS_02_IMAGE, BOARD_FRAME_IMAGE, CLOSE_BUTTON_UVS, FRAME_SLICE, LOCK_ICON_UVS } from '../atlas'
import { closeCheckpointSelect, highestUnlockedCheckpoint, startCheckpoint } from '../../game/gameFlow'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE_BROWN } from '../../bitmapFont'
import { TOTAL_CHECKPOINTS } from '../../game/collections'

export function CheckpointSelectScreen() {
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: 'auto',
        minHeight: '80%',
        maxHeight: '100%',
        flexDirection: 'column',
        alignItems: 'center',
        padding: getFramePaddingPx(),
        borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
        borderColor: DEBUG_BORDER_RED
      }}
      uiBackground={{
        textureMode: 'nine-slices',
        texture: { src: BOARD_FRAME_IMAGE },
        textureSlices: { top: FRAME_SLICE, bottom: FRAME_SLICE, left: FRAME_SLICE, right: FRAME_SLICE }
      }}
    >
      <UiEntity
        uiTransform={{
          width: CLOSE_BUTTON_SIZE_PX,
          height: CLOSE_BUTTON_SIZE_PX,
          positionType: 'absolute',
          position: { top: 8, right: 8 },
          alignItems: 'center',
          justifyContent: 'center'
        }}
        uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: CLOSE_BUTTON_UVS }}
        onMouseDown={() => closeCheckpointSelect()}
      />
      <BitmapText text="Select checkpoint" font={GERM_ONE_FONT} image={GERM_ONE_IMAGE_BROWN} fontSize={SCREEN_TITLE_FONT_SIZE_PX} uiTransform={{ margin: { top: 4, bottom: 32 } }} />
      <UiEntity
        uiTransform={{
          width: '90%',
          height: 'auto',
          flexDirection: 'column',
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_WHITE
        }}
      >
        {Array.from({ length: CHECKPOINT_SELECT_ROWS }, (_, rowIndex) => (
          <UiEntity
            key={rowIndex}
            uiTransform={{
              width: '100%',
              height: getCheckpointSelectRowHeightPx(),
              flexDirection: 'row',
              margin: { top: rowIndex === 0 ? 0 : 6 },
              borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
              borderColor: DEBUG_BORDER_GREEN
            }}
          >
            {Array.from({ length: CHECKPOINT_SELECT_COLS }, (_, colIndex) => {
              const checkpoint = rowIndex * CHECKPOINT_SELECT_COLS + colIndex + 1
              if (checkpoint > TOTAL_CHECKPOINTS) {
                return (
                  <UiEntity
                    key={checkpoint}
                    uiTransform={{
                      width: `${100 / CHECKPOINT_SELECT_COLS}%`,
                      minWidth: `${100 / CHECKPOINT_SELECT_COLS}%`,
                      height: '100%',
                      borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
                      borderColor: DEBUG_BORDER_BLUE
                    }}
                  />
                )
              }
              const unlocked = checkpoint <= highestUnlockedCheckpoint
              return (
                <UiEntity
                  key={checkpoint}
                  uiTransform={{
                    width: `${100 / CHECKPOINT_SELECT_COLS}%`,
                    minWidth: `${100 / CHECKPOINT_SELECT_COLS}%`,
                    height: '100%',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 2,
                    borderColor: SCREEN_TEXT_COLOR,
                    borderRadius: 10,
                    margin: 3
                  }}
                  onMouseDown={unlocked ? () => startCheckpoint(checkpoint) : undefined}
                >
                  {unlocked ? (
                    <BitmapText text={String(checkpoint).padStart(2, '0')} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE_BROWN} fontSize={35} />
                  ) : (
                    <UiEntity
                      uiTransform={{ width: getCheckpointSelectLockIconSizePx(), height: getCheckpointSelectLockIconSizePx() }}
                      uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: LOCK_ICON_UVS }}
                    />
                  )}
                </UiEntity>
              )
            })}
          </UiEntity>
        ))}
      </UiEntity>
    </UiEntity>
  )
}
