import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import { TOTAL_CHECKPOINTS } from '../game/collections'

// Body text color for the memory board, checkpoint select, codex, and leaderboard screens.
export const SCREEN_TEXT_COLOR = Color4.fromHexString('#2c180b')
// Screen title ("Select checkpoint", "Monster Codex", "Leaderboard"): matched to a 28px/1080px
// desktop look (x1.2), as raw px at the 1920x1080 virtual reference - scaled by
// virtualWidth/virtualHeight instead of the old 'vh' + manual isMobile() boost (no longer needed;
// the virtual-canvas scale factor already accounts for device screen size on its own).
export const SCREEN_TITLE_FONT_SIZE_PX = 28 * 1.2
// Screen subtitle ("Best Time", "No scores yet"): 60% of the screen title size.
export const SCREEN_SUBTITLE_FONT_SIZE_PX = SCREEN_TITLE_FONT_SIZE_PX * 0.6
// Leaderboard list: raw px at the 1920x1080 virtual reference, same approach as the constants above.
export const LEADERBOARD_LIST_WIDTH_PX = 300
export const LEADERBOARD_ROW_NAME_FONT_SIZE_PX = 24
export const LEADERBOARD_ROW_SCORE_FONT_SIZE_PX = 24
// Fixed width for the "1." / "10." rank column - wide enough for 2 digits + the dot, so every
// row's rank is the same width and right-aligned (name column starts at the same x regardless of
// rank digit count).
export const LEADERBOARD_RANK_WIDTH_PX = 40
// Profile picture (face256/face128 from the Decentraland lambdas profile, see
// leaderboardProfileCache.ts) - falls back to a solid gray circle while it's loading or if the
// fetch failed.
export const LEADERBOARD_AVATAR_SIZE_PX = 42
// Footnote under the list explaining the weekly reset - deliberately smaller than a row's name.
export const LEADERBOARD_RESET_NOTE_FONT_SIZE_PX = 18
// Frame padding for board/checkpointSelect/inventory/leaderboard's nine-slice frame. Raw px at
// the 1920x1080 virtual reference (matches the old 48px/1080px desktop look), scaled by
// virtualWidth/virtualHeight - replaces the old runtime UiCanvasInformation.height read, which
// would now double-scale (it already read the true screen height, then virtualHeight would scale
// it again).
export const FRAME_PADDING_PX = 48
export const FRAME_PADDING_MOBILE_PX = 42

export function getFramePaddingPx(): number {
  return isMobile() ? FRAME_PADDING_MOBILE_PX : FRAME_PADDING_PX
}
// Width of canvas_main (the safe-area column) as a fraction of screen width - same on mobile as
// desktop (see getCanvasMainWidthPx() below).
export const CANVAS_MAIN_WIDTH_FRACTION = 0.4
export const CANVAS_MAIN_WIDTH_FRACTION_MOBILE = 0.4
// TEST: canvas_main's own width, as raw px (virtualWidth * fraction) instead of '%' of the real
// screen. This is the anchor fix for the header/L/R/body overflow bug on mobile: '%' NEVER goes
// through the virtualWidth/virtualHeight scale factor (only raw numbers do - confirmed by reading
// @dcl/react-ecs's uiTransform/utils.js), so a '%' chain all the way to the true screen (the old
// canvas_main) disagreed with the raw-px score/timer boxes inside it whenever height (not width)
// was the constraining axis for the scale factor (e.g. a landscape phone wider than 16:9). Anchoring
// canvas_main itself in raw px makes every '%' below it resolve against an already-correctly-scaled
// parent, so header/L/R/body stay consistent with the raw-px leaves without needing their own
// conversion. canvas_main's height stays '100%' on purpose - see comment at its uiTransform below.
export function getCanvasMainWidthPx(): number {
  return (isMobile() ? CANVAS_MAIN_WIDTH_FRACTION_MOBILE : CANVAS_MAIN_WIDTH_FRACTION) * 1920
}
// TEST: canvas_main's top/bottom padding, body's top/bottom padding, and the footer's min height -
// same visual sizes as their old 'vh' values (1vh/2vh/7.5-15vh at a 1080 reference), as raw px
// relying on virtualWidth/virtualHeight, same approach as everything else converted so far.
export const CANVAS_MAIN_PADDING_PX = 11
export const BODY_PADDING_PX = 22
export const FOOTER_MIN_HEIGHT_MOBILE_PX = 30
export const FOOTER_MIN_HEIGHT_DESKTOP_PX = 100

