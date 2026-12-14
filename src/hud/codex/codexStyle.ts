import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import type { MonsterType } from '../../shared/combat'
import {
  BODY_PADDING_PX,
  CANVAS_MAIN_PADDING_PX,
  GAME_TEXT_LINE_HEIGHT_EM,
  HUD_PLATE_HEIGHT_PX,
  getFramePaddingPx,
  getViewportHeightPx,
  getVirtualWidthPx
} from '../layout'
import { isFullScreenWindowOpen } from '../visibility'

// Everything the Monster Codex (screens/CodexScreen.tsx and the components in this folder) is laid
// out and painted with: colours, sizes, gaps, and the placeholder art each icon uses for now. Swap
// an icon for its atlas sprite here (or in its component) and the layout doesn't move.

// Colours
export const CODEX_TEXT = Color4.fromHexString('#2c180b') // the parchment screens' brown text
export const CODEX_TEXT_SOFT = Color4.fromHexString('#2c180bb3')
export const CODEX_LINE = Color4.fromHexString('#2c180b40') // column divider, row rules, separators
export const CODEX_GOLD = Color4.fromHexString('#C99535')
export const CODEX_IVORY = Color4.fromHexString('#F6EBD2') // text on the collection ribbon
export const CODEX_THUMB_BACKGROUND = Color4.fromHexString('#2c180b1f') // a shade darker than the parchment
export const CODEX_DETAILS_BACKGROUND = Color4.fromHexString('#fff6e066') // a shade lighter than the parchment
export const CODEX_PROGRESS_TRACK = Color4.fromHexString('#2c180b33')
export const CODEX_PLAY_DISABLED = Color4.fromHexString('#8a7f72')

export const TYPE_COLORS: Record<MonsterType, Color4> = {
  Strength: Color4.fromHexString('#E65348'),
  Instinct: Color4.fromHexString('#F4BD32'),
  Focus: Color4.fromHexString('#469CE8')
}

export const CODEX_THUMB_BORDER = Color4.fromHexString('#938B80') // every thumbnail's inner frame

// Each collection's ribbon colour and emblem: a white silhouette of one of its monsters (its prize
// sheet cell's alpha, 96x120; Vegetables #16, Insects #7), until there is real emblem art. Keyed by CollectionConfig id.
export const COLLECTION_STYLES: Record<string, { color: Color4; emblem?: string }> = {
  prizes_01: { color: Color4.fromHexString('#A84E16'), emblem: 'assets/images/codex/emblem_prizes_01.png' }, // Vegetables: dark orange
  prizes_02: { color: Color4.fromHexString('#2F6B33'), emblem: 'assets/images/codex/emblem_prizes_02.png' } // Insects: dark green
}
export const DEFAULT_COLLECTION_STYLE: { color: Color4; emblem?: string } = { color: Color4.fromHexString('#5b3a1e') }

// Rows, in this order; each holds its type's monsters in slot order.
export const CODEX_TYPE_ORDER: MonsterType[] = ['Strength', 'Instinct', 'Focus']

// Fonts
export const CODEX_TITLE_FONT_PX = 42 // "Monster Codex", centred over both columns
export const CODEX_COLLECTION_NAME_FONT_PX = 36
export const CODEX_COLLECTION_COUNT_FONT_PX = 26
export const CODEX_ROW_FONT_PX = 22
export const CODEX_NAME_FONT_PX = 30
export const CODEX_INFO_FONT_PX = 22
export const CODEX_PLAY_FONT_PX = 24

// Sizes and gaps
export const CODEX_GRID_SHARE = 0.62 // of the window's inner width (right column); the details panel (left) takes the rest
export const CODEX_COLUMN_GAP_PX = 28 // each side of the divider
export const CODEX_DIVIDER_PX = 2
export const CODEX_BANNER_HEIGHT_PX = 72 // fits the 64px collection arrows
export const CODEX_RIBBON_HEIGHT_PX = 60 // the coloured strip between the arrows
export const CODEX_RIBBON_BORDER_PX = 2 // gold
export const CODEX_BANNER_ICON_PX = CODEX_RIBBON_HEIGHT_PX - 2 * CODEX_RIBBON_BORDER_PX // fills the ribbon inside its border
export const CODEX_RIBBON_RADIUS_PX = 4
export const CODEX_PROGRESS_HEIGHT_PX = 10
export const CODEX_POWER_BAR_HEIGHT_PX = 16 // the details panel's power bar
export const CODEX_POWER_SEGMENT_GAP_PX = 3
export const CODEX_ROW_HEADER_HEIGHT_PX = 32
export const CODEX_ROW_GAP_PX = 10 // under each type row
export const CODEX_TYPE_ICON_PX = 28
export const CODEX_THUMB_GAP_PX = 8
export const CODEX_THUMB_MAX_PX = 130
export const CODEX_THUMB_SELECTED_BORDER_PX = 3 // gold, outside
export const CODEX_THUMB_BORDER_PX = 3
export const CODEX_THUMB_RADIUS_PX = 10
export const CODEX_THUMB_PADDING_PX = 6
export const CODEX_DETAILS_PADDING_PX = 16
export const CODEX_PORTRAIT_MAX_HEIGHT_PX = 320
export const CODEX_PLAY_HEIGHT_PX = 56
export const CODEX_LOCK_ICON_PX = 30
export const CODEX_SPACING_PX = 6 // between lines in the details panel

