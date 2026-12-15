import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import { UiCanvasInformation, engine } from '@dcl/sdk/ecs'

// Game text (GameText.tsx, Germania One): a line's box height and an average character width, both
// as a share of the font size. Used to size each text's box, which a Label needs explicitly.
export const GAME_TEXT_LINE_HEIGHT_EM = 1.2
export const GAME_TEXT_CHAR_WIDTH_EM = 0.5
// Chinese, Japanese and Korean characters: each about 1 em wide, in any font.
export const WIDE_CHAR = /[\u1100-\u11ff\u2e80-\ud7af\uf900-\ufaff\uff00-\uff60]/
// Screen title ("Select checkpoint", "Monster Codex", "Leaderboard"): matched to a 28px/1080px
// desktop look (x1.2), as raw px at the 1920x1080 virtual reference - scaled by
// virtualWidth/virtualHeight instead of the old 'vh' + manual isMobile() boost (no longer needed;
// the virtual-canvas scale factor already accounts for device screen size on its own).
export const SCREEN_TITLE_FONT_SIZE_PX = 28 * 1.2
// Screen subtitle ("Best Time", "No scores yet"): 60% of the screen title size.
export const SCREEN_SUBTITLE_FONT_SIZE_PX = SCREEN_TITLE_FONT_SIZE_PX * 0.6
// Profile picture (face256/face128 from the Decentraland lambdas profile, see
// leaderboardProfileCache.ts) - falls back to a solid gray circle while it's loading or if the
// fetch failed. The notification feed's is twice this.
export const LEADERBOARD_AVATAR_SIZE_PX = 42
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
// The virtual canvas every raw px value is laid out against. We pass 1920x1080 to setUiRenderer,
// but on mobile the SDK (7.26+) replaces any 16:9 size with 1600x720 - see @dcl/react-ecs
// system.js resolveVirtualSize().
export function getVirtualWidthPx(): number {
  return isMobile() ? 1600 : 1920
}
// canvas_main (the central column every window opens in) is 45% of the virtual width, like
// claim-bite's, but never narrower than CANVAS_MAIN_MIN_WIDTH_PX: on mobile 45% of 1600 would be
// 720, which squeezes the windows' rows. Desktop: 864. Mobile: 760 (it was 768 before V2).
// Raw px rather than '%' on purpose: '%' resolves against the real screen and skips the virtual
// scale factor, so it drifts from every raw-px size inside the column.
const CANVAS_MAIN_WIDTH_FRACTION = 0.45
const CANVAS_MAIN_MIN_WIDTH_PX = 760
export function getCanvasMainWidthPx(): number {
  return Math.max(CANVAS_MAIN_WIDTH_FRACTION * getVirtualWidthPx(), CANVAS_MAIN_MIN_WIDTH_PX)
}
// canvas_main's top/bottom padding and body's top/bottom padding, raw px on the virtual canvas.
export const CANVAS_MAIN_PADDING_PX = 11
export const BODY_PADDING_PX = 22

// The UI's accent colour, from the corner panel's border on: a warm amber that sits well on the
// browns of the wood and the parchment.
export const ACCENT_COLOR = Color4.fromHexString('#F2B33D')

