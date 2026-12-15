// Every debug toggle in the scene, in one place, so the full debug surface can be read (and reset
// before a deploy) without grepping through ui.tsx. These are compile-time constants, not runtime
// settings - flip one here and re-deploy.

import { Color4 } from '@dcl/sdk/math'
import { executeTask } from '@dcl/sdk/ecs'
import { getRealm } from '~system/Runtime'

// The one runtime (not compile-time) gate in this file: true only while the scene runs as a local
// preview (`npm run start`), false in any deployed build. Used to keep the footer readouts below
// visible locally without having to remember to turn them off before every deploy. getRealm is
// async, so this stays false for the first frames of a preview session and the readouts appear a
// moment late - the UI re-renders every frame, so nothing else has to refresh.
let previewRealm = false
export function isPreviewRealm(): boolean {
  return previewRealm
}
executeTask(async () => {
  const { realmInfo } = await getRealm({})
  previewRealm = realmInfo?.isPreview ?? false
})

// Overlays each board cell with its grid coordinate (A1, B3, ...), to reference specific cells when
// reporting a layout or match bug.
export const DEBUG_CELL_LABELS = false

// Outlines every UI container with a 2px border in the DEBUG_BORDER_* colors below, to see how the
// nested boxes actually resolve.
export const DEBUG_LAYOUT_BORDERS = false

// Adds a readout of UiCanvasInformation (real screen size, device pixel ratio) to the debug panel,
// for checking how the 1920x1080 virtual canvas maps onto a real screen. Preview-only either way:
// the debug panel itself only renders in preview.
export const DEBUG_CANVAS_INFO = true

// TEMP (duration calibration): dumps every recorded board best-time to console on scene load, to
// recalibrate checkpoints.json's per-board `duration` from a real playthrough. Set to false (or
// remove, along with requestAllBestTimes/allBestTimesUpdate in messages.ts/server.ts) once done.
export const DEBUG_DUMP_BEST_TIMES = false

// Manual backup trigger: fires requestBackup once on scene load, which asks the server to
// consolidate all leaderboard/progress/best-time data into one dated snapshot key (server ignores
// the request unless the caller is OWNER_ADDRESS in server.ts). Flip to true, load the scene as the
// owner wallet, check the console for the resulting key, then flip back to false.
export const DEBUG_TRIGGER_BACKUP = false

// Visual-only: shows every monster in the Codex as if collected, to check the prize sprite sheet.
// Does not touch real collection progress. Flip to false to see actual player progress.
export const DEBUG_CODEX_SHOW_ALL_MONSTERS = false

// Visual-only: forces the header score display to a 5-digit value, to check it fits without
// overflowing the box. Does not touch the real score. Flip to false to see the actual score.
export const DEBUG_SCORE_OVERRIDE = false

// Unlocks every checkpoint so any one can be launched from the checkpoint select, for testing a
// specific board without playing up to it. Local only: it overrides the server's progressUpdate on
// the way in, but nothing writes it back, so real stored progress is left untouched.
export const DEBUG_UNLOCK_ALL_CHECKPOINTS = false

// Fires the checkpoint-1 tutorial cinematic (see tutorialChase.ts) a couple seconds after scene
// load, without needing to actually clear checkpoint 1's 3 boards first - to check the monster
// spawn position, arrow, camera, and letterbox bars in isolation. Starts a real (but throwaway)
// prize chase alongside it, same as the real flow does. Flip to false once done checking.
export const DEBUG_TRIGGER_TUTORIAL_CHASE = false

// Only matters while DEBUG_TRIGGER_TUTORIAL_CHASE is also true. Skips the timed camera/letterbox-
// bars/input-freeze part of the cinematic entirely, so the monster and arrow just sit in place
// (arrow never auto-hides, monster never hops - its hop timer only ever runs once the "find the
// monster" toast is showing, which this debug path never triggers) with the normal free-look
// camera, so you can walk/look around them from any angle to check positioning. Flip to false to
// see the real timed cinematic again.
export const DEBUG_FREEZE_TUTORIAL_CHASE = false

// Visual-only: replaces the leaderboard with the 10 made-up players below, so the leaderboard
// screen and the in-world 3D panel can both be checked full without 10 real wallets having played.
// Nothing is sent to the server and no real score is touched - the fake addresses belong to nobody,
// so adoptLeaderboardScore never matches one and the header score is left alone.
export const DEBUG_FAKE_LEADERBOARD = false

// Visual-only: always shows the Weekly Rewards button's pulsing glow and "!" badge, regardless of
// whether a level was completed today or the week's mission is done - for checking how they look.
export const DEBUG_FORCE_WEEKLY_REWARDS_HINTS = true