// A prize sprite cell is 4:5 (5 columns x 4 rows of a square sheet).
export const PORTRAIT_ASPECT = 0.8

// The Codex is wider than canvas_main (the column every other window opens in): this much of the
// virtual width, up to a cap (desktop 1500). On mobile it takes the whole screen (hud/visibility.ts
// isFullScreenWindowOpen) but a thin margin top and bottom and a wider one on each side, kept clear
// for the client's own buttons (profile, emotes), which no scene can hide: 1188 wide.
const CODEX_SIDE_MARGIN_PX = 80
const CODEX_MAX_WIDTH_PX = 1500
export const CODEX_FULL_SCREEN_MARGIN_PX = 24
export const CODEX_FULL_SCREEN_SIDE_MARGIN_PX = 206
export function getCodexWidthPx(): number {
  if (isFullScreenWindowOpen()) return getVirtualWidthPx() - 2 * CODEX_FULL_SCREEN_SIDE_MARGIN_PX
  return Math.min(getVirtualWidthPx() - 2 * CODEX_SIDE_MARGIN_PX, CODEX_MAX_WIDTH_PX)
}

function getInnerWidthPx(): number {
  return getCodexWidthPx() - 2 * getFramePaddingPx()
}

// The collection grid, on the right (nearer the thumb that taps it on mobile).
export function getCodexGridWidthPx(): number {
  return getInnerWidthPx() * CODEX_GRID_SHARE - CODEX_COLUMN_GAP_PX - CODEX_DIVIDER_PX / 2
}

// The selected monster's details, on the left.
export function getCodexDetailsWidthPx(): number {
  return getInnerWidthPx() * (1 - CODEX_GRID_SHARE) - CODEX_COLUMN_GAP_PX - CODEX_DIVIDER_PX / 2
}

// The "Monster Codex" row over both columns. Taller than the part of the close (X) button that
// reaches into the content, so the X sits beside the title rather than over a column.
export function getCodexTitleRowHeightPx(): number {
  return CODEX_TITLE_FONT_PX * GAME_TEXT_LINE_HEIGHT_EM + 2 * CODEX_SPACING_PX
}

// Slack left under the window, so a header a few px taller than HUD_PLATE_HEIGHT_PX doesn't push it off.
const CODEX_HEIGHT_SAFETY_PX = 8

// The columns' height, without scrolling: the visible screen minus the HUD bar, canvas_main's and
// the body's padding (or, full screen, its margin), the frame's padding and the title row.
export function getCodexContentHeightPx(): number {
  const outside = isFullScreenWindowOpen()
    ? 2 * CODEX_FULL_SCREEN_MARGIN_PX
    : 2 * CANVAS_MAIN_PADDING_PX + HUD_PLATE_HEIGHT_PX + 2 * BODY_PADDING_PX
  return getViewportHeightPx() - outside - 2 * getFramePaddingPx() - getCodexTitleRowHeightPx() - CODEX_HEIGHT_SAFETY_PX
}

// One square thumbnail, outer border included: as big as lets the longest row (maxPerRow cards) fit
// the grid column, and the three rows fit under the banner, up to CODEX_THUMB_MAX_PX.
export function getCodexThumbSizePx(maxPerRow: number): number {
  const byWidth = (getCodexGridWidthPx() - (maxPerRow - 1) * CODEX_THUMB_GAP_PX) / maxPerRow
  const header = CODEX_BANNER_HEIGHT_PX + 2 * CODEX_SPACING_PX + CODEX_PROGRESS_HEIGHT_PX + 2 * CODEX_SPACING_PX
  const rows = CODEX_TYPE_ORDER.length
  const byHeight = (getCodexContentHeightPx() - header) / rows - CODEX_ROW_HEADER_HEIGHT_PX - CODEX_ROW_GAP_PX
  return Math.max(0, Math.min(byWidth, byHeight, CODEX_THUMB_MAX_PX))
}

// The details panel's big portrait height: what's left of the content height after the lines under
// it, within the panel's width (at the 4:5 cell ratio) and CODEX_PORTRAIT_MAX_HEIGHT_PX.
export function getCodexPortraitHeightPx(): number {
  const line = (fontPx: number) => fontPx * GAME_TEXT_LINE_HEIGHT_EM + CODEX_SPACING_PX
  const below =
    2 * CODEX_DETAILS_PADDING_PX +
    line(CODEX_NAME_FONT_PX) +
    3 * line(CODEX_INFO_FONT_PX) + // type, level / captures (or the two "not collected" lines)
    2 * CODEX_SPACING_PX + CODEX_DIVIDER_PX + // separator
    2 * line(CODEX_INFO_FONT_PX) + // strong / weak against
    CODEX_SPACING_PX * 2 + CODEX_PLAY_HEIGHT_PX +
    CODEX_SPACING_PX
  const byWidth = (getCodexDetailsWidthPx() - 2 * CODEX_DETAILS_PADDING_PX) / PORTRAIT_ASPECT
  return Math.max(0, Math.min(getCodexContentHeightPx() - below, byWidth, CODEX_PORTRAIT_MAX_HEIGHT_PX))
}

// Mobile's 720px-tall canvas leaves less room for the banner's big name.
export function getCodexCollectionNameFontPx(): number {
  return isMobile() ? CODEX_COLLECTION_NAME_FONT_PX * 0.85 : CODEX_COLLECTION_NAME_FONT_PX
}