// PROVISIONAL: board-progress pips (1/2/3), shown just below the header while playing through a
// checkpoint's 3 boards. Real screen units ('vh'/'%'), not raw px - this is a standalone strip,
// not mixed with any raw-px sibling, so there's no virtual-scale mismatch to worry about here.
// Top offset from 'body', whose top edge is the header's bottom edge (canvas_main is a column and
// body is its middle child). Mobile pins the strip flush against the header; desktop keeps the
// original 1vh inset + 3vh margin.
export const BOARD_PROGRESS_TOP_INSET_VH = '1vh'
export const BOARD_PROGRESS_TOP_MARGIN_VH = '3vh'
export const BOARD_PROGRESS_TOP_INSET_MOBILE_VH = '0vh'
// The bar sizes itself to its content (label + pips) rather than to a fixed percentage: the label
// is a bitmap text with an intrinsic width that can't shrink, so a rigid width made it overflow as
// soon as the font or pip size grew. This is only an upper bound for very narrow screens.
export const BOARD_PROGRESS_BAR_MAX_WIDTH = '90%'
// Gap between pips, now that they're content-sized instead of spread by space-between.
export const BOARD_PROGRESS_PIP_GAP_PX = 14
// Fully transparent, so an uncleared pip shows the bar behind it. Exists because the background has
// to be overwritten rather than omitted - see the pip's uiBackground for why.
export const BOARD_PROGRESS_PIP_EMPTY_COLOR = Color4.create(0, 0, 0, 0)
export const BOARD_PROGRESS_BAR_PADDING_VH = '0.3vh'
export const BOARD_PROGRESS_BAR_COLOR = Color4.create(0, 0, 0, 1)
// Raw px on the 1920x1080 virtual canvas, deliberately NOT vh: the pip number uses
// BOARD_PROGRESS_FONT_SIZE, which is virtual-canvas px, so a vh-sized circle drifted out of
// proportion with the digit inside it on any screen whose height ratio differs from desktop's -
// on mobile the circle shrank while the number kept its size. Same unit for both now.
export const BOARD_PROGRESS_PIP_SIZE_PX = 44
// Shared by the "Board progression:" label and the pip numbers, which used to be 20 and 31.5.
export const BOARD_PROGRESS_FONT_SIZE = 26
// Memory-board grid container is width: '95%' of its frame (real, dynamic - see the JSX further
// down). Cells must stay square: mixing a '%' width (resolves against the real, already-scaled
// frame) with a 'vw' height (bypasses virtualWidth/virtualHeight entirely and reads the true
// viewport instead) stretches them whenever the virtual canvas' scale factor isn't 1:1 with real
// vw - which is exactly the case virtualWidth/virtualHeight was introduced to handle. So both
// width and height are raw px at the 1920x1080 virtual reference (matching canvas_main's own
// CANVAS_MAIN_WIDTH_PX anchor), scaled by the same factor as everything else - not '%'/'vw'.
// Available width is the frame's content box (CANVAS_MAIN_WIDTH_PX minus its own padding on both
// sides), same as getCodexIconSizePx/checkpoint-select icon sizing below - not the full
// CANVAS_MAIN_WIDTH_PX, which overshoots the real space inside the frame's padding.
// Lowered from 0.95: cell size (and thus total grid height, since cells are square) is driven
// entirely by width/cols, with no read of the frame's real available height - canvas_main's height
// stays real/'%' on purpose (see its own comment) while width is virtual-scaled raw px, so the two
// are never guaranteed to agree. Across every board in checkpoints.json the 4x4 boards already have
// the tallest rows/cols ratio in the game (1.0 - a 5x4 board is 0.8, shorter), so a cols/rows-aware
// cap can't target this: whatever real aspect ratio makes a 5x4 board overflow would make a 4x4
// board overflow at least as much. This fraction is the only lever that isn't board-specific - a
// smaller value buys more vertical headroom for every board uniformly. It doesn't guarantee a fit
// on every possible device aspect ratio (that needs the frame's real available height, e.g. via
// UiCanvasInformation - not done here), so overflow: 'hidden' on the frame (below) is the backstop.
export const BOARD_GRID_WIDTH_FRACTION = 0.85
// Mobile phones can be much taller/narrower than desktop (e.g. ~20:9 vs 16:9) - the Godot mobile
// client in particular showed the bottom row of the 4x4 board (rows/cols ratio of 1.0, the
// tallest in checkpoints.json - see the comment above) spilling off the frame. Only boards at
// least as tall as they are wide (rows >= cols - today that's just the 4x4s) get this smaller
// fraction on mobile; shorter boards already fit. Starting guess - tune against a real device.
export const BOARD_GRID_WIDTH_FRACTION_MOBILE_TALL = 0.7
// Cells always fill the full grid width, whatever the row count - a height-derived cap here
// (tried previously) shrinks cells below the container width on boards with more rows (4x4, 5x4),
// leaving a gap on the right since the grid/row don't center leftover space. If a tall board
// (many rows, few cols) ever needs to fit a constrained vertical area again, that has to be solved
// without capping width - e.g. capping the grid's own font/padding budget, not the cell size.
// The grid container's own width (see the JSX further down) must use this same fraction - a
// mismatch would reproduce exactly that "gap on the right" problem for the mobile-tall case.
export function getBoardGridWidthFraction(cols: number, rows: number): number {
  return isMobile() && rows >= cols ? BOARD_GRID_WIDTH_FRACTION_MOBILE_TALL : BOARD_GRID_WIDTH_FRACTION
}
export function getBoardCellSizePx(cols: number, rows: number): number {
  const availableWidth = getCanvasMainWidthPx() - 2 * getFramePaddingPx()
  return (availableWidth * getBoardGridWidthFraction(cols, rows)) / cols
}
// Width is 10% of the containing frame (real, dynamic - every screen's frame is width: '100%' of
// canvas_main). Height can't be '%' of one's own width or 'auto' (there's no aspect-ratio prop,
// and an auto height on a childless background icon collapses to 0) - so it's derived as a 'vw'
// constant instead: 10% of a frame that's always CANVAS_MAIN_WIDTH_FRACTION * 100 vw wide.
export const CLOSE_MUSIC_BUTTON_WIDTH_PERCENT = 10
export const CLOSE_BUTTON_SIZE = `${CLOSE_MUSIC_BUTTON_WIDTH_PERCENT}%`
export const CLOSE_BUTTON_HEIGHT_VW = `${(CLOSE_MUSIC_BUTTON_WIDTH_PERCENT / 100) * CANVAS_MAIN_WIDTH_FRACTION * 100}vw`
export const MUSIC_BUTTON_SIZE = CLOSE_BUTTON_SIZE
// TEST: close (X) / music toggle buttons, square, as raw px at the 1920x1080 reference (10% of
// canvas_main's 768px-reference width), plus their position insets in the same raw-px system -
// mixing '%'/'vh' insets with a raw-px button size is exactly the bug fixed for score/timer.
export const CLOSE_BUTTON_SIZE_PX = 76.8
// Gap between a window's top-right corner and its close (X) button, on both axes. Every window
// uses this one value (see Window.tsx); the board used to sit its X at 10.8/7.68 and the rest at 8/8.
export const WINDOW_CLOSE_INSET_PX = 8
// The board's music toggle sits just left of the close button, with the same gap between them.
export const MUSIC_BUTTON_RIGHT_INSET_PX = WINDOW_CLOSE_INSET_PX + CLOSE_BUTTON_SIZE_PX + WINDOW_CLOSE_INSET_PX
// Space between a window's title and the content below it.
export const WINDOW_TITLE_MARGIN_BOTTOM_PX = 12
// Fraction of canvas_main's height left for the body once the 10vh header and its 1vh top/bottom
// padding are subtracted. Used to size the Codex grid without overflowing past the header.
export const CANVAS_MAIN_BODY_HEIGHT_FRACTION = 1 - 0.1 - 0.02
// Header row's 3 columns as fractions of the header row's width: left (score/leaderboard),
// middle (timer/play), right (codex/checkpoints) - must match the uiTransform widths below.
// Header has 2 children: left (score + timer/play, left-aligned) and right (leaderboard/codex/
// checkpoints icons, right-aligned) - must match the uiTransform widths below.
export const HEADER_LEFT_COLUMN_FRACTION = 0.5

