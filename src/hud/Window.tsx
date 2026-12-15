import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { isMobile } from '@dcl/sdk/platform'
import { ATLAS_02_IMAGE, ATLAS_03_IMAGE, ATLAS_04_IMAGE, BOARD_FRAME_IMAGE, CLOSE_BUTTON_UVS, FRAME_SLICE, TITLE_PLANK_UVS } from './atlas'
import { CLOSE_BUTTON_SIZE_PX, FULL_SCREEN_MARGIN_PX, RIGHT_PANEL_MARGIN_PX, WINDOW_CLOSE_INSET_PX, getCanvasMainWidthPx, getFramePaddingPx, getFullScreenWidthPx } from './layout'
import { isFullScreenWindowOpen } from './visibility'
import { DEBUG_BORDER_RED, DEBUG_LAYOUT_BORDERS } from '../debugFlags'
import { GameText } from './GameText'

// The title plank hanging over a window's top edge.
const PLANK_WIDTH_PX = 600
const PLANK_HEIGHT_PX = PLANK_WIDTH_PX * (160 / 1240)
const PLANK_TOP_PX = -22
const PLANK_FONT_SIZE_PX = 32
const PLANK_ICON_SIZE_PX = 46
const PLANK_DESKTOP_SCALE = 1.1

function getPlankScale(): number {
  return isMobile() ? 1 : PLANK_DESKTOP_SCALE
}

// How far the plank reaches into the window's content: the first row's top margin.
export function getTitlePlankOverlapPx(): number {
  return PLANK_TOP_PX + PLANK_HEIGHT_PX * getPlankScale() - getFramePaddingPx()
}

// How wide the open window is: canvas_main's column or, full screen (mobile), almost the whole screen.
export function getWindowWidthPx(): number {
  return isFullScreenWindowOpen() ? getFullScreenWidthPx() : getCanvasMainWidthPx()
}

// iconUvs: an icon left of the text, that of the button that opens the window; from atlas_03.png unless
// iconSrc says otherwise.
// windowWidthPx: for a window that isn't getWindowWidthPx() wide (the Codex, the rivals' panel); plank: its
// own size, for one too narrow for the usual plank.
export function renderTitlePlank(text: string, iconUvs?: number[], windowWidthPx: number = getWindowWidthPx(), plank?: { width: number; height: number }, iconSrc: string = ATLAS_03_IMAGE) {
  const scale = getPlankScale()
  const { width, height } = plank ?? { width: PLANK_WIDTH_PX * scale, height: PLANK_HEIGHT_PX * scale }
  return (
    <UiEntity
      key="title"
      uiTransform={{
        positionType: 'absolute',
        position: { top: PLANK_TOP_PX, left: (windowWidthPx - width) / 2 },
        width,
        height,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center'
      }}
      uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_04_IMAGE }, uvs: TITLE_PLANK_UVS }}
    >
      {iconUvs && (
        <UiEntity
          key="icon"
          uiTransform={{ width: PLANK_ICON_SIZE_PX * scale, height: PLANK_ICON_SIZE_PX * scale, flexShrink: 0, margin: { right: 10 } }}
          uiBackground={{ textureMode: 'stretch', texture: { src: iconSrc }, uvs: iconUvs }}
        />
      )}
      <GameText text={text} fontSize={PLANK_FONT_SIZE_PX * scale} />
    </UiEntity>
  )
}

export interface WindowProps {
  // Omit for a window that's closed from elsewhere (the board: its X lives in the HUD bar).
  onClose?: () => void
  // Where the X sits from the window's top-right corner; negative sticks out of it.
  closeInsetPx?: number
  // Smallest share of the body's height the frame takes, so short windows don't collapse to a strip.
  minHeight: `${number}%`
  children?: ReactEcs.JSX.ReactNode
}

// Where a full-screen window goes (mobile): centred over the whole screen, inside its margins. Its
// Window fills it with minHeight 100%.
export function FullScreenArea(props: { children?: ReactEcs.JSX.ReactNode }) {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: 0, left: 0 },
        width: '100%',
        height: '100%',
        padding: { top: FULL_SCREEN_MARGIN_PX, bottom: FULL_SCREEN_MARGIN_PX },
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <UiEntity uiTransform={{ width: getFullScreenWidthPx(), height: '100%', flexShrink: 0 }}>{props.children}</UiEntity>
    </UiEntity>
  )
}

// Where the panels beside the player go (the rival selector, a fight's rounds and its result): against the
// screen's right edge, inside RIGHT_PANEL_MARGIN_PX, centred in its height.
export function RightPanelArea(props: { children?: ReactEcs.JSX.ReactNode }) {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: 0, right: RIGHT_PANEL_MARGIN_PX },
        height: '100%',
        flexDirection: 'column',
        alignItems: 'flex-end',
        justifyContent: 'center'
      }}
    >
      {props.children}
    </UiEntity>
  )
}

// The parchment frame every screen opens in: nine-sliced frame_02.png and the close (X) button
// in the top-right corner. Each screen draws its own heading (renderTitlePlank, the board's plate). The X
// is the last child so it draws over the content if a narrow screen ever pushes the two together.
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