// Corner navigation (CornerNav.tsx): a row of icons with a label under each in the screen's
// top-right corner, side by side with no gap, on one panel as tall as the HUD bar (90% black,
// accent border). Each slot is a bit wider than its label so "Challenges" fits.
export const CORNER_BUTTON_SLOT_WIDTH_PX = 104
export const CORNER_BUTTON_ICON_SIZE_PX = 46
// The HUD bar's section title size (HUD_SECTION_TITLE_FONT_SIZE_PX).
export const CORNER_BUTTON_LABEL_FONT_SIZE_PX = 20
export const CORNER_BUTTON_LABEL_GAP_PX = 0
// The label's box is 1.2 lines tall (GameText): 46 + 0 + 24 = 70, inside the 78px panel.
export const CORNER_BUTTON_HEIGHT_PX = CORNER_BUTTON_ICON_SIZE_PX + CORNER_BUTTON_LABEL_GAP_PX + CORNER_BUTTON_LABEL_FONT_SIZE_PX * 1.2
export const CORNER_BUTTON_GAP_PX = 0
// Between the corner row and the notification feed under it.
export const NOTIFICATION_FEED_GAP_PX = 8
// The corner panel's padding left and right of the buttons.
export const CORNER_PANEL_PADDING_PX = 8
// The look the HUD bar and the corner panel share: dark brown, a cream edge, the same corners. Both
// hang from the screen's top edge (CORNER_BUTTON_TOP_PX 0), so only their bottom corners are round,
// and share a height (HUD_PLATE_HEIGHT_PX).
export const HUD_PANEL_BACKGROUND = Color4.fromHexString('#2A1A0F')
export const HUD_PANEL_BORDER_COLOR = Color4.fromHexString('#F5BE80')
export const HUD_PANEL_BORDER_PX = 3
export const HUD_PANEL_RADIUS_PX = 24
// No edge along the screen's top edge.
export const HUD_PANEL_BORDERS = { top: 0, left: HUD_PANEL_BORDER_PX, right: HUD_PANEL_BORDER_PX, bottom: HUD_PANEL_BORDER_PX }
export const HUD_PANEL_CORNERS = { topLeft: 0, topRight: 0, bottomLeft: HUD_PANEL_RADIUS_PX, bottomRight: HUD_PANEL_RADIUS_PX }
// The lock drawn over an icon whose screen isn't built yet.
export const CORNER_BUTTON_LOCK_SIZE_PX = 26

// Top HUD bar (Header.tsx): one wooden plank, centred at the top of the column, split into sections
// by thin gold lines. Exploring: Memory | Battle | collection. On a board: Memory | timer | boards.
export const HUD_PLATE_HEIGHT_PX = 84 // the bar, the corner panel and the music circle
// Stat sections: icon, then a title over a value (the value at STAT_FONT_SIZE_PX). Widths fit the
// longest value each shows ("99.999", "Lv 20/20" under "Vegetables") with some air.
export const HUD_MEMORY_SECTION_WIDTH_PX = 220
export const HUD_BATTLE_SECTION_WIDTH_PX = 180
export const HUD_COLLECTION_SECTION_WIDTH_PX = 260
export const HUD_SECTION_TITLE_FONT_SIZE_PX = 20
export const HUD_SECTION_ICON_GAP_PX = 12
// The hourglass is drawn taller than the Memory cards: under STAT_ICON_SIZE_PX to look as big.
export const HUD_TIMER_ICON_SIZE_PX = 42
export const HUD_DIVIDER_WIDTH_PX = 2
export const HUD_DIVIDER_HEIGHT_PX = 48
export const HUD_DIVIDER_COLOR = Color4.fromHexString('#C99535') // the Codex's gold
export const HUD_BOARDS_PLATE_WIDTH_PX = 200
// Gaps between the music toggle and the bar's left edge, and between the buttons there.
export const HUD_MUSIC_BUTTON_BAR_GAP_PX = 30
export const HUD_MUSIC_BUTTON_GAP_PX = 12
export const HUD_MUSIC_BUTTON_SIZE_PX = HUD_PLATE_HEIGHT_PX * 0.85 // the circle, 15% shorter than the bar
export const HUD_MUSIC_ICON_SIZE_PX = 51 // the note inside the music circle
// Distance from the screen's right edge to the corner row and the notification feed; more on mobile.
export function getScreenRightMarginPx(): number {
  return isMobile() ? 32 : 16
}