// The header row is width: '100%' of canvas_main (see the JSX below), so its real width is always
// CANVAS_MAIN_WIDTH_FRACTION * 100 vw. Left/right columns split that by HEADER_LEFT_COLUMN_FRACTION,
// so each column's width in 'vw' is known without ever reading canvas dimensions at runtime.
export const HEADER_ROW_WIDTH_VW = CANVAS_MAIN_WIDTH_FRACTION * 100
export const HEADER_LEFT_COLUMN_WIDTH_VW = HEADER_LEFT_COLUMN_FRACTION * HEADER_ROW_WIDTH_VW
export const HEADER_RIGHT_COLUMN_WIDTH_VW = (1 - HEADER_LEFT_COLUMN_FRACTION) * HEADER_ROW_WIDTH_VW
// Right-hand header icon buttons (leaderboard/codex/checkpoints): width is 25% of their column
// (real, dynamic); height is derived from that column's known 'vw' width so they come out square
// without an aspect-ratio prop.
export const HEADER_RIGHT_ICON_WIDTH_PERCENT = 25
export const HEADER_RIGHT_ICON_SIZE = `${HEADER_RIGHT_ICON_WIDTH_PERCENT}%`
export const HEADER_RIGHT_ICON_HEIGHT_VW = `${(HEADER_RIGHT_ICON_WIDTH_PERCENT / 100) * HEADER_RIGHT_COLUMN_WIDTH_VW}vw`
// TEST: same visual size as above (25% of a 20vw column ~ 96px at a 1920 reference), but as a
// raw px value relying on setUiRenderer's virtualWidth/virtualHeight to scale it, instead of the
// manual vw math above. If this reads correctly (including on mobile), migrate the rest to it.
export const HEADER_RIGHT_ICON_SIZE_PX = 90
// Left-hand header boxes (score, timer): 40%-of-column width; height is derived from that same
// 'vw' width (not '%' or 'auto' - no aspect-ratio prop exists) to keep the 2:1 art undeformed.
export const HEADER_LEFT_ICON_WIDTH_PERCENT = 50
export const HEADER_LEFT_ICON_WIDTH = `${HEADER_LEFT_ICON_WIDTH_PERCENT}%`
export const HEADER_LEFT_ICON_HEIGHT_VW_NUM = ((HEADER_LEFT_ICON_WIDTH_PERCENT / 100) * HEADER_LEFT_COLUMN_WIDTH_VW) / 2
export const HEADER_LEFT_ICON_HEIGHT_VW = `${HEADER_LEFT_ICON_HEIGHT_VW_NUM}vw`
// Coin/timer icons inside those boxes: height is 60% of the box's own height; width uses that same
// 'vw' value (not '%') since the icon art is a square (1:1) UV block, so it stays undeformed.
export const STAT_ICON_SIZE_VW = `${HEADER_LEFT_ICON_HEIGHT_VW_NUM * 0.6}vw`
// Label fontSize accepts a ScaleUnit ('Xvw'/'Xvh', not just raw px - see @dcl/react-ecs types), so
// text can scale with real screen size the same way the box itself does, instead of a fixed px
// value that looks tiny on large screens or overflows the box on small ones. Ratios below are
// fractions of the box's own height (which is fixed at half its width, i.e. these boxes are
// always 2:1) - kept conservative on the score side so a 5-digit score ("19999") still fits in
// the width left over after the icon, since box width scales in lockstep with box height (2:1).
export const SCORE_FONT_SIZE_VW = `${HEADER_LEFT_ICON_HEIGHT_VW_NUM * 0.3}vw`
export const TIMER_FONT_SIZE_VW = `${HEADER_LEFT_ICON_HEIGHT_VW_NUM * 0.37}vw`
// TEST: same visual sizes as the vw-derived values above (at a 1920 reference: box ~192x96,
// icon ~58, score font ~29, timer font ~36), but as raw px relying on virtualWidth/virtualHeight -
// same approach already confirmed working on the R header icons.
export const HEADER_LEFT_BOX_WIDTH_PX = 180
export const HEADER_LEFT_BOX_HEIGHT_PX = 90
export const STAT_ICON_SIZE_PX = 60
// Score and timer/"Paused" text share this one size now (bitmap font, header stat boxes) - the
// midpoint of the old separate score (30px) and timer (45px) sizes.
export const STAT_FONT_SIZE_PX = 37.5
export const HEADER_LEFT_BOX_PADDING_PX = 22
// Play button lives in the body ("main") container while screen === 'hidden'. Raw px at the
// 1920x1080 virtual reference, scaled by virtualWidth/virtualHeight like everything else here.
export const PLAY_BUTTON_WIDTH_PX = 192
export const PLAY_BUTTON_HEIGHT_PX = 96
// Bigger hit target on mobile, where fingers are less precise than a mouse cursor.
export const PLAY_BUTTON_MOBILE_SCALE = 1.5

