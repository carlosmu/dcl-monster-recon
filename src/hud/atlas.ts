import { Color4 } from '@dcl/sdk/math'
import { COLLECTIONS } from '../game/collections'

export const BACK_IMAGE = 'assets/images/atlas_01.png'
export const ATLAS_02_IMAGE = 'assets/images/atlas_02.png'
export const SPINNER_IMAGE = 'assets/images/spinner.png'
// The wooden plank (copied from Claim Bite) behind the HUD bar (Header.tsx), nine-sliced: the frame and corners keep their shape, only the middle stretches.
// Frame background shared by the memory-match board, checkpoint select, codex, and leaderboard
// screens. Cropped from atlas_02.png quadrants A1-D4 into its own file because nine-slicing in
// DCL only reads the full texture (no custom uvs).
export const BOARD_FRAME_IMAGE = 'assets/images/frame_02.png'
// Fraction of the frame texture occupied by each corner ornament, measured so the wood/metal
// corners (and the baked-in close button) don't get stretched.
export const FRAME_SLICE = 0.22
export const BACK_ATLAS_GRID = 8 // atlas_01.png grid
// Shown in the leaderboard when a wallet has no Decentraland profile (the lambdas endpoint 404s for
// guests and never-configured avatars) or while its face is still loading.
export const FALLBACK_PROFILE_PIC_IMAGE = 'assets/images/fallback_profile_pic.png'

// The fight result screen's icons (FightResultPanel.tsx), a 2x2 sheet.
export const FIGHT_RESULT_ICONS_IMAGE = 'assets/images/fight_result_icons.png'

// The fight HUD (FightHud.tsx): its bar, drawn for FIGHT_HUD_WIDTH_PX x FIGHT_HUD_BAR_HEIGHT_PX, and the
// crossed swords between the scores, also the HUD bar's Battle icon (PLACEHOLDER ART).
export const FIGHT_HUD_BAR_IMAGE = 'assets/images/fight_hud_bar.png'
export const FIGHT_HUD_SWORDS_IMAGE = 'assets/images/fight_hud_swords.png'

// The fight hand (FightHand.tsx): the dark fade behind it and the glow behind the picked monster.
export const FIGHT_HAND_FADE_IMAGE = 'assets/images/fight_hand_fade.png'
export const FIGHT_HAND_GLOW_IMAGE = 'assets/images/fight_hand_glow.png'

// The leaderboard (LeaderboardScreen.tsx): its title plank, the top three's medals (a 2x2 sheet), and the
// bars behind the top three's rows and the player's own. The bars come with their round ends, edge and
// gradient drawn in: the Unity explorer doesn't clip a texture to borderRadius, so its corners stuck out.
export const LEADERBOARD_TITLE_IMAGE = 'assets/images/leaderboard_title.png'
export const LEADERBOARD_MEDALS_IMAGE = 'assets/images/leaderboard_medals.png'
export const LEADERBOARD_ROWS_IMAGE = 'assets/images/leaderboard_rows.png'

// The Memory board's plates (BoardScreen.tsx): the parchment title over its top edge and the wooden one
// under it for mismatches and best time. No text baked in.
export const BOARD_TITLE_IMAGE = 'assets/images/board_title.png'
export const BOARD_STATS_IMAGE = 'assets/images/board_stats.png'

// A leaf, its tip up to the left; mirrored for the other side (FightClash.tsx's round title).
export const LEAF_IMAGE = 'assets/images/leaf.png'

// The corner row's icons (CornerNav.tsx), a 2x2 sheet. The challenge cards use two of them.
export const NAV_ICONS_IMAGE = 'assets/images/nav_icons.png'

// The level selector's icons (CheckpointSelectScreen.tsx), a 2x2 sheet.
export const SELECTOR_ICONS_IMAGE = 'assets/images/selector_icons.png'

// Every UI texture in the scene. The renderer only fetches a texture the first time something draws
// it, so the big sheets (cards_01.png, prizes_01.png) render white for a beat when the board opens
// or a monster is revealed. These get warmed at startup instead - see TexturePreloader.
export const PRELOAD_TEXTURES: string[] = [
  BACK_IMAGE,
  ATLAS_02_IMAGE,
  SPINNER_IMAGE,
  BOARD_FRAME_IMAGE,
  BOARD_TITLE_IMAGE,
  BOARD_STATS_IMAGE,
  FALLBACK_PROFILE_PIC_IMAGE,
  FIGHT_RESULT_ICONS_IMAGE,
  FIGHT_HUD_BAR_IMAGE,
  FIGHT_HUD_SWORDS_IMAGE,
  FIGHT_HAND_FADE_IMAGE,
  FIGHT_HAND_GLOW_IMAGE,
  LEAF_IMAGE,
  LEADERBOARD_TITLE_IMAGE,
  LEADERBOARD_MEDALS_IMAGE,
  LEADERBOARD_ROWS_IMAGE,
  NAV_ICONS_IMAGE,
  SELECTOR_ICONS_IMAGE,
  ...COLLECTIONS.flatMap((c) => [c.cardImage, c.prizeImage])
]