// Board 1/2/3 pips in the HUD bar's boards plate (Header.tsx), while playing a level's 3 boards.
export const BOARD_PROGRESS_PIP_GAP_PX = 12
// A dark circle for a board not reached yet, so the three read as slots before they fill green.
// Also needed because the background has to be overwritten rather than omitted - see the pip's
// uiBackground for why.
export const BOARD_PROGRESS_PIP_EMPTY_COLOR = Color4.create(0, 0, 0, 0.35)
// Their edge: the filled circle's green.
export const BOARD_PROGRESS_PIP_EMPTY_BORDER_COLOR = Color4.fromHexString('#2A9600')
export const BOARD_PROGRESS_PIP_EMPTY_BORDER_PX = 3
// Raw px on the 1920x1080 virtual canvas, deliberately NOT vh: the pip number uses
// BOARD_PROGRESS_FONT_SIZE, which is virtual-canvas px, so a vh-sized circle drifted out of
// proportion with the digit inside it on any screen whose height ratio differs from desktop's -
// on mobile the circle shrank while the number kept its size. Same unit for both now.
export const BOARD_PROGRESS_PIP_SIZE_PX = 37
// Shared by the "Board progression:" label and the pip numbers, which used to be 20 and 31.5.
export const BOARD_PROGRESS_FONT_SIZE = 22
// Height of the visible screen in virtual px. The renderer scales the virtual canvas to fit inside
// the real one (scale = min(canvasW / virtualW, canvasH / virtualH), see @dcl/react-ecs
// system.js), so a screen taller than the virtual aspect shows more than getVirtualHeightPx().
// Falls back to the virtual height until the explorer reports its canvas.
export function getVirtualHeightPx(): number {
  return isMobile() ? 720 : 1080
}
export function getViewportHeightPx(): number {
  const canvas = UiCanvasInformation.getOrNull(engine.RootEntity)
  if (!canvas || canvas.width <= 0 || canvas.height <= 0) return getVirtualHeightPx()
  const scale = Math.min(canvas.width / getVirtualWidthPx(), canvas.height / getVirtualHeightPx())
  return canvas.height / scale
}

// The board's two plates (BoardScreen.tsx): the title hanging over the window's top edge, sticking out
// titleRise above it, and "Mismatches | Best Time" right under the window. Heights follow the images.
// On mobile the title stays within the body's padding, to leave the height to the cards.
export function getBoardPlates() {
  return isMobile()
    ? { titleWidth: 500, titleHeight: 67, titleRise: 18, titleFont: 34, statsWidth: 600, statsHeight: 64, statsFont: 24 }
    : { titleWidth: 550, titleHeight: 73, titleRise: 44, titleFont: 38, statsWidth: 690, statsHeight: 73, statsFont: 27 }
}
// Room over the window for the part of the title the body's padding doesn't hold.
export function getBoardTopMarginPx(): number {
  return Math.max(0, getBoardPlates().titleRise - BODY_PADDING_PX)
}
// How far the title reaches into the window's content: the grid's top margin.
export function getBoardTitleOverlapPx(): number {
  const { titleHeight, titleRise } = getBoardPlates()
  return Math.max(0, titleHeight - titleRise - getFramePaddingPx())
}

// Share of the board window's inner width the grid may take.
export const BOARD_GRID_WIDTH_FRACTION = 0.965
// Space between cards, as a share of a grid cell.
export const BOARD_CARD_GAP_FRACTION = 0.04
// The board's X sticks out of the window's corner, so it doesn't cover the last card.
export const BOARD_CLOSE_INSET_PX = -16

// Everything stacked above and below the grid on the board screen, top to bottom: canvas_main's
// padding, the HUD bar, body padding, the title plate, the window's frame padding, and the stats
// plate under the window.
function getBoardChromeHeightPx(): number {
  return (
    2 * CANVAS_MAIN_PADDING_PX +
    HUD_PLATE_HEIGHT_PX +
    2 * BODY_PADDING_PX +
    2 * getFramePaddingPx() +
    getBoardTopMarginPx() +
    getBoardTitleOverlapPx() +
    getBoardPlates().statsHeight
  )
}