export function getPlayButtonWidthPx(): number {
  return isMobile() ? PLAY_BUTTON_WIDTH_PX * PLAY_BUTTON_MOBILE_SCALE : PLAY_BUTTON_WIDTH_PX
}

// Glow behind the Play button: a dedicated glow sprite (PLAY_GLOW_UVS, atlas_01.png A7-D8), the
// same 4x2 atlas span as the button's own art (PLAY_BUTTON_UVS, C3-F4) - so the button's own real
// size is a valid reference for scaling this up. 1.5x so it visibly sticks out around the button.
// color stays white (no tint), only alpha pulses - same triangle-wave technique as other pulses.
export const PLAY_GLOW_SCALE = 1.4
export const PLAY_GLOW_MIN_OPACITY = 0.1
export const PLAY_GLOW_MAX_OPACITY = 1

// Loading-style spinner behind the Play button (see showingPlayButtonSpinner) - same renderSpinner
// used by the Monster Collected toast, scaled off the button's own size like the glow above.
export const PLAY_SPINNER_SCALE = 2

// Button+glow group scale (1x -> 1.2x -> 1x) and glow opacity (0.1 -> 1 -> 0.1) share the SAME
// period below, so max scale always lands exactly on max opacity in time - they just use different
// curve shapes (confirmed by ear: easeOutBack/easeInBack reads better for the scale pop, plain
// cosine reads better for the opacity fade). UiTransform has no scale prop, so scale is faked by
// animating the group's own box width/height - the outer anchor stays fixed at the button's base
// position/size, and the pulse is applied to a nested wrapper centered on that same point (top/left
// 50% + negative margin), so it grows/shrinks symmetrically in place rather than drifting.
export const PLAY_PULSE_PERIOD = 4 // 2s growing + 2s shrinking
export const PLAY_BUTTON_PULSE_MAX_SCALE = 1.2