// Deliberately awkward on purpose: a name long enough to run into the score column, a single-letter
// name, a 5-digit score and both 2-digit and 0 levels, so the layout is checked at its extremes
// rather than at a comfortable average. The addresses are placeholders - no profile exists for
// them, so every row falls back to fallback_profile_pic.png. Swap one for your own wallet to see a
// real face in the mix.
export const DEBUG_FAKE_LEADERBOARD_ENTRIES: Array<{
  playerName: string
  score: number
  address: string
  level: number
}> = [
  { playerName: 'MonsterHunter99', score: 12480, address: '0x1000000000000000000000000000000000000001', level: 20 },
  { playerName: 'Luz', score: 9975, address: '0x1000000000000000000000000000000000000002', level: 20 },
  { playerName: 'thegreatpumpkinsmasher', score: 8210, address: '0x1000000000000000000000000000000000000003', level: 19 },
  { playerName: 'Nyx', score: 7640, address: '0x1000000000000000000000000000000000000004', level: 15 },
  { playerName: 'Vittorio', score: 6155, address: '0x1000000000000000000000000000000000000005', level: 12 },
  { playerName: 'dcl_wanderer', score: 5030, address: '0x1000000000000000000000000000000000000006', level: 9 },
  { playerName: 'Ramona', score: 4415, address: '0x1000000000000000000000000000000000000007', level: 7 },
  { playerName: 'K', score: 3200, address: '0x1000000000000000000000000000000000000008', level: 3 },
  { playerName: 'PixelPirate', score: 1875, address: '0x1000000000000000000000000000000000000009', level: 1 },
  { playerName: 'zzz_lastplace_zzz', score: 640, address: '0x100000000000000000000000000000000000000a', level: 0 }
]

// PLAYTEST ONLY: in a deployed build, every player is shown the first PLAYTEST_STARTER_MONSTERS
// monsters of each collection as caught (one of each type for 3; at least one capture each), so the
// level after them is open and testers reach team setup and fights right away. Never saved to their
// progress. In a preview the debug panel's "Unlock 3 monsters" decides instead. Read by the server
// (server/debugSettings.ts). Must be false before v2 is merged into master.
export const PLAYTEST_STARTER_PACK = true
export const PLAYTEST_STARTER_MONSTERS = 3

// PLAYTEST ONLY: the debug panel (hud/screens/DebugPanel.tsx) also in a deployed build, for every
// player, and its settings applied there (server/debugSettings.ts) instead of the starter pack
// above. Its monster options only change what that player is shown, never their saved progress.
// Must be false before v2 is merged into master.
export const PLAYTEST_DEBUG_PANEL = true

// Whether the debug panel shows and its settings apply: always in a preview, deployed only while
// PLAYTEST_DEBUG_PANEL is on.
export function isDebugPanelEnabled(): boolean {
  return isPreviewRealm() || PLAYTEST_DEBUG_PANEL
}

// Adds the made-up rivals below to every player's rival selector (the debug panel's "Fake rivals" hides
// them for one account), so fights against different
// teams and levels can be tried with one account. Fought like the Training Scout: resolved with
// their teams, but no stars, no history, no daily limit and no challenge progress. Their stars only
// set the rank shown. Read by the server. Must be false before v2 is merged into master.
export const DEBUG_FAKE_RIVALS = true
// Three per rank (shared/stars.ts). Teams in fight order (slot % 3 gives Strength / Instinct / Focus in the
// first collection, (slot - 20) % 3 in the second) and each
// monster's captures (its level is its number, shared/combat.ts monsterLevel). faceAddress is a
// real wallet (ClaimBite players) whose public profile face is shown, or one of Decentraland's default
// avatar profiles ('default11').
export const DEBUG_FAKE_RIVAL_ENTRIES: Array<{ playerName: string; stars: number; defense: number[]; captures: number[]; faceAddress: string }> = [
  { playerName: 'Rookie Rita', stars: 3, defense: [3, 4, 5], captures: [1, 1, 1], faceAddress: '0x0ee2072a7c316f1cd12301352aa30a82882fa634' },
  { playerName: 'Tomi', stars: 8, defense: [24, 23, 25], captures: [2, 1, 1], faceAddress: 'default11' },
  { playerName: 'Bruno', stars: 14, defense: [7, 8, 6], captures: [2, 2, 3], faceAddress: '0x3ee508f75342315164301b2282f302df3d3bed47' },
  { playerName: 'Mika', stars: 27, defense: [11, 9, 10], captures: [4, 2, 3], faceAddress: '0x4867d7698d3979ff5fd45685327d0dc7a962155c' },
  { playerName: 'Lucky Lu', stars: 41, defense: [13, 12, 14], captures: [1, 9, 1], faceAddress: '0x8e7b361e603a858c5f2bf07f08b0190a8f9e9ede' },
  { playerName: 'Vera', stars: 52, defense: [32, 34, 33], captures: [3, 5, 4], faceAddress: 'default23' },
  { playerName: 'Captain Ruby', stars: 63, defense: [16, 15, 17], captures: [5, 5, 6], faceAddress: 'default13' },
  { playerName: 'Grandmaster Zed', stars: 75, defense: [15, 19, 17], captures: [7, 6, 8], faceAddress: '0x9d31f029b4555af9d8bb003d200442c3b82e66ea' },
  { playerName: 'Baron Moth', stars: 98, defense: [39, 38, 37], captures: [9, 10, 8], faceAddress: 'default10' }
]
// The debug rivals' addresses are this prefix plus their index in DEBUG_FAKE_RIVAL_ENTRIES.
export const DEBUG_RIVAL_PREFIX = 'debug-rival-'
// Debug layout border colors at 100% opacity, so they're clearly visible outlining containers.
export const DEBUG_BORDER_RED = Color4.create(1, 0, 0, 1)
export const DEBUG_BORDER_GREEN = Color4.create(0, 1, 0, 1)
export const DEBUG_BORDER_BLUE = Color4.create(0, 0, 1, 1)
export const DEBUG_BORDER_WHITE = Color4.create(1, 1, 1, 1)
