import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { CLOSE_BUTTON_INSET_PX, CLOSE_BUTTON_SIZE_PX, CLOSE_BUTTON_TOP_INSET_PX, MATCH_ANIM_DISTANCE, MATCH_FADE_IN_END, MATCH_FADE_OUT_START, MUSIC_BUTTON_RIGHT_INSET_PX, SCREEN_SUBTITLE_FONT_SIZE_PX, SCREEN_TITLE_FONT_SIZE_PX, getBoardCellSizePx, getBoardGridWidthFraction, getFramePaddingPx } from '../layout'
import { DEBUG_BORDER_BLUE, DEBUG_BORDER_GREEN, DEBUG_BORDER_RED, DEBUG_BORDER_WHITE, DEBUG_CELL_LABELS, DEBUG_LAYOUT_BORDERS } from '../../debugFlags'
import { ATLAS_02_IMAGE, BACK_IMAGE, BACK_UVS, BOARD_FRAME_IMAGE, CLOSE_BUTTON_UVS, FRAME_SLICE, MUSIC_OFF_UVS, MUSIC_ON_UVS, getUvsForQuadrant } from '../atlas'
import { musicMuted } from '../../game/audio'
import { COLS, MATCH_ANIM_DURATION, NO_BEST_TIME, ROWS, bestTimeKey, cells, closeBoard, currentBoardIndex, currentCardGrid, currentCardImage, currentCheckpoint, elapsedTime, errors, flipCell, matchAnimStart, personalBests, toggleMusic } from '../../game/gameFlow'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE_BROWN } from '../../bitmapFont'

export function BoardScreen() {
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: 'auto',
        minHeight: '60%',
        maxHeight: '100%',
        // Backstop for BOARD_GRID_WIDTH_FRACTION above: if some real device aspect ratio still
        // makes the grid taller than the frame's real available height, clip it instead of
        // letting cells render past the parchment art's edge.
        overflow: 'hidden',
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
          // Raw px, same reference as the button's own size - a '%'/'vh' inset paired with
          // a raw-px button size is exactly the mismatch fixed for score/timer.
          position: { top: CLOSE_BUTTON_TOP_INSET_PX, right: MUSIC_BUTTON_RIGHT_INSET_PX },
          alignItems: 'center',
          justifyContent: 'center'
        }}
        uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: musicMuted ? MUSIC_OFF_UVS : MUSIC_ON_UVS }}
        onMouseDown={() => toggleMusic()}
      />
      <UiEntity
        uiTransform={{
          width: CLOSE_BUTTON_SIZE_PX,
          height: CLOSE_BUTTON_SIZE_PX,
          positionType: 'absolute',
          position: { top: CLOSE_BUTTON_TOP_INSET_PX, right: CLOSE_BUTTON_INSET_PX },
          alignItems: 'center',
          justifyContent: 'center'
        }}
        uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: CLOSE_BUTTON_UVS }}
        onMouseDown={() => closeBoard()}
      />
      <BitmapText
        text={`Checkpoint ${currentCheckpoint}`}
        font={GERM_ONE_FONT}
        image={GERM_ONE_IMAGE_BROWN}
        fontSize={SCREEN_TITLE_FONT_SIZE_PX}
        uiTransform={{
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_WHITE
        }}
      />
      <UiEntity
        uiTransform={{
          width: '80%',
          flexDirection: 'row',
          margin: { top: 16, bottom: 12 },
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_WHITE
        }}
      >
        <BitmapText
          text={`Mismatches: ${errors}`}
          font={GERM_ONE_FONT}
          image={GERM_ONE_IMAGE_BROWN}
          fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX}
          uiTransform={{ width: '50%'}}
        />
        <BitmapText
          text={(() => {
            const best = personalBests[bestTimeKey(currentCheckpoint, currentBoardIndex)]
            return best === undefined || best === NO_BEST_TIME ? 'Best Time: --' : `Best Time: ${best.toFixed(1)}s`
          })()}
          font={GERM_ONE_FONT}
          image={GERM_ONE_IMAGE_BROWN}
          fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX}
          uiTransform={{ width: '50%'}}
        />
      </UiEntity>
      <UiEntity
        uiTransform={{
          width: `${getBoardGridWidthFraction(COLS, ROWS) * 100}%`,
          height: 'auto',
          flexDirection: 'column',
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_WHITE
        }}
      >
        {Array.from({ length: ROWS }, (_, rowIndex) => (
            <UiEntity
              key={rowIndex}
              uiTransform={{
                width: '100%',
                height: getBoardCellSizePx(COLS, ROWS),
                flexDirection: 'row',
                flexShrink: 0,
                borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
                borderColor: DEBUG_BORDER_GREEN
              }}
            >
              {cells.slice(rowIndex * COLS, rowIndex * COLS + COLS).map((cell, colIndex) => (
                <UiEntity
                  key={rowIndex * COLS + colIndex}
                  uiTransform={{
                    width: getBoardCellSizePx(COLS, ROWS),
                    height: getBoardCellSizePx(COLS, ROWS),
                    flexShrink: 0,
                    borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
                    borderColor: DEBUG_BORDER_BLUE
                  }}
                  uiBackground={
                    cell.revealed
                      ? { textureMode: 'stretch', texture: { src: currentCardImage }, uvs: getUvsForQuadrant(cell.frontQuadrant, currentCardGrid) }
                      : { textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: BACK_UVS }
                  }
                  onMouseDown={() => flipCell(cell)}
                >
                  {DEBUG_CELL_LABELS && (
                    <Label
                      value={`${String.fromCharCode(65 + colIndex)}${rowIndex + 1}`}
                      fontSize={28}
                      color={Color4.Yellow()}
                      textAlign="middle-center"
                      uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: 0 } }}
                    />
                  )}
                </UiEntity>
              ))}
            </UiEntity>
          ))}

        {matchAnimStart !== null &&
          (() => {
            const elapsed = elapsedTime - matchAnimStart
            const progress = Math.min(1, elapsed / MATCH_ANIM_DURATION)
            let opacity: number
            if (elapsed < MATCH_FADE_IN_END) {
              opacity = elapsed / MATCH_FADE_IN_END
            } else if (elapsed < MATCH_FADE_OUT_START) {
              opacity = 1
            } else {
              opacity = 1 - (elapsed - MATCH_FADE_OUT_START) / (MATCH_ANIM_DURATION - MATCH_FADE_OUT_START)
            }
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
                <Label
                  value="MATCH!"
                  fontSize={40}
                  color={Color4.create(1, 0.9, 0.2, opacity)}
                  textAlign="middle-center"
                  uiTransform={{ margin: { bottom: progress * MATCH_ANIM_DISTANCE } }}
                />
              </UiEntity>
            )
          })()}

      </UiEntity>

    </UiEntity>
  )
}