// Tint over a prize sprite for a monster not caught yet: draws it as a dark silhouette.
export const LOCKED_PRIZE_TINT = Color4.create(0, 0, 0, 146 / 255)

// How far a prize cell's UVs are pulled in on every side, in texture units. A cell's edges can fall
// between pixels, and texture filtering picked up a sliver of the neighbouring monster. ~4px of the
// 2000px sheets is cropped off each edge, all empty margin.
const PRIZE_CELL_INSET = 2 / 1024

// index is LOCAL to the collection's own prize grid (i.e. global slot minus the collection's start).
export function getUvsForPrizeQuadrant(index: number, gridCols: number, gridRows: number): number[] {
  const col = index % gridCols
  const row = Math.floor(index / gridCols)
  const u1 = col / gridCols + PRIZE_CELL_INSET
  const u2 = (col + 1) / gridCols - PRIZE_CELL_INSET
  const v1 = (gridRows - row - 1) / gridRows + PRIZE_CELL_INSET
  const v2 = (gridRows - row) / gridRows - PRIZE_CELL_INSET
  return [u1, v1, u1, v2, u2, v2, u2, v1]
}


export function getUvsForBlock(col: number, row: number, colSpan: number, rowSpan: number, grid: number): number[] {
  const u1 = col / grid
  const u2 = (col + colSpan) / grid
  // v=0 is the bottom of the texture, v=1 is the top, so row 0 (A1, top row) must map to the topmost band
  const v1 = (grid - row - rowSpan) / grid
  const v2 = (grid - row) / grid
  // uvs go bottom-left, top-left, top-right, bottom-right (clockwise), per PBUiBackground
  return [u1, v1, u1, v2, u2, v2, u2, v1]
}

export function getUvsForQuadrant(index: number, grid: number): number[] {
  return getUvsForBlock(index % grid, Math.floor(index / grid), 1, 1, grid)
}

// Loading spinner: the whole of spinner.png, spun by rotating its 4 UV corners around their own
// center each frame - UiTransform has no rotate prop, but a quad's UV sampling can still be rotated
// independently of its (fixed) screen position, which reads as the image itself spinning in place.
// Unverified in the Explorer: rotated (non-axis-aligned) UV corners are standard for textured
// quads, but this codebase has only ever fed PBUiBackground axis-aligned rectangles until now.
// Rotated corners reach outside 0..1; its own file with 'clamp' wrap (transparent edges) keeps
// that from sampling neighboring atlas art, as it did when this was a block of atlas_02.png.
export const SPINNER_BASE_UVS = getUvsForBlock(0, 0, 1, 1, 1)
export const SPINNER_DEGREES_PER_SECOND = 90

export function rotateUvsAroundCenter(uvs: number[], angleDeg: number): number[] {
  const angleRad = (angleDeg * Math.PI) / 180
  const cos = Math.cos(angleRad)
  const sin = Math.sin(angleRad)
  const centerU = (uvs[0] + uvs[4]) / 2
  const centerV = (uvs[1] + uvs[3]) / 2
  const rotated: number[] = []
  for (let i = 0; i < uvs.length; i += 2) {
    const u = uvs[i] - centerU
    const v = uvs[i + 1] - centerV
    rotated.push(centerU + u * cos - v * sin, centerV + u * sin + v * cos)
  }
  return rotated
}

// Card back art now spans a 2x2 block of atlas_01.png: A1, A2, B1, B2
export const BACK_UVS = getUvsForBlock(0, 0, 2, 2, BACK_ATLAS_GRID)