// Square card size: as wide as BOARD_GRID_WIDTH_FRACTION of the window allows, but never so big
// that `rows` cards stop fitting in the height left under the chrome. Both sides are virtual px, so
// this holds on any screen aspect (it replaces the old mobile-only 0.7 width fraction for 4x4s).
export function getBoardCellSizePx(cols: number, rows: number): number {
  const byWidth = ((getCanvasMainWidthPx() - 2 * getFramePaddingPx()) * BOARD_GRID_WIDTH_FRACTION) / cols
  const byHeight = (getViewportHeightPx() - getBoardChromeHeightPx()) / rows
  return Math.max(0, Math.min(byWidth, byHeight))
}
// The grid is exactly as wide as its cards, so a height-limited board stays centred instead of
// leaving a gap on the right.
export function getBoardGridWidthPx(cols: number, rows: number): number {
  return getBoardCellSizePx(cols, rows) * cols
}
// Close (X) and music toggle buttons, square, raw px on the virtual canvas.
export const CLOSE_BUTTON_SIZE_PX = 76.8
// Gap between a window's top-right corner and its close (X) button, on both axes. Every window
// uses this one value (see Window.tsx); the board used to sit its X at 10.8/7.68 and the rest at 8/8.
export const WINDOW_CLOSE_INSET_PX = 8
// Where the content starts in a window headed by a title plank (Window.tsx renderTitlePlank): under the
// part of the close (X) button that reaches into it, which clears the plank too.
export function getPlankContentTopPx(): number {
  return WINDOW_CLOSE_INSET_PX + CLOSE_BUTTON_SIZE_PX - getFramePaddingPx() + 4
}
// A window over the whole screen (mobile, hud/visibility.ts isFullScreenWindowOpen): a thin margin top
// and bottom and a wider one on each side, kept clear for the client's own buttons (profile, emotes),
// which no scene can hide: 1188 wide.
export const FULL_SCREEN_MARGIN_PX = 24
const FULL_SCREEN_SIDE_MARGIN_PX = 206
export function getFullScreenWidthPx(): number {
  return getVirtualWidthPx() - 2 * FULL_SCREEN_SIDE_MARGIN_PX
}
// Slack left under the content, so it never pushes the window off the screen.
export const WINDOW_HEIGHT_SAFETY_PX = 8
// The height left for its content under the title plank: 533 on a 720 screen, more on a taller one.
export function getFullScreenContentHeightPx(): number {
  return getViewportHeightPx() - 2 * FULL_SCREEN_MARGIN_PX - 2 * getFramePaddingPx() - getPlankContentTopPx() - WINDOW_HEIGHT_SAFETY_PX
}
// HUD bar stat plates (score, timer, progress): width, icon and number size, raw px.
export const HEADER_LEFT_BOX_WIDTH_PX = 221
export const STAT_ICON_SIZE_PX = 51
// The HUD bar's values and the timer/"Paused" text. Title (HUD_SECTION_TITLE_FONT_SIZE_PX) over value
// fits the bar inside its border.
export const STAT_FONT_SIZE_PX = 32
export const HEADER_LEFT_BOX_PADDING_PX = 22

// Corner row top: flush with the screen's top edge, like the HUD bar.
export const CORNER_BUTTON_TOP_PX = 0
// The notification feed starts under the corner panel (as tall as the HUD bar), one gap below it.
export const NOTIFICATION_FEED_TOP_PX = CORNER_BUTTON_TOP_PX + HUD_PLATE_HEIGHT_PX + NOTIFICATION_FEED_GAP_PX

// Collect button (CollectButton.tsx): the game's main call to action, centred at the bottom of the
// body while no window is open. The context (collection, level, progress) is in the HUD bar above, so
// the button only says COLLECT.
export const COLLECT_BUTTON_WIDTH_PX = 400
export const COLLECT_BUTTON_HEIGHT_PX = 114
export const COLLECT_BUTTON_FONT_SIZE_PX = 56
export const COLLECT_BUTTON_ICON_SIZE_PX = 72
// The call-to-action look, shared with the fight's own Fight! (FightHand.tsx) and
// the Codex's play button (MonsterDetails.tsx): flat amber, a pale gold
// edge, brown text; Collect also has round corners and a soft shadow.
export const CTA_COLOR = Color4.fromHexString('#FDAC28')
export const CTA_BORDER_COLOR = Color4.fromHexString('#FEDB8F')
export const CTA_BORDER_PX = 4
// The main button when it reads FIGHT: red-orange with ivory text, so the change from COLLECT stands out.
export const FIGHT_BUTTON_COLOR = Color4.fromHexString('#EB4F14')
export const FIGHT_BUTTON_BORDER_COLOR = Color4.fromHexString('#FFB083')
export const FIGHT_SPINNER_COLOR = Color4.fromHexString('#FF6B2C') // its spinner, instead of the yellow one
export const COLLECT_BUTTON_RADIUS_PX = 26
export const COLLECT_BUTTON_SHADOW_COLOR = Color4.create(0, 0, 0, 0.16) // three layers deep

