import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { isMobile } from '@dcl/sdk/platform'
import { BOARD_PROGRESS_BAR_COLOR, BOARD_PROGRESS_BAR_MAX_WIDTH, BOARD_PROGRESS_BAR_PADDING_VH, BOARD_PROGRESS_FONT_SIZE, BOARD_PROGRESS_PIP_EMPTY_COLOR, BOARD_PROGRESS_PIP_GAP_PX, BOARD_PROGRESS_PIP_SIZE_PX, BOARD_PROGRESS_TOP_INSET_MOBILE_VH, BOARD_PROGRESS_TOP_INSET_VH, BOARD_PROGRESS_TOP_MARGIN_VH } from '../layout'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE } from '../../bitmapFont'
import { isBoardReached } from '../anim'
import { BACK_IMAGE, BOARD_PROGRESS_PIP_UVS } from '../atlas'

export function BoardProgress() {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: isMobile() ? BOARD_PROGRESS_TOP_INSET_MOBILE_VH : BOARD_PROGRESS_TOP_INSET_VH, left: 0 },
        width: '100%',
        margin: { top: isMobile() ? BOARD_PROGRESS_TOP_INSET_MOBILE_VH : BOARD_PROGRESS_TOP_MARGIN_VH },
        justifyContent: 'center',
        // Every other UiEntity here is zIndex 0 (paint order otherwise falls back to JSX/tree
        // order) - this bar overlaps the board frame below it and must always stay on top.
        zIndex: 10
      }}
    >
      <UiEntity
        uiTransform={{
          width: 'auto',
          maxWidth: BOARD_PROGRESS_BAR_MAX_WIDTH,
          height: 'auto',
          borderRadius: 20,
          padding: { left: BOARD_PROGRESS_BAR_PADDING_VH, right: BOARD_PROGRESS_BAR_PADDING_VH },
          flexDirection: 'row',
          alignItems: 'center'
        }}
        uiBackground={{ color: BOARD_PROGRESS_BAR_COLOR }}
      >
        <UiEntity uiTransform={{ padding: { left: 10, right: 10 }, flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
          <BitmapText text="Board progression:" font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={BOARD_PROGRESS_FONT_SIZE} />
        </UiEntity>
        <UiEntity
          uiTransform={{
            // Bigger left pad than right, to keep the first pip off the label's tail.
            padding: { left: 32, right: 10 },
            flexDirection: 'row',
            alignItems: 'center',
            flexShrink: 0
          }}
        >
          {[0, 1, 2].map((boardIndex) => (
            <UiEntity
              key={boardIndex}
              uiTransform={{
                width: BOARD_PROGRESS_PIP_SIZE_PX,
                height: BOARD_PROGRESS_PIP_SIZE_PX,
                flexShrink: 0,
                margin: { left: boardIndex === 0 ? 0 : BOARD_PROGRESS_PIP_GAP_PX },
                alignItems: 'center',
                justifyContent: 'center'
              }}
              // Reached boards get the circle art behind their number; the rest are the bare
              // number on the bar's own background.
              //
              // The unreached case is an explicit transparent color rather than undefined:
              // these three entities are keyed and reused across renders, so omitting the prop
              // risks leaving whatever background the entity last had instead of clearing it.
              uiBackground={
                isBoardReached(boardIndex)
                  ? { textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: BOARD_PROGRESS_PIP_UVS }
                  : { color: BOARD_PROGRESS_PIP_EMPTY_COLOR }
              }
            >
              <BitmapText text={`${boardIndex + 1}`} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={BOARD_PROGRESS_FONT_SIZE} />
            </UiEntity>
          ))}
        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}
