import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import type { MonsterType } from '../../shared/combat'
import {
  BODY_PADDING_PX,
  CANVAS_MAIN_PADDING_PX,
  CLOSE_BUTTON_SIZE_PX,
  WINDOW_CLOSE_INSET_PX,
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
export const CODEX_THUMB_BACKGROUND = Color4.fromHexString('#2c180b1f') // a shade darker than the parchment
export const CODEX_DETAILS_BACKGROUND = Color4.fromHexString('#fff6e066') // a shade lighter than the parchment
export const CODEX_PROGRESS_TRACK = Color4.fromHexString('#2c180b33')
export const CODEX_PLAY_DISABLED = Color4.fromHexString('#8a7f72')

export const TYPE_COLORS: Record<MonsterType, Color4> = {
  Strength: Color4.fromHexString('#E65348'),
  Instinct: Color4.fromHexString('#F4BD32'),
  Focus: Color4.fromHexString('#469CE8')
}

// Keyed by the rarity labels collections declare (game/collections.ts).
export const RARITY_COLORS: Record<string, Color4> = {
  Common: Color4.fromHexString('#938B80'),
  Rare: Color4.fromHexString('#398DE5'),
  Exotic: Color4.fromHexString('#A44CDB'),
  Epic: Color4.fromHexString('#E9AC28')
}

// Each collection's banner colour, and the monster (its index in the collection) whose portrait
// stands in for the collection's emblem until there is one. Keyed by CollectionConfig id.
export const COLLECTION_STYLES: Record<string, { color: Color4; iconIndex: number }> = {
  prizes_01: { color: Color4.fromHexString('#A84E16'), iconIndex: 0 }, // Vegetables: dark orange
  prizes_02: { color: Color4.fromHexString('#2F6B33'), iconIndex: 0 } // Insects: dark green
}
export const DEFAULT_COLLECTION_STYLE = { color: Color4.fromHexString('#5b3a1e'), iconIndex: 0 }

// Rows, in this order; each holds its type's monsters in slot order.
export const CODEX_TYPE_ORDER: MonsterType[] = ['Strength', 'Instinct', 'Focus']

// Fonts
export const CODEX_TITLE_FONT_PX = 30 // "Monster Codex", over the banner (the collection name stays bigger)
export const CODEX_COLLECTION_NAME_FONT_PX = 36
export const CODEX_COLLECTION_COUNT_FONT_PX = 26
export const CODEX_ROW_FONT_PX = 22
export const CODEX_NAME_FONT_PX = 30
export const CODEX_INFO_FONT_PX = 22
export const CODEX_PLAY_FONT_PX = 24

// Sizes and gaps
export const CODEX_LEFT_SHARE = 0.62 // of the window's inner width; the details panel takes the rest
export const CODEX_COLUMN_GAP_PX = 28 // each side of the divider
export const CODEX_DIVIDER_PX = 2
export const CODEX_BANNER_HEIGHT_PX = 72 // fits the 64px collection arrows inside its border
export const CODEX_BANNER_ICON_PX = 48
export const CODEX_BANNER_BORDER_PX = 3
export const CODEX_PROGRESS_HEIGHT_PX = 10
export const CODEX_ROW_HEADER_HEIGHT_PX = 32
export const CODEX_ROW_GAP_PX = 10 // under each type row
export const CODEX_TYPE_ICON_PX = 28
export const CODEX_RARITY_ICON_PX = 16
export const CODEX_THUMB_GAP_PX = 8
export const CODEX_THUMB_MAX_PX = 130
export const CODEX_THUMB_SELECTED_BORDER_PX = 3 // gold, outside
export const CODEX_THUMB_RARITY_BORDER_PX = 3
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

export function getCodexLeftWidthPx(): number {
  return getInnerWidthPx() * CODEX_LEFT_SHARE - CODEX_COLUMN_GAP_PX - CODEX_DIVIDER_PX / 2
}

export function getCodexRightWidthPx(): number {
  return getInnerWidthPx() * (1 - CODEX_LEFT_SHARE) - CODEX_COLUMN_GAP_PX - CODEX_DIVIDER_PX / 2
}

// Slack left under the window, so a header a few px taller than HUD_PLATE_HEIGHT_PX doesn't push it off.
const CODEX_HEIGHT_SAFETY_PX = 8

// The height the window's content can take without scrolling: the visible screen minus the HUD
// bar, canvas_main's and the body's padding and the frame's - or, full screen, minus its margin.
export function getCodexContentHeightPx(): number {
  if (isFullScreenWindowOpen()) return getViewportHeightPx() - 2 * CODEX_FULL_SCREEN_MARGIN_PX - 2 * getFramePaddingPx() - CODEX_HEIGHT_SAFETY_PX
  return getViewportHeightPx() - 2 * CANVAS_MAIN_PADDING_PX - HUD_PLATE_HEIGHT_PX - 2 * BODY_PADDING_PX - 2 * getFramePaddingPx() - CODEX_HEIGHT_SAFETY_PX
}

// One square thumbnail, outer border included: as big as lets the longest row (maxPerRow cards) fit
// the left column, and the three rows fit under the header, up to CODEX_THUMB_MAX_PX.
export function getCodexThumbSizePx(maxPerRow: number): number {
  const byWidth = (getCodexLeftWidthPx() - (maxPerRow - 1) * CODEX_THUMB_GAP_PX) / maxPerRow
  const header =
    CODEX_TITLE_FONT_PX * GAME_TEXT_LINE_HEIGHT_EM + CODEX_SPACING_PX + CODEX_BANNER_HEIGHT_PX + 2 * CODEX_SPACING_PX + CODEX_PROGRESS_HEIGHT_PX + 2 * CODEX_SPACING_PX
  const rows = CODEX_TYPE_ORDER.length
  const byHeight = (getCodexContentHeightPx() - header) / rows - CODEX_ROW_HEADER_HEIGHT_PX - CODEX_ROW_GAP_PX
  return Math.max(0, Math.min(byWidth, byHeight, CODEX_THUMB_MAX_PX))
}

// The details panel starts this far down, clear of the window's close (X) button over its corner.
export function getCodexDetailsTopPx(): number {
  return Math.max(0, CLOSE_BUTTON_SIZE_PX + WINDOW_CLOSE_INSET_PX - getFramePaddingPx())
}

// The details panel's big portrait height: what's left of the content height after the lines under
// it, within the panel's width (at the 4:5 cell ratio) and CODEX_PORTRAIT_MAX_HEIGHT_PX.
export function getCodexPortraitHeightPx(): number {
  const line = (fontPx: number) => fontPx * GAME_TEXT_LINE_HEIGHT_EM + CODEX_SPACING_PX
  const below =
    getCodexDetailsTopPx() +
    2 * CODEX_DETAILS_PADDING_PX +
    line(CODEX_NAME_FONT_PX) +
    3 * line(CODEX_INFO_FONT_PX) + // type | rarity, level / captures (or the two "not collected" lines)
    2 * CODEX_SPACING_PX + CODEX_DIVIDER_PX + // separator
    2 * line(CODEX_INFO_FONT_PX) + // strong / weak against
    CODEX_SPACING_PX * 2 + CODEX_PLAY_HEIGHT_PX +
    CODEX_SPACING_PX
  const byWidth = (getCodexRightWidthPx() - 2 * CODEX_DETAILS_PADDING_PX) / PORTRAIT_ASPECT
  return Math.max(0, Math.min(getCodexContentHeightPx() - below, byWidth, CODEX_PORTRAIT_MAX_HEIGHT_PX))
}

// Mobile's 720px-tall canvas leaves less room for the banner's big name.
export function getCodexCollectionNameFontPx(): number {
  return isMobile() ? CODEX_COLLECTION_NAME_FONT_PX * 0.85 : CODEX_COLLECTION_NAME_FONT_PX
}