// Loading-style spinner behind the Play button (see showingPlayButtonSpinner) - same renderSpinner
// used by the Monster Collected toast, scaled off the button's own size.
export const PLAY_SPINNER_SCALE = 2

// Button group scale (1x -> 1.1x -> 1x), easeOutBack / easeInBack. UiTransform has no scale prop, so
// scale is faked by animating the group's own box width/height - the outer anchor stays fixed at the
// button's base position/size, and the pulse is applied to a nested wrapper centered on that same
// point (top/left 50% + negative margin), so it grows/shrinks symmetrically in place rather than
// drifting.
export const PLAY_PULSE_PERIOD = 4 // 2s growing + 2s shrinking
// Half the pre-V2 pulse (1.2): the larger Collect button read as too jumpy. The easeOutBack /
// easeInBack overshoot carries the peak ~27% past this, to about 1.13x.
export const PLAY_BUTTON_PULSE_MAX_SCALE = 1.1

export const PLAY_BUTTON_BOTTOM_PERCENT_MOBILE = 8
export const PLAY_BUTTON_BOTTOM_PERCENT_DESKTOP = 8

export function getPlayButtonBottomPercent(): `${number}%` {
  return `${isMobile() ? PLAY_BUTTON_BOTTOM_PERCENT_MOBILE : PLAY_BUTTON_BOTTOM_PERCENT_DESKTOP}%`
}

