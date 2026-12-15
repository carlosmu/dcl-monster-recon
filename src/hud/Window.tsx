import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { isMobile } from '@dcl/sdk/platform'
import { ATLAS_02_IMAGE, BOARD_FRAME_IMAGE, CLOSE_BUTTON_UVS, FRAME_SLICE, LEADERBOARD_TITLE_IMAGE } from './atlas'
import { CLOSE_BUTTON_SIZE_PX, SCREEN_TITLE_FONT_SIZE_PX, WINDOW_CLOSE_INSET_PX, WINDOW_TITLE_MARGIN_BOTTOM_PX, getCanvasMainWidthPx, getFramePaddingPx } from './layout'
import { DEBUG_BORDER_RED, DEBUG_BORDER_WHITE, DEBUG_LAYOUT_BORDERS } from '../debugFlags'
import { GameText, TEXT_BROWN } from './GameText'

// The title plank (leaderboard_title.png) hanging over a window's top edge.
const PLANK_WIDTH_PX = 600
const PLANK_HEIGHT_PX = PLANK_WIDTH_PX * (160 / 1240)
const PLANK_TOP_PX = -22
const PLANK_FONT_SIZE_PX = 32
const PLANK_DESKTOP_SCALE = 1.1

function getPlankScale(): number {
  return isMobile() ? 1 : PLANK_DESKTOP_SCALE
}

// How far the plank reaches into the window's content: the first row's top margin.
export function getTitlePlankOverlapPx(): number {
  return PLANK_TOP_PX + PLANK_HEIGHT_PX * getPlankScale() - getFramePaddingPx()
}

// windowWidthPx: for a window wider than canvas_main (the Codex).
export function renderTitlePlank(text: string, windowWidthPx: number = getCanvasMainWidthPx()) {
  const scale = getPlankScale()
  return (
    <UiEntity
      key="title"
      uiTransform={{
        positionType: 'absolute',
        position: { top: PLANK_TOP_PX, left: (windowWidthPx - PLANK_WIDTH_PX * scale) / 2 },
        width: PLANK_WIDTH_PX * scale,
        height: PLANK_HEIGHT_PX * scale,
        alignItems: 'center',
        justifyContent: 'center'
      }}
      uiBackground={{ textureMode: 'stretch', texture: { src: LEADERBOARD_TITLE_IMAGE }, uvs: [0, 0, 0, 1, 1, 1, 1, 0] }}
    >
      <GameText text={text} fontSize={PLANK_FONT_SIZE_PX * scale} />
    </UiEntity>
  )
}

export interface WindowProps {
  // Omit for a window that lays out its own heading (a title plank, the board's plate).
  title?: string
  // Omit for a window that's closed from elsewhere (the board: its X lives in the HUD bar).
  onClose?: () => void
  // Where the X sits from the window's top-right corner; negative sticks out of it.
  closeInsetPx?: number
  // Smallest share of the body's height the frame takes, so short windows don't collapse to a strip.
  minHeight: `${number}%`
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
            position: { top: props.closeInsetPx ?? WINDOW_CLOSE_INSET_PX, right: props.closeInsetPx ?? WINDOW_CLOSE_INSET_PX }
          }}
          uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: CLOSE_BUTTON_UVS }}
          onMouseDown={props.onClose}
        />
      )}
    </UiEntity>
  )
}
