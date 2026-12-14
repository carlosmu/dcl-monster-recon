import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { ATLAS_02_IMAGE, BOARD_FRAME_IMAGE, CLOSE_BUTTON_UVS, FRAME_SLICE } from './atlas'
import { CLOSE_BUTTON_SIZE_PX, SCREEN_TITLE_FONT_SIZE_PX, WINDOW_CLOSE_INSET_PX, WINDOW_TITLE_MARGIN_BOTTOM_PX, getFramePaddingPx } from './layout'
import { DEBUG_BORDER_RED, DEBUG_BORDER_WHITE, DEBUG_LAYOUT_BORDERS } from '../debugFlags'
import { GameText, TEXT_BROWN } from './GameText'

export interface WindowProps {
  // Omit for a window that lays out its own heading (the Codex).
  title?: string
  // Omit for a window that's closed from elsewhere (the board: its X lives in the HUD bar).
  onClose?: () => void
  // Smallest share of the body's height the frame takes, so short windows don't collapse to a strip.
  minHeight: `${number}%`
  // Clip content that grows past the frame instead of letting it spill over the parchment's edge.
  clipContent?: boolean
  children?: ReactEcs.JSX.ReactNode
}

// The parchment frame every screen opens in: nine-sliced frame_02.png, the title in the brown bitmap
// font, and the close (X) button in the top-right corner. The X is the last child so it draws over
// the content if a narrow screen ever pushes the two together.
export function Window(props: WindowProps) {
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: 'auto',
        minHeight: props.minHeight,
        maxHeight: '100%',
        overflow: props.clipContent ? 'hidden' : undefined,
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
      {props.title !== undefined && (
        <GameText
          text={props.title}
          color={TEXT_BROWN}
          fontSize={SCREEN_TITLE_FONT_SIZE_PX}
          uiTransform={{
            margin: { bottom: WINDOW_TITLE_MARGIN_BOTTOM_PX },
            borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
            borderColor: DEBUG_BORDER_WHITE
          }}
        />
      )}
      {props.children}
      {props.onClose !== undefined && (
        <UiEntity
          uiTransform={{
            width: CLOSE_BUTTON_SIZE_PX,
            height: CLOSE_BUTTON_SIZE_PX,
            positionType: 'absolute',
            position: { top: WINDOW_CLOSE_INSET_PX, right: WINDOW_CLOSE_INSET_PX }
          }}
          uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: CLOSE_BUTTON_UVS }}
          onMouseDown={props.onClose}
        />
      )}
    </UiEntity>
  )
}