// Centers the Collect button horizontally within the body (which has no left/right padding of its
// own, so its content width is exactly canvas_main's width) - raw px, like the button's own size.
export function getCollectButtonLeftPx(): number {
  return (getCanvasMainWidthPx() - COLLECT_BUTTON_WIDTH_PX) / 2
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
// Match popup over the board (BoardScreen renderMatchPopup): "+N", and DOUBLE! / COMBO! under it. Smaller
// on mobile, where the board is. The gold ring spreads RING_PX out of it.
export function getMatchPopupSizes() {
  return isMobile() ? { pointsFontPx: 44, streakFontPx: 26 } : { pointsFontPx: 62, streakFontPx: 35 }
}
export const MATCH_POPUP_EDGE_PX = 3
export const MATCH_POPUP_RING_PX = 33
export const MATCH_POPUP_RISE_PX = 48
// The small dark boxes with a thin gold edge (hints, toasts).
export const MATCH_POPUP_RADIUS_PX = 8
export const MATCH_POPUP_BORDER_PX = 1
export const MATCH_POPUP_BACKGROUND = Color4.fromHexString('#1C1714D1') // claim-bite: #1C1714 at 82%
export const MATCH_POPUP_BORDER_COLOR = Color4.fromHexString('#C99535')
// Level complete panel (screens/LevelCompletePanel.tsx): it waits for the board's last match flash,
// then reveals one part of the score every STEP seconds, each counting up over COUNT seconds.
export const LEVEL_COMPLETE_STEP = 0.35
// Mission toast during the monster chase (WinToast): one pip per chance (lit = still left) and a
// bar emptying with the current hop's time.
export const CHASE_PIP_SIZE_PX = 18
export const CHASE_PIP_GAP_PX = 8
export const CHASE_HOP_BAR_WIDTH_PX = 260
export const CHASE_HOP_BAR_HEIGHT_PX = 8
export const LEVEL_COMPLETE_COUNT = 0.4

// Per-card feedback on the board (anim.ts getCardFeedback). A matched pair pops (grows and settles
// back) inside a thick bright-green frame that holds, then shrinks away; a wrong pair gets a red
// frame (kept while the cards stay face up) and a short sideways shake. Drawn as size, border
// width/colour and a relative offset, which all work on mobile (unlike tinting a texture with
// uiBackground.color).
export const CARD_FEEDBACK_BORDER_PX = 6
// Seconds a board card takes to turn over, either way. The match / mismatch effects wait for it.
export const CARD_FLIP_DURATION = 0.25
export const CARD_MATCH_BORDER_PX = 12
export const CARD_MATCH_FLASH_DURATION = 0.9 // seconds from the pair's second tap: its flip, then the match effect
export const CARD_MATCH_BORDER_HOLD = 0.35 // seconds the green frame stays at full width
export const CARD_MATCH_POP_DURATION = 0.45 // seconds to grow and settle back
export const CARD_MATCH_POP_SCALE = 1.22 // peak size, as a multiple of the card
export const CARD_MATCH_COLOR = Color4.fromHexString('#66ff33')
export const CARD_MISMATCH_COLOR = Color4.fromHexString('#e53935')
export const CARD_MISMATCH_SHAKE_DURATION = 0.35 // seconds
export const CARD_MISMATCH_SHAKE_PX = 8
export const CARD_MISMATCH_SHAKE_OSCILLATIONS = 3

// Timer text: below this many seconds remaining, it blinks white <-> red (ping-pong) instead of
// staying solid white.
export const TIMER_LOW_TIME_THRESHOLD = 10
export const TIMER_BLINK_PERIOD = 0.5 // seconds for a full white -> red -> white cycle
// In those last seconds the number also beats once per second: it jumps to this size the moment it
// ticks down and shrinks back over the second (anim.ts getTimerScale).
export const TIMER_BEAT_MAX_SCALE = 1.4
// Time-left bar over the timer number (Header.tsx TimerBar).
export const TIMER_BAR_WIDTH_PX = 110
export const TIMER_BAR_HEIGHT_PX = 8
export const TIMER_BAR_TRACK_COLOR = Color4.create(0, 0, 0, 0.6)
export const TIMER_BAR_FILL_COLOR = Color4.fromHexString('#66ff33')
export const TIMER_BAR_LOW_COLOR = Color4.fromHexString('#e53935')

// The score plate counts up to a new total instead of jumping: each frame it closes this share of
// the gap per second (so ~1s for any win), at least 1 point per frame.
export const SCORE_COUNT_RATE = 4

// "Paused" text (shown instead of the timer while a board is left open behind checkpoint
// select/codex/leaderboard): fades in and out via alpha, same ping-pong technique as the timer.
export const PAUSED_BLINK_PERIOD = 0.8 // seconds for a full opaque -> faded -> opaque cycle

// Pre-board countdown: "3, 2, 1", one second each. Each number pops in like the fight result's title,
// and a gold ring spreads out of the circle up to COUNTDOWN_RING_SCALE times its size, fading.
export const COUNTDOWN_STEP_DURATION = 1
export const COUNTDOWN_FONT_SIZE_PX = 120
export const COUNTDOWN_CIRCLE_SIZE_PX = 190
export const COUNTDOWN_RING_SCALE = 1.45
// Notification slide-in: starts this far below its resting position and slides up over this long.
// Raw px (was 10vh / 1.5vh, i.e. 108 / 16 px on desktop).
export const NOTIFICATION_SLIDE_DURATION = 0.5
export const NOTIFICATION_SLIDE_DISTANCE_PX = 108
// Vertical gap between stacked notifications (all but the topmost/oldest one).
export const NOTIFICATION_STACK_GAP_PX = 8
export const NOTIFICATION_HEIGHT_PX = 76
export const NOTIFICATION_PADDING_PX = 12 // left and right
export const NOTIFICATION_AVATAR_SIZE_PX = 56
export const NOTIFICATION_ICON_SIZE_PX = 32 // the event's, at the right end
export const NOTIFICATION_NAME_FONT_SIZE_PX = 21
export const NOTIFICATION_ACTION_FONT_SIZE_PX = 16
export const NOTIFICATION_GAP_PX = 9 // between the avatar, the texts and the icon
// The feed's width: claim-bite's right-edge card column (five 64px corner buttons + four gaps).
export const NOTIFICATION_SIDEBAR_WIDTH_PX = 352
// What's left for the texts: longer ones are cut (fitGameText).
export const NOTIFICATION_TEXT_WIDTH_PX = NOTIFICATION_SIDEBAR_WIDTH_PX - 2 * (NOTIFICATION_PADDING_PX + NOTIFICATION_GAP_PX) - NOTIFICATION_AVATAR_SIZE_PX - NOTIFICATION_ICON_SIZE_PX
// Base unit for the spinner behind the Monster Collected toast's icon - box is 3x this, spinner
// itself is rendered at 4.5x (bigger than its box, so it overflows symmetrically behind the icon).
export const SPINNER_SIZE_PX = 80
// The arrows (components.tsx renderArrow).
export const SELECTOR_ARROW_SIZE_PX = 64
export const SELECTOR_ARROW_FONT_SIZE_PX = 72
// The dark badges over a monster card's portrait (MonsterCard.tsx).
export const SELECTOR_BADGE_COLOR = Color4.fromHexString('#2c180bd9')

// The monster card's corner badges (MonsterCard.tsx) as a share of the card's width, with a floor so
// small cards stay readable. The Codex's own sizes are in codex/codexStyle.ts.
export const MONSTER_CARD_BADGE_FONT_RATIO = 0.24
export const MONSTER_CARD_MIN_BADGE_FONT_PX = 16
export const BATTLE_BUTTON_FONT_SIZE_PX = 26
// Count bubble on a corner button's icon (Battle: defences not seen yet).
export const CORNER_BUTTON_BADGE_SIZE_PX = 26
export const CORNER_BUTTON_BADGE_COLOR = Color4.fromHexString('#be1e1e')
// The fight HUD at the top (FightHud), in place of the score / collection bar.
export const FIGHT_HUD_CARD_WIDTH_PX = 60
// 672 is the widest that clears the corner panel on mobile (it starts 344px right of the centre).
export const FIGHT_HUD_WIDTH_PX = 672
export const FIGHT_HUD_BAR_HEIGHT_PX = 60
export const FIGHT_HUD_FACE_SIZE_PX = 68
// A live fight's round is played out (the clash) over the fight table (game/tableFightView.ts) and
// right of the player (FightClash.tsx) at once, in seconds from the server's answer: the
// player's card and the rival's come up, they rush
// at each other at HIT and crash RUSH later: the winner slides to the middle (SETTLE) while the loser
// is knocked off, falling and spinning out of sight (FALL; on a draw both bounce back), the winner
// grows at RESULT, and at DURATION the clash clears and the round turns over in both fight HUDs
// (3D top row, FightHud).
export const CLASH_HIT_S = 0.9
export const CLASH_RUSH_S = 0.18
export const CLASH_SETTLE_S = 0.25
export const CLASH_FALL_S = 1
export const CLASH_RESULT_S = 1.4
export const TABLE_CLASH_DURATION_S = 3.8
// From the screen's centre, where the player stands, to the left edge of the panels that open on its right
// (RivalsPanel, FightClash, FightResultPanel): half the avatar's width and some air.
export function getPlayerClearancePx(): number {
  return isMobile() ? 110 : 140
}
// Fight animations (BattleFight.tsx): each card turns over by squashing to nothing and back
// (FLIP seconds), then the match-up's winner pops (grows to POP_SCALE and settles) while the loser
// shakes sideways, and the final title pops in from RESULT_POP_SCALE.
export const BATTLE_FLIP_DURATION = 0.3
export const BATTLE_POP_DURATION = 0.45
export const BATTLE_POP_SCALE = 1.15
export const BATTLE_SHAKE_DURATION = 0.4
export const BATTLE_SHAKE_PX = 10
export const BATTLE_SHAKE_OSCILLATIONS = 3
// Anticipation: a face-down card trembles before it turns over, growing up to this many px, at this
// many shakes per second.
export const BATTLE_TREMBLE_PX = 5
export const BATTLE_TREMBLE_HZ = 14
export const BATTLE_RESULT_POP_DURATION = 0.35
export const BATTLE_RESULT_POP_SCALE = 1.5

// 1x -> 1.15x -> 1x breathing pulse for the Monster Collected toast's icon only (1s each leg, 2s
// full cycle) - same triangle-wave technique as getTimerColor/getPausedBlinkColor above.
// UiTransform has no scale prop, so this is applied via the icon's own width/height (see
// renderMonsterIcon) rather than a real transform.
export const MONSTER_PULSE_PERIOD = 2
export const MONSTER_PULSE_MAX_SCALE = 1.15

// Height (raw px, 1920x1080 virtual reference) of each cinema-style letterbox bar shown during the
// first-monster tutorial cinematic - see isTutorialCinematicActive() below.
export const TUTORIAL_BAR_HEIGHT_PX = 135 // 90 + 50%