// Icons, 2x2 blocks of atlas_01.png unless noted.
export const SCORE_ICON_UVS = getUvsForBlock(6, 4, 2, 2, BACK_ATLAS_GRID) // G5-H6 - the Battle star
export const MEMORY_ICON_UVS = getUvsForBlock(6, 0, 2, 2, BACK_ATLAS_GRID) // G1-H2
export const INSECTS_EMBLEM_UVS = getUvsForBlock(2, 0, 2, 2, BACK_ATLAS_GRID) // atlas_02.png C1-D2
export const VEGETABLES_EMBLEM_UVS = getUvsForBlock(2, 2, 2, 2, BACK_ATLAS_GRID) // atlas_02.png C3-D4
export const TIMER_ICON_UVS = getUvsForBlock(4, 4, 2, 2, BACK_ATLAS_GRID) // E5-F6
export const CLOSE_BUTTON_UVS = getUvsForBlock(4, 1, 1, 1, BACK_ATLAS_GRID) // atlas_02.png E2
export const WEEKLY_REWARDS_BUTTON_UVS = getUvsForBlock(4, 0, 4, 1, BACK_ATLAS_GRID) // atlas_02.png E1-H1
export const WEEKLY_REWARDS_ICON_UVS = getUvsForBlock(0, 0, 2, 2, BACK_ATLAS_GRID) // atlas_02.png A1-B2
export const WEEKLY_REWARDS_GLOW_UVS = getUvsForBlock(4, 5, 4, 1, BACK_ATLAS_GRID) // atlas_02.png E6-H6
export const WEEKLY_REWARDS_BADGE_UVS = getUvsForBlock(4, 3, 1, 1, BACK_ATLAS_GRID) // atlas_02.png E4
export const WEEKLY_REWARDS_CLAIM_UVS = getUvsForBlock(5, 6, 3, 1, BACK_ATLAS_GRID) // atlas_02.png F7-H7
export const MUSIC_ON_UVS = getUvsForBlock(4, 2, 1, 1, BACK_ATLAS_GRID) // atlas_02.png E3
export const MUSIC_OFF_UVS = getUvsForBlock(5, 2, 1, 1, BACK_ATLAS_GRID) // atlas_02.png F3
export const LOCK_ICON_UVS = getUvsForBlock(6, 2, 1, 1, BACK_ATLAS_GRID) // atlas_02.png G3
// Backs the active pip in the board-progression bar.
export const BOARD_PROGRESS_PIP_UVS = getUvsForBlock(6, 6, 1, 1, BACK_ATLAS_GRID) // atlas_01.png G7
export const CALENDAR_ICON_UVS = getUvsForBlock(4, 6, 2, 2, BACK_ATLAS_GRID) // atlas_01.png E7-F8
export const WEEKLY_REWARDS_EARLY_ICON_UVS = getUvsForBlock(0, 2, 2, 2, BACK_ATLAS_GRID) // atlas_02.png A3-B4
export const WEEKLY_REWARDS_CHAMPION_ICON_UVS = getUvsForBlock(0, 4, 2, 2, BACK_ATLAS_GRID) // atlas_02.png A5-B6
export const WEEKLY_REWARDS_LUCKY_ICON_UVS = getUvsForBlock(0, 6, 2, 2, BACK_ATLAS_GRID) // atlas_02.png A7-B8
export const WEEKLY_REWARDS_CREDITS_ICON_UVS = getUvsForBlock(7, 2, 1, 1, BACK_ATLAS_GRID) // atlas_02.png H3
export const WEEKLY_REWARDS_CHECKBOX_OFF_UVS = getUvsForBlock(4, 4, 1, 1, BACK_ATLAS_GRID) // atlas_02.png E5
export const WEEKLY_REWARDS_CHECKBOX_ON_UVS = getUvsForBlock(5, 4, 1, 1, BACK_ATLAS_GRID) // atlas_02.png F5
// nav_icons.png
export const NAV_CODEX_ICON_UVS = getUvsForQuadrant(0, 2)
export const NAV_DEFENSE_ICON_UVS = getUvsForQuadrant(1, 2)
export const NAV_RANK_ICON_UVS = getUvsForQuadrant(2, 2)
export const NAV_CHALLENGES_ICON_UVS = getUvsForQuadrant(3, 2)
// selector_icons.png. The left arrow is the right one, mirrored.
export const SELECTOR_ARROW_RIGHT_UVS = getUvsForQuadrant(0, 2)
export const SELECTOR_ARROW_LEFT_UVS = [0.5, 0.5, 0.5, 1, 0, 1, 0, 0.5]
export const SELECTOR_CHECK_UVS = getUvsForQuadrant(1, 2)
export const SELECTOR_PLAY_UVS = getUvsForQuadrant(2, 2)
// fight_result_icons.png. The laurel is the left branch; the right one is the same, mirrored.
export const LAUREL_LEFT_UVS = getUvsForBlock(0, 0, 1, 1, 2)
export const LAUREL_RIGHT_UVS = [0.5, 0.5, 0.5, 1, 0, 1, 0, 0.5]
export const CROSS_ICON_UVS = getUvsForBlock(0, 1, 1, 1, 2) // fight_result_icons.png's red cross
// leaderboard_medals.png: gold, silver, bronze.
export const LEADERBOARD_MEDAL_UVS = [0, 1, 2].map((index) => getUvsForQuadrant(index, 2))
// leaderboard_rows.png, top to bottom: the same three, then green (the player's own row). Each bar is
// 2040x120 in the middle of a 2048x128 strip.
export const LEADERBOARD_ROW_UVS = [0, 1, 2, 3].map((row) => {
  const [u1, u2] = [4 / 2048, 2044 / 2048]
  const [v1, v2] = [1 - (128 * row + 124) / 512, 1 - (128 * row + 4) / 512]
  return [u1, v1, u1, v2, u2, v2, u2, v1]
})