export function getPlayButtonHeightPx(): number {
  return isMobile() ? PLAY_BUTTON_HEIGHT_PX * PLAY_BUTTON_MOBILE_SCALE : PLAY_BUTTON_HEIGHT_PX
}

export const PLAY_BUTTON_BOTTOM_PERCENT_MOBILE = 8
export const PLAY_BUTTON_BOTTOM_PERCENT_DESKTOP = 8

export function getPlayButtonBottomPercent(): `${number}%` {
  return `${isMobile() ? PLAY_BUTTON_BOTTOM_PERCENT_MOBILE : PLAY_BUTTON_BOTTOM_PERCENT_DESKTOP}%`
}

// Centers the button horizontally within the body (which has no left/right padding of its own,
// so its content width is exactly canvas_main's width) - computed in raw px, matching the button's
// own raw-px size, rather than a '%' left inset that would drift once the size became mobile-aware.
export function getPlayButtonLeftPx(): number {
  return (getCanvasMainWidthPx() - getPlayButtonWidthPx()) / 2
}

// Win-sequence toast (Board complete / Find the monster / Monster collected): slides up from
// below to rest at the Play button's own bottom%, then - later, on hideToast() - slides back down.
// Position is animated purely in '%' (matching getPlayButtonBottomPercent()'s own unit) so the
// interpolation never mixes with a raw-px size, the mixing bug this file has hit before.
export const TOAST_OFFSCREEN_BOTTOM_PERCENT = -55
export const TOAST_ENTER_DURATION = 0.4 // seconds - quick slide up
// Raw px (1920x1080 virtual reference) lift above the resting bottom%, so the toasts sit higher
// than the Play button rather than exactly on top of it.
export const TOAST_LIFT_PX = 100
export const TOAST_SHAKE_MAGNITUDE_PX = 40
export const TOAST_SHAKE_OSCILLATIONS = 4 // full left-right cycles over TOAST_SHAKE_DURATION
export const MATCH_FADE_IN_END = 0.1
export const MATCH_FADE_OUT_START = 0.6
export const MATCH_ANIM_DISTANCE = 60

// Timer text: below this many seconds remaining, it blinks white <-> red (ping-pong) instead of
// staying solid white.
export const TIMER_LOW_TIME_THRESHOLD = 10
export const TIMER_BLINK_PERIOD = 0.5 // seconds for a full white -> red -> white cycle

// "Paused" text (shown instead of the timer while a board is left open behind checkpoint
// select/codex/leaderboard): fades in and out via alpha, same ping-pong technique as the timer.
export const PAUSED_BLINK_PERIOD = 0.8 // seconds for a full opaque -> faded -> opaque cycle

// Pre-board countdown: "3, 2, 1", one second each, each number scaling up as it appears.
export const COUNTDOWN_STEP_DURATION = 1
export const COUNTDOWN_BASE_FONT_SIZE = 60
export const COUNTDOWN_SCALE_MAX = 1.5
export const COUNTDOWN_CIRCLE_SIZE = 160
// Notification slide-in: starts 10vh below its resting position and slides up over this long.
export const NOTIFICATION_SLIDE_DURATION = 0.5
export const NOTIFICATION_SLIDE_DISTANCE_VH = 10
// Vertical gap between stacked notifications (all but the topmost/oldest one).
export const NOTIFICATION_STACK_GAP_VH = 1.5
// Profile pic is double the size used in the leaderboard (see LEADERBOARD_AVATAR_SIZE_PX).
export const NOTIFICATION_AVATAR_SIZE_PX = LEADERBOARD_AVATAR_SIZE_PX * 2
export const NOTIFICATION_NAME_FONT_SIZE_PX = 22
export const NOTIFICATION_ACTION_FONT_SIZE_PX = 18
export const NOTIFICATION_AVATAR_MARGIN_RIGHT_PX = 10
// canvas-sidebar's own width: raw px at the 1920x1080 virtual reference (scaled by
// virtualWidth/virtualHeight, same approach as getCanvasMainWidthPx()) instead of '%', which
// resolves against the true screen and drifts out of sync with every other raw-px measurement here.
export const NOTIFICATION_SIDEBAR_WIDTH_PX = 1920 * 0.2
// The box's own left/right padding (12+20px) and the avatar column (its size + right margin) eat
// into the sidebar's width before text wrapping should kick in.
export const NOTIFICATION_TEXT_MAX_WIDTH_PX = NOTIFICATION_SIDEBAR_WIDTH_PX - 32 - (NOTIFICATION_AVATAR_SIZE_PX + NOTIFICATION_AVATAR_MARGIN_RIGHT_PX)
// Base unit for the spinner behind the Monster Collected toast's icon - box is 3x this, spinner
// itself is rendered at 4.5x (bigger than its box, so it overflows symmetrically behind the icon).
export const SPINNER_SIZE_PX = 80
// Checkpoint-select grid is just a UI layout choice, independent of any collection's texture grids.
export const CHECKPOINT_SELECT_COLS = 5
export const CHECKPOINT_SELECT_ROWS = Math.ceil(TOTAL_CHECKPOINTS / CHECKPOINT_SELECT_COLS)
// Each button's aspect ratio (width:height). Expressed in 'vw' - not px - since the grid's width
// is always CANVAS_MAIN_WIDTH_FRACTION of the screen (90% of that, divided into COLS buttons),
// so a button's on-screen width is a fixed fraction of viewport width regardless of canvas.height.
// Deriving the row height as that same fraction * 4/5 keeps the buttons 5:4 without ever reading
// canvas dimensions at runtime.
export const CHECKPOINT_SELECT_BUTTON_ASPECT = 4 / 5
export const CHECKPOINT_SELECT_CELL_WIDTH_VW = (CANVAS_MAIN_WIDTH_FRACTION * 100 * 0.9) / CHECKPOINT_SELECT_COLS
export const CHECKPOINT_SELECT_ROW_HEIGHT_VW = `${CHECKPOINT_SELECT_CELL_WIDTH_VW * CHECKPOINT_SELECT_BUTTON_ASPECT}vw`
// Buttons are 5:4 (wider than tall), but the lock artwork is square - sizing it off the button's
// width AND height (e.g. '60%'/'60%' of the cell) would stretch it to match the button's own 5:4
// shape. Deriving both dimensions from the same width-based vw value keeps it square instead.
export const CHECKPOINT_SELECT_LOCK_ICON_SIZE_VW = `${CHECKPOINT_SELECT_CELL_WIDTH_VW * 0.6}vw`
// TEST: same idea as the vw-derived values above (cell width also converted, not just row
// height/lock icon - a '%' cell width next to a raw-px row height would reintroduce the same
// square-vs-container mismatch fixed for score/timer), but computed as a function instead of a
// static constant: the frame's own padding (getFramePaddingPx(), mobile vs desktop) eats into
// canvas_main's width before the grid ever sees it, so the available width has to subtract that
// first - the old 'vw' formula never did, which is what caused the grid to overflow the frame.
export function getCheckpointSelectCellWidthPx(): number {
  const availableWidth = getCanvasMainWidthPx() - 2 * getFramePaddingPx()
  return (availableWidth * 0.9) / CHECKPOINT_SELECT_COLS
}

export function getCheckpointSelectRowHeightPx(): number {
  return getCheckpointSelectCellWidthPx() * CHECKPOINT_SELECT_BUTTON_ASPECT
}

export function getCheckpointSelectLockIconSizePx(): number {
  return getCheckpointSelectCellWidthPx() * 0.6
}

// TEST: same idea as the vw-derived approach above (every icon in a group ends up the same
// on-screen width, (frame content width * 0.95) / groupRowSize), but as raw px so the icon's
// width AND height both come from the same virtual-canvas-scaled system - a '%' width (the old
// per-icon `${100/rowSize}%`) next to a 'vw' height is exactly the mismatch fixed for score/timer,
// since 'vw' assumed canvas_main's real width still equals CANVAS_MAIN_WIDTH_FRACTION of the true
// screen, which stopped holding once canvas_main got anchored in raw px (see CANVAS_MAIN_WIDTH_PX).
// A rarity block's own width is now just rarity.rowSize * this icon size - no % chain needed.
export const CODEX_ICON_HEIGHT_TO_WIDTH_RATIO = 1.25
// Hard cap on icon width (so icon height, at the 1.25 ratio, never exceeds ~100px) - the 3 rows
// (Common/Rare/Exotic+Epic) plus their labels and the screen's own title/padding add up to more
// than the available body height on some aspect ratios (mobile in particular: canvas_main's
// height stays real/unscaled while every icon size here is virtual-scaled off width, so the two
// have no fixed relationship - width-based sizing alone can't guarantee it fits vertically).
export const CODEX_MAX_ICON_SIZE_PX = 80
export function getCodexIconSizePx(groupRowSize: number): number {
  const availableWidth = getCanvasMainWidthPx() - 2 * getFramePaddingPx()
  return Math.min((availableWidth * 0.95) / groupRowSize, CODEX_MAX_ICON_SIZE_PX)
}

// 1x -> 1.15x -> 1x breathing pulse for the Monster Collected toast's icon only (1s each leg, 2s
// full cycle) - same triangle-wave technique as getTimerColor/getPausedBlinkColor above.
// UiTransform has no scale prop, so this is applied via the icon's own width/height (see
// renderMonsterIcon) rather than a real transform.
export const MONSTER_PULSE_PERIOD = 2
export const MONSTER_PULSE_MAX_SCALE = 1.15

// Height (raw px, 1920x1080 virtual reference) of each cinema-style letterbox bar shown during the
// checkpoint-1 tutorial cinematic - see isTutorialCinematicActive() below.
export const TUTORIAL_BAR_HEIGHT_PX = 135 // 90 + 50%
