import { AssetLoad, AudioSource, Entity, Transform, engine } from '@dcl/sdk/ecs'
import { getPlayer } from '@dcl/sdk/players'
import { timers } from '@dcl-sdk/utils'
import { movePlayerTo } from '~system/RestrictedActions'
import { CHECKPOINTS, COLLECTIONS, RESOLVED_COLLECTIONS, TOTAL_CHECKPOINTS, type ResolvedCollection, getCollectionForCheckpoint, getCollectionForSlot, getFeaturedCollection, getPublishedCollectionCount } from './collections'
import { DEBUG_DUMP_BEST_TIMES, DEBUG_FAKE_LEADERBOARD, DEBUG_FAKE_LEADERBOARD_ENTRIES, DEBUG_FAKE_RIVAL_ENTRIES, DEBUG_TRIGGER_BACKUP, DEBUG_TRIGGER_TUTORIAL_CHASE, DEBUG_UNLOCK_ALL_CHECKPOINTS } from '../debugFlags'
import { playAmbientMusic, playBoardEndSound, playBoardMusic, playFightMusic, stopFightMusic, playCountdownSound, playFailSound, playLoseAChanceSound, playMatchSound, playPointsCountSound, playPrizeSound, playTickingSound, playTimeoutSound, setupAudio, stopAmbientMusic, stopBoardMusic, stopTickingSound, musicMuted, sfxMuted, toggleMusicMuted, toggleSfxMuted } from './audio'
import { setupCelebrationCamera, triggerCelebrationCamera, triggerDefeatEmote, updateCelebrationCamera } from '../celebration'
import { hidePlayerFloorSpinner, showPlayerFloorSpinner, updatePlayerFloorSpinner } from '../floorSpinner'
import { room } from '../shared/messages'
import { PRELOAD_TEXTURES } from '../hud/atlas'
import { CARD_MATCH_FLASH_DURATION, LEVEL_COMPLETE_STEP } from '../hud/layout'
import { attachMonsterDialog, setupTutorialChase, startTutorialCinematic, updateTutorialChase } from '../tutorialChase'
import { getCurrentBobAnchor, getPrizeChaseSecondsRemaining, startPrizeChase, stopPrizeChase, updatePrizeChase } from '../prizeChase'
import { setupLeaderboard3d, updateLeaderboard3d } from '../leaderboard3d'
import { EntityNames } from '../../assets/scene/entity-names'
import { guard } from '../errorTrap'
import { prefetchLeaderboardFaces } from '../leaderboardProfileCache'
import { closePanel as closeWeeklyRewardsPanel, openPanel as openWeeklyRewardsPanel, setupWeeklyRewards } from '../weeklyRewards'
import { setMaxCritters } from '../critterRain'
import { cancelEditTeam, hasOneOfEachType, setupTeams } from './teams'
import { abandonLiveFight, isFightMusicView, openBattleRanking, openRivalsAtOwnRank, resetBattleView, setupBattle, updateFightSounds, updatePickTimer } from './battle'
import { setupLanguage } from '../i18n'
import { setupChallenges } from './challenges'
import { setupTutorial } from './tutorial'
import { setupDebugSettings } from './debugSettings'
import { setupTableFightView } from './tableFightView'
import { isAtFightTable, setupFightTables } from './fightTables'

export let COLS = CHECKPOINTS[0].boards[0].cols
export let ROWS = CHECKPOINTS[0].boards[0].rows
export let GAME_DURATION = CHECKPOINTS[0].boards[0].duration
export let FLIP_TIMEOUT = CHECKPOINTS[0].boards[0].flipTimeout
export let SCORE_MULTIPLIER = CHECKPOINTS[0].boards[0].scoreMultiplier

export function isPlayerInPlayArea(): boolean {
  const pos = Transform.get(engine.PlayerEntity).position
  return pos.x >= PLAY_AREA_MIN_X && pos.x <= PLAY_AREA_MAX_X && pos.z >= PLAY_AREA_MIN_Z && pos.z <= PLAY_AREA_MAX_Z
}
export const TOAST_EXIT_DURATION = 0.25 // seconds - quick slide down

// The ticks while the "Board complete!" points count up (LevelCompletePanel.tsx): a run per part of the
// score (pairs, time bonus, errors), back to back; none for a score of 0. Called every frame from the game loop.
let soundedScoreParts = 0

function updateScoreCountSounds() {
  if (toastPhase !== 'boardComplete' || toastPhaseStartedAt === null || soundedScoreParts >= 3) return
  const partStart = CARD_MATCH_FLASH_DURATION + (soundedScoreParts + 1) * LEVEL_COMPLETE_STEP
  if (elapsedTime - toastPhaseStartedAt < partStart) return
  if (score > 0) playPointsCountSound()
  soundedScoreParts++
}

// Swaps in a new toast phase and (re)starts its entrance animation.
export function showToast(phase: 'boardComplete' | 'findMonster' | 'monsterCollected' | 'monsterNotCollected' | 'rewardClaimed') {
  toastPhase = phase
  toastPhaseStartedAt = elapsedTime
  soundedScoreParts = 0
  toastExitStartedAt = null
  toastExitCallback = null
}

// Starts the current toast's exit animation; `after` runs once it finishes (see the system loop),
// right when toastPhase is cleared. If nothing is showing, `after` runs immediately.
export function hideToast(after: () => void) {
  if (toastPhase === null) {
    after()
    return
  }
  toastExitStartedAt = elapsedTime
  toastExitCallback = after
}

export function resetToastState() {
  toastPhase = null
  toastPhaseStartedAt = null
  toastExitStartedAt = null
  toastExitCallback = null
  toastShakeStartedAt = null
}

// "Missed" shake on the find-the-monster toast (see handlePrizeMissed): a decaying horizontal
// wobble applied as a margin offset on the toast box, independent of its enter/exit slide above.
export const TOAST_SHAKE_DURATION = 0.4 // seconds

export function triggerToastShake() {
  toastShakeStartedAt = elapsedTime
}

export const BASE_POINTS_PER_PAIR = 5
export const TIME_BONUS_PER_PAIR = 2
export const ERROR_PENALTY = 1

// Seconds the "Time's up" screen stays up before the board closes on its own.
export const END_SCREEN_DURATION = 3
// Seconds each win-sequence toast stays up before auto-advancing (see showToast()/hideToast()).
export const BOARD_COMPLETE_STAY_DURATION = 5
export const MONSTER_COLLECTED_STAY_DURATION = 6

// "MATCH!" popup: seconds it takes to float up and fade out, and how far (in px) it travels.
export const MATCH_ANIM_DURATION = 0.9
export const COUNTDOWN_TOTAL_DURATION = 3

// Mirrors the server's playerNotification message (see shared/messages.ts) - amount only means
// something for 'points', checkpoint only for 'captured' (1-based, the monster's number).
export type NotificationKind = 'points' | 'captured' | 'bestTime'
export interface NotificationEvent {
  playerName: string
  address: string
  kind: NotificationKind
  amount: number
  checkpoint: number
}

// Up to this many notifications stack at once, chat-log style - oldest on top, newest at the
// bottom. A new arrival past the cap pushes the oldest one out immediately (see the
// 'playerNotification' handler) - that alone keeps a busy feed moving fast, so the auto-dismiss
// timer below only needs to handle the idle case (stack not full, nothing pushing it along).
export const NOTIFICATION_MAX_VISIBLE = 4
// How long the oldest (front) notification stays before auto-dismissing on its own.
export const NOTIFICATION_DURATION_SEC = 10

// Spiders + bats alive at once (see critterRain.tsx): calmer outside a board, busier later on.
export function getMaxCritters(): number {
  if (screen !== 'board') return 3
  return currentCheckpoint <= 10 ? 5 : 8
}

export interface CellState {
  frontQuadrant: number
  revealed: boolean
  matched: boolean
  flippedAt: number | null
  // When this card was last turned back face-down, for the flip animation (anim.ts).
  hiddenAt: number | null
  // How many times this card has been turned face-up, counting the flip in progress. A card's first
  // reveal is information the player couldn't have had, so picking one as the second card of a pair
  // doesn't count as a mismatch (see flipCell) - picking a card already seen does.
  timesFlipped: number
  // When this card last joined a pair (both cards get it), for the green match flash on the board.
  matchedAt: number | null
  // When this card was the half of a wrong pair, for the red frame and shake; cleared once it hides.
  mismatchedAt: number | null
}

// 'hidden' until the Play button (rendered in the body) opens the checkpoint select screen.
export type Screen = 'hidden' | 'checkpointSelect' | 'board' | 'inventory' | 'leaderboard' | 'battle' | 'challenges' | 'tutorial'

export interface LeaderboardEntry {
  playerName: string
  score: number
  address: string
  level?: number // highest level won - see leaderboardUpdate/leaderboardAllTimeUpdate
}

// Seeded with the fake roster (rather than only swapping it in on leaderboardUpdate) so the boards
// show it even with no server reply - e.g. a preview run with no scores recorded yet.
export let leaderboard: LeaderboardEntry[] = DEBUG_FAKE_LEADERBOARD ? DEBUG_FAKE_LEADERBOARD_ENTRIES : []
// All-time (never resets) counterpart to `leaderboard` above, feeding only the LBoard_All_Time 3D
// panel - the 2D leaderboard screen stays weekly-only.
export let leaderboardAllTime: LeaderboardEntry[] = DEBUG_FAKE_LEADERBOARD ? DEBUG_FAKE_LEADERBOARD_ENTRIES : []
// The current season's Memory Match points (shared/seasons.ts), for the Rankings window's Memory tab.
export let leaderboardSeason: LeaderboardEntry[] = DEBUG_FAKE_LEADERBOARD ? DEBUG_FAKE_LEADERBOARD_ENTRIES : []
// The player's own place on it (position 0: no points this season), or null until the server answers.
export let mySeasonRank: { position: number; score: number; level: number } | null = null
// UTC date of the current week's Monday, as reported by the server. Only used to detect a rollover
// while connected - see adoptLeaderboardScore.
export let leaderboardWeekId: string | null = null

// Play button is only shown while the player stands inside this X/Z area (world coordinates),
// checked each tick in tick() below. Ignores Y so it doesn't matter which floor/level the player is on.
export const PLAY_AREA_MIN_X = 45
export const PLAY_AREA_MAX_X = 120
export const PLAY_AREA_MIN_Z = 0
export const PLAY_AREA_MAX_Z = 120
export let playerInPlayArea = false
// Spinner behind the Play button, shown only for this many seconds right after the player enters
// the play area (not for the whole time they stand in it) - set in tick() on the false->true edge.
export const PLAY_BUTTON_SPINNER_DURATION = 5
export let playButtonSpinnerUntil: number | null = null

// Whether the main button reads FIGHT instead of COLLECT: at a fight table, once Battle is unlocked.
export let mainButtonIsFight = false

// The scene is a floating island: camp.gltf spans world y 7.8-38.4 (its walkable surface is at
// y=11), and below it there is only the scene's invisible base plane at y=0, which a player who
// walks off an edge lands on and keeps walking around. Crossing this Y on the way down puts them
// back at the spawn point - checked each tick in tick() below, alongside the play-area check.
// Has to sit between the base plane (0) and the underside of the island (7.8): a threshold of 0
// never fires, because the fall ends at exactly 0 without ever going below it.
export const FALL_RESPAWN_Y = 5
// Scene-local coordinates, the same frame as scene.json's spawnPoints (the base parcel is 0,0, so
// these match world coordinates too). This is the middle of SpawnArea1 - keep it in sync if the
// spawn point is ever moved in the Creator Hub.
export const SPAWN_POSITION = { x: 38.5, y: 65, z: 62.96 }
// movePlayerTo takes a frame or two to show up in the player Transform; without this guard the
// call would repeat every tick in the meantime. Clears itself once the player is back above
// FALL_RESPAWN_Y, so there is no timer to keep in sync.
export let respawning = false

export let screen: Screen = 'hidden'
// Set to 'board' when checkpointSelect/inventory/leaderboard is opened while a board is in
// progress, so closing it resumes that board instead of stranding it on 'hidden' (the timer
// already pauses on its own since it only ticks while screen === 'board').
export let previousScreen: Screen | null = null
export let currentCheckpoint = 1
export let currentBoardIndex = 0 // 0-based index into the current checkpoint's boards array
// Each collection is played on its own: its first level is open as soon as the collection is out
// (shared/seasons.ts), and each next one once the monster of the one before it is caught.
export function isCheckpointUnlocked(checkpoint: number): boolean {
  const collection = getCollectionForCheckpoint(checkpoint)
  if (RESOLVED_COLLECTIONS.indexOf(collection) >= getPublishedCollectionCount()) return false
  return DEBUG_UNLOCK_ALL_CHECKPOINTS || checkpoint - 1 === collection.start || collectedMonsters[checkpoint - 2] === true
}

// The level to play next in a collection: its first one whose monster isn't caught, or its last.
export function getNextCheckpoint(collection: ResolvedCollection): number {
  for (let slot = collection.start; slot <= collection.end; slot++) if (!collectedMonsters[slot]) return slot + 1
  return collection.end + 1
}

// The server's answer to requestProgress. The server can miss the request while it's still starting, so
// it's asked again until it answers: without it no monster shows as caught, and FIGHT never appears.
let progressLoaded = false
let progressRequestedAt = 0
const PROGRESS_RETRY_S = 3

// One slot per checkpoint; true once that checkpoint's monster prize has been collected.
export const collectedMonsters: boolean[] = new Array(TOTAL_CHECKPOINTS).fill(false)
// One slot per checkpoint; how many times that checkpoint's monster prize has been collected.
export const collectionCounts: number[] = new Array(TOTAL_CHECKPOINTS).fill(0)


export let cells: CellState[] = []
// The memory-match card art for the checkpoint currently being played; set by startBoard() from
// that checkpoint's collection.
export let currentCardImage = COLLECTIONS[0].cardImage
export let currentCardGrid = COLLECTIONS[0].cardGrid
export let elapsedTime = 0
// Warm-up window for PRELOAD_TEXTURES. Generous on purpose: the strip costs a single pixel row and
// dropping it early just puts us back to loading on first use.
export const PRELOAD_WARMUP_SECONDS = 30
export let preloadWarmupDone = false
export let preloadEntity: Entity | null = null
export let revealedUnmatched: CellState[] = []
export let timeRemaining = GAME_DURATION
export let gameOver = false
export let won = false
// When the current board was won, so the board can stay up for the last pair's match effect.
export let wonAt: number | null = null
export let checkpointComplete = false
export let wonMonsterQuadrant = 0
export let errors = 0
export let score = 0
export let totalScore = 0
// Drives the gameOver ("Time's up") auto-close only - the win sequence's own timing lives in the
// toast state below.
export let endScreenShownAt: number | null = null

// Bottom "toast" for the win sequence (Board complete -> Find the monster -> Monster collected/Not
// collected - see showToast()/hideToast()/getToastBottomPercent()). null means fully hidden.
export type ToastPhase = 'boardComplete' | 'findMonster' | 'monsterCollected' | 'monsterNotCollected' | 'rewardClaimed' | null
export let toastPhase: ToastPhase = null
// When the current phase's entrance animation started (also doubles as its "how long has it been
// showing" clock for the auto-advance timers below).
export let toastPhaseStartedAt: number | null = null
// Set the moment a hideToast() is requested; once its exit animation finishes, toastExitCallback
// runs and toastPhase is cleared - see the system loop.
export let toastExitStartedAt: number | null = null
export let toastExitCallback: (() => void) | null = null
// Set on a missed hop (see triggerToastShake()); decays back to null-effect after TOAST_SHAKE_DURATION.
export let toastShakeStartedAt: number | null = null

export interface DisplayedNotification {
  id: number
  event: NotificationEvent
  enteredAt: number
}
export let notificationIdCounter = 0
// Oldest first (rendered on top), newest last (rendered at the bottom) - see NOTIFICATION_MAX_VISIBLE above.
export const notificationStack: DisplayedNotification[] = []
export let matchAnimStart: number | null = null
// Pairs matched in a row on the current board, with no wrong pair in between (any wrong pair breaks
// it, scored or not). Drives the MATCH! / DOUBLE! / COMBO! text; doesn't affect points.
export let matchStreak = 0
export let countdownStart: number | null = null

export let lastServerTick = 0
export let lastServerTickAt: number | null = null

export const NO_BEST_TIME = -1
// Personal best times per board, keyed by bestTimeKey(checkpoint, boardIndex). -1 means no record yet.
export const personalBests: Record<string, number> = {}

export function bestTimeKey(checkpoint: number, boardIndex: number): string {
  return `${checkpoint}-${boardIndex}`
}

export let lastBoardTime = 0
// The won board's score breakdown, shown line by line on the level complete panel.
export let lastPairPoints = 0
export let lastTimeBonus = 0
export let lastErrorPenalty = 0
export let isNewBestTime = false
export const SERVER_OFFLINE_THRESHOLD = 3 // seconds without a tick before we consider the server offline

export function shuffle<T>(arr: T[]): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
}

export function buildCells(): CellState[] {
  const pairCount = (COLS * ROWS) / 2
  const pool = Array.from({ length: currentCardGrid * currentCardGrid }, (_, i) => i)
  shuffle(pool)
  const values = [...pool.slice(0, pairCount), ...pool.slice(0, pairCount)]
  shuffle(values)
  return values.map((frontQuadrant) => ({ frontQuadrant, revealed: false, matched: false, flippedAt: null, hiddenAt: null, timesFlipped: 0, matchedAt: null, mismatchedAt: null }))
}

export function hideCell(cell: CellState) {
  cell.revealed = false
  cell.flippedAt = null
  cell.hiddenAt = elapsedTime
  cell.mismatchedAt = null
}

export function flipCell(cell: CellState) {
  if (gameOver || countdownStart !== null || cell.matched || cell.revealed) return

  // A 3rd flip while 2 are still face-up (mismatched, not yet timed out) forces both to hide first.
  if (revealedUnmatched.length === 2) {
    for (const c of revealedUnmatched) hideCell(c)
    revealedUnmatched = []
  }

  cell.revealed = true
  cell.flippedAt = elapsedTime
  cell.timesFlipped++
  revealedUnmatched.push(cell)

  if (revealedUnmatched.length === 2) {
    const [a, b] = revealedUnmatched
    if (a.frontQuadrant === b.frontQuadrant) {
      a.matched = true
      b.matched = true
      a.matchedAt = elapsedTime
      b.matchedAt = elapsedTime
      revealedUnmatched = []
      matchAnimStart = elapsedTime
      matchStreak++
      playMatchSound()
      if (cells.every((c) => c.matched)) {
        won = true
        wonAt = elapsedTime
        playBoardEndSound()
        const pairCount = (COLS * ROWS) / 2
        lastPairPoints = Math.round(pairCount * BASE_POINTS_PER_PAIR * SCORE_MULTIPLIER)
        lastTimeBonus = Math.round((timeRemaining / GAME_DURATION) * TIME_BONUS_PER_PAIR * pairCount * SCORE_MULTIPLIER)
        lastErrorPenalty = Math.round(errors * ERROR_PENALTY * SCORE_MULTIPLIER)
        score = Math.max(0, lastPairPoints + lastTimeBonus - lastErrorPenalty)
        totalScore += score
        reportScore(score)
        lastBoardTime = GAME_DURATION - timeRemaining
        const previousBest = personalBests[bestTimeKey(currentCheckpoint, currentBoardIndex)]
        isNewBestTime = previousBest === undefined || previousBest === NO_BEST_TIME || lastBoardTime < previousBest
        triggerCelebrationCamera(isNewBestTime ? 'disco' : 'handsair', 0, true)
        const boardsInCheckpoint = CHECKPOINTS[currentCheckpoint - 1].boards.length
        checkpointComplete = currentBoardIndex === boardsInCheckpoint - 1
        if (checkpointComplete) hidePlayerFloorSpinner()
        room.send('reportBoardTime', {
          playerName: getPlayer()?.name ?? 'Unknown',
          checkpoint: currentCheckpoint,
          boardIndex: currentBoardIndex,
          timeSeconds: lastBoardTime
        })

        // Collection/unlock is granted on the physical catch (handlePrizeCaught), not here - just
        // remember which monster is up for grabs so the chase can say which one to look for.
        if (checkpointComplete) {
          wonMonsterQuadrant = currentCheckpoint - 1
        }
        showToast('boardComplete')
      }
    } else {
      // Only the second card of the pair decides this: by the time it's picked the player knows what
      // the first one is, so choosing a card they had already seen that doesn't match is an avoidable
      // error. Choosing one never seen before is exploration - it still plays the fail sound, it just
      // isn't scored. (The first card's own history doesn't matter: with no partner known yet, any
      // opener is fair.)
      if (b.timesFlipped > 1) errors++
      matchStreak = 0
      a.mismatchedAt = elapsedTime
      b.mismatchedAt = elapsedTime
      playFailSound()
    }
  }
}

export function toggleSfx() {
  toggleSfxMuted()
  // The monster's cackle, if one is out.
  const monster = getCurrentBobAnchor()
  if (monster !== null) AudioSource.getMutable(monster).playing = !sfxMuted
}

export function toggleMusic() {
  toggleMusicMuted()
  if (musicMuted) {
    stopBoardMusic()
    stopAmbientMusic()
    stopFightMusic()
  } else if (fightMusicOn) {
    playFightMusic()
  } else {
    resumeMusic()
  }
}

// Fighting has its own music, in place of the ambient or board music, which comes back after: from
// the rival selector, through the live fight, until the player leaves them (battle.ts isFightMusicView).
let fightMusicOn = false

function updateFightMusic() {
  const wanted = screen === 'battle' && isFightMusicView()
  if (wanted && !fightMusicOn) startFightMusic()
  else if (!wanted && fightMusicOn) endFightMusic()
}

function startFightMusic() {
  fightMusicOn = true
  stopBoardMusic()
  stopAmbientMusic()
  playFightMusic()
}

function endFightMusic() {
  fightMusicOn = false
  stopFightMusic()
  resumeMusic()
}

function resumeMusic() {
  if (screen === 'board' && !gameOver && !won && countdownStart === null) {
    playBoardMusic()
  } else {
    playAmbientMusic()
  }
}

// The server's leaderboard entry is the player's real running total for the current week
// (reportScore accumulates into it and it's persisted per wallet), so adopt it every time the
// leaderboard arrives - including the requestLeaderboard on scene load. Without this, totalScore is
// a purely local counter that starts at 0 on every reload. The local `totalScore += score` on a
// board win stays for instant feedback; this reconciles it once the server echoes back.
// Being absent from the snapshot normally just means "outside the top N", so the score is left
// alone - except right after a week rollover, where absent means the week's score really is 0.
export function adoptLeaderboardScore(weekRolledOver: boolean) {
  const address = getPlayer()?.userId
  if (!address) return
  const mine = leaderboard.find((entry) => entry.address.toLowerCase() === address.toLowerCase())
  if (mine) totalScore = mine.score
  else if (weekRolledOver) totalScore = 0
}

export function reportScore(points: number) {
  // room.send() queues automatically until the room is ready, so no readiness check is needed here.
  const playerName = getPlayer()?.name ?? 'Unknown'
  room.send('reportScore', { playerName, points })
}

export function setupGame() {
  cells = buildCells()

  // Renderer-side hint to start downloading the UI sheets right away. TexturePreloader does the
  // part this doesn't cover (getting them onto the GPU). Torn down after PRELOAD_WARMUP_SECONDS
  // (see the tick below), same as TexturePreloader - AssetLoad has no "done" event exposed to
  // scene code, so nothing here can tell success from failure. Leaving it attached indefinitely
  // would leave the renderer free to keep retrying a slow/failed fetch in this list for the rest
  // of the session; bounding its lifetime bounds that too.
  preloadEntity = engine.addEntity()
  AssetLoad.create(preloadEntity, { assets: PRELOAD_TEXTURES })

  setupAudio()

  setupCelebrationCamera()
  setupTutorialChase()

  if (DEBUG_TRIGGER_TUTORIAL_CHASE) {
    // Delayed so the player's Transform and camp.gltf are guaranteed to have loaded before
    // startTutorialCinematic() reads them.
    timers.setTimeout(() => {
      const tutorialMonsterSpawnPos = startTutorialCinematic()
      if (!tutorialMonsterSpawnPos) {
        console.error('[DEBUG_TRIGGER_TUTORIAL_CHASE] camp.gltf not found - cannot compute a spawn position')
        return
      }
      const collection = getCollectionForSlot(0)
      startPrizeChase(
        1,
        { image: collection.prizeImage, gridCols: collection.prizeGridCols, gridRows: collection.prizeGridRows, localIndex: 0 - collection.start },
        () => console.log('[DEBUG_TRIGGER_TUTORIAL_CHASE] caught'),
        () => console.log('[DEBUG_TRIGGER_TUTORIAL_CHASE] failed'),
        () => console.log('[DEBUG_TRIGGER_TUTORIAL_CHASE] missed'),
        tutorialMonsterSpawnPos
      )
      const monsterEntity = getCurrentBobAnchor()
      if (monsterEntity !== null) attachMonsterDialog(monsterEntity)
    }, 2000)
  }

  setupLeaderboard3d()
  // Paints whatever `leaderboard`/`leaderboardAllTime` already hold - nothing in the normal case,
  // the fake roster under DEBUG_FAKE_LEADERBOARD. Without this the 3D panels would stay blank until
  // their first update message.
  updateLeaderboard3d(EntityNames.LBoard_Weekly, leaderboard)
  updateLeaderboard3d(EntityNames.LBoard_All_Time, leaderboardAllTime)

  room.onMessage('leaderboardUpdate', (data) => guard('leaderboardUpdate', () => {
    const weekRolledOver = leaderboardWeekId !== null && leaderboardWeekId !== data.weekId
    leaderboardWeekId = data.weekId
    leaderboard = DEBUG_FAKE_LEADERBOARD ? DEBUG_FAKE_LEADERBOARD_ENTRIES : data.entries
    prefetchLeaderboardFaces(leaderboard.map((entry) => entry.address))
    adoptLeaderboardScore(weekRolledOver)
    updateLeaderboard3d(EntityNames.LBoard_Weekly, leaderboard)
  }))
  room.onMessage('leaderboardAllTimeUpdate', (data) => guard('leaderboardAllTimeUpdate', () => {
    leaderboardAllTime = DEBUG_FAKE_LEADERBOARD ? DEBUG_FAKE_LEADERBOARD_ENTRIES : data.entries
    prefetchLeaderboardFaces(leaderboardAllTime.map((entry) => entry.address))
    updateLeaderboard3d(EntityNames.LBoard_All_Time, leaderboardAllTime)
  }))
  room.onMessage('leaderboardSeasonUpdate', (data) => guard('leaderboardSeasonUpdate', () => {
    leaderboardSeason = DEBUG_FAKE_LEADERBOARD ? DEBUG_FAKE_LEADERBOARD_ENTRIES : data.entries
    prefetchLeaderboardFaces(leaderboardSeason.map((entry) => entry.address))
  }))
  room.onMessage('mySeasonRankUpdate', (data) => guard('mySeasonRankUpdate', () => {
    mySeasonRank = { position: data.position, score: data.score, level: data.level }
  }))
  room.send('requestLeaderboard', {})

  // Fills in totalScore with the caller's real score even when it's outside the top N (see
  // adoptLeaderboardScore above - that path only fires for players who make the leaderboard cut).
  room.onMessage('myScoreUpdate', (data) => guard('myScoreUpdate', () => {
    totalScore = data.score
  }))
  room.send('requestMyScore', {})

  room.onMessage('serverTick', (data) => guard('serverTick', () => {
    lastServerTick = data.tick
    lastServerTickAt = elapsedTime
  }))

  room.onMessage('personalBestUpdate', (data) => guard('personalBestUpdate', () => {
    personalBests[bestTimeKey(data.checkpoint, data.boardIndex)] = data.bestTimeSeconds
  }))

  room.onMessage('playerNotification', (data) => guard('playerNotification', () => {
    // Broadcast reaches every connected client including the one who triggered it - skip our own
    // events, this feed is meant to show what other players are doing.
    const myAddress = getPlayer()?.userId
    if (myAddress && data.address.toLowerCase() === myAddress.toLowerCase()) return
    pushNotification({
      playerName: data.playerName,
      address: data.address,
      kind: data.kind as NotificationKind,
      amount: data.amount,
      checkpoint: data.checkpoint
    })
  }))

  room.onMessage('progressUpdate', (data) => guard('progressUpdate', () => {
    progressLoaded = true
    for (let i = 0; i < TOTAL_CHECKPOINTS; i++) {
      collectedMonsters[i] = data.collectedMonsters[i] ?? false
      collectionCounts[i] = data.collectionCounts[i] ?? 0
    }
  }))
  room.send('requestProgress', {})
  setupTeams()
  setupBattle()
  setupFightTables()
  setupTableFightView()
  setupChallenges()
  setupLanguage()
  setupTutorial()
  setupDebugSettings()

  setupWeeklyRewards(() => {
    // Same celebration moment as catching a monster (see handlePrizeCaught), with the money emote
    // and the reward icon. Walking stays free.
    playPrizeSound()
    triggerCelebrationCamera('money', 0, false)
    hideToast(() => showToast('rewardClaimed'))
  })

  if (DEBUG_DUMP_BEST_TIMES) {
    room.onMessage('allBestTimesUpdate', (data) => {
      const parsed = data.entries
        .map((entry) => {
          const match = entry.key.match(/^bestTime-(\d+)-(\d+)$/)
          if (!match) return null
          return { checkpoint: Number(match[1]), boardIndex: Number(match[2]), seconds: entry.seconds }
        })
        .filter((e): e is { checkpoint: number; boardIndex: number; seconds: number } => e !== null)
        .sort((a, b) => a.checkpoint - b.checkpoint || a.boardIndex - b.boardIndex)
      console.log(
        `[DEBUG_DUMP_BEST_TIMES] ${parsed.length} recorded times:\n` +
          parsed.map((e) => `Checkpoint ${e.checkpoint} Board ${e.boardIndex + 1}: ${e.seconds.toFixed(1)}s`).join('\n')
      )
    })
    room.send('requestAllBestTimes', {})
  }

  if (DEBUG_TRIGGER_BACKUP) {
    room.onMessage('backupComplete', (data) => {
      console.log(`[DEBUG_TRIGGER_BACKUP] Snapshot saved as '${data.snapshotKey}' (${data.playerCount} player(s))`)
    })
    room.send('requestBackup', {})
  }
}

// The per-frame game system. Registered right after the UI renderer, same order as before.
export function startGameLoop() {
  const tick = (dt: number) => {
    elapsedTime += dt
    updateFightSounds()
    updateScoreCountSounds()
    updatePickTimer()
    updateFightMusic()
    setMaxCritters(getMaxCritters())
    if (!progressLoaded && room.isReady() && elapsedTime - progressRequestedAt >= PROGRESS_RETRY_S) {
      progressRequestedAt = elapsedTime
      room.send('requestProgress', {})
    }
    const wasInPlayArea = playerInPlayArea
    playerInPlayArea = isPlayerInPlayArea()
    const wasFightButton = mainButtonIsFight
    mainButtonIsFight = isAtFightTable() && hasOneOfEachType()
    // The spinner calls attention to the button when it shows up and when it changes.
    if (playerInPlayArea && (!wasInPlayArea || mainButtonIsFight !== wasFightButton)) {
      playButtonSpinnerUntil = elapsedTime + PLAY_BUTTON_SPINNER_DURATION
    }
    if (Transform.get(engine.PlayerEntity).position.y < FALL_RESPAWN_Y) {
      if (!respawning) {
        respawning = true
        void movePlayerTo({ newRelativePosition: SPAWN_POSITION })
      }
    } else {
      respawning = false
    }
    if (!preloadWarmupDone && elapsedTime >= PRELOAD_WARMUP_SECONDS) {
      preloadWarmupDone = true
      if (preloadEntity !== null) engine.removeEntity(preloadEntity)
    }
    if (matchAnimStart !== null && elapsedTime - matchAnimStart >= MATCH_ANIM_DURATION) {
      matchAnimStart = null
    }
    if (countdownStart !== null && elapsedTime - countdownStart >= COUNTDOWN_TOTAL_DURATION) {
      countdownStart = null
      playBoardMusic()
    }
    // A wrong pair hides together, timed from its second card; a first card waits open for its second.
    if (revealedUnmatched.length === 2) {
      const secondFlippedAt = revealedUnmatched[1].flippedAt
      if (secondFlippedAt !== null && elapsedTime - secondFlippedAt >= FLIP_TIMEOUT) {
        for (const cell of revealedUnmatched) hideCell(cell)
        revealedUnmatched = []
      }
    }

    updateCelebrationCamera(dt)
    updateTutorialChase(dt)
    updatePlayerFloorSpinner(dt)

    if (screen === 'board' && !gameOver && !won && countdownStart === null) {
      timeRemaining = Math.max(0, timeRemaining - dt)
      if (timeRemaining === 0) {
        gameOver = true
        hidePlayerFloorSpinner()
        stopBoardMusic()
        playTimeoutSound()
        triggerDefeatEmote()
        endScreenShownAt = elapsedTime
      }
    }

    if (toastPhase === 'findMonster') {
      updatePrizeChase(dt)
      timeRemaining = getPrizeChaseSecondsRemaining()
    }

    // gameOver ("Time's up") auto-close - endScreenShownAt is only ever set by that path now, the
    // win sequence's own timing runs entirely on the toast state below.
    if (endScreenShownAt !== null && elapsedTime - endScreenShownAt >= END_SCREEN_DURATION) {
      screen = 'checkpointSelect'
      previousScreen = null
      playAmbientMusic()
      won = false
      gameOver = false
      checkpointComplete = false
      endScreenShownAt = null
    }

    if (toastExitStartedAt !== null && elapsedTime - toastExitStartedAt >= TOAST_EXIT_DURATION) {
      const afterHide = toastExitCallback
      resetToastState()
      afterHide?.()
    }

    if (
      toastPhase === 'boardComplete' &&
      toastExitStartedAt === null &&
      toastPhaseStartedAt !== null &&
      elapsedTime - toastPhaseStartedAt >= BOARD_COMPLETE_STAY_DURATION
    ) {
      if (checkpointComplete) {
        // Hands off from the "Board complete!" toast to the in-world chase.
        hideToast(() => {
          stopBoardMusic()
          playTickingSound()
          const wonCollection = getCollectionForSlot(wonMonsterQuadrant)
          // Each collection's first monster may be a player's first encounter with the catch mechanic, so it gets a
          // one-shot tutorial cinematic (rotate to face camp.gltf, fixed monster spot, over-the-
          // shoulder camera + letterbox bars + monster_dialog) alongside the normal chase start -
          // see tutorialChase.ts. Only until the player has caught that monster once.
          const needsTutorial = wonMonsterQuadrant === wonCollection.start && !collectedMonsters[wonMonsterQuadrant]
          const tutorialMonsterSpawnPos = needsTutorial ? startTutorialCinematic() : null
          startPrizeChase(
            currentCheckpoint,
            {
              image: wonCollection.prizeImage,
              gridCols: wonCollection.prizeGridCols,
              gridRows: wonCollection.prizeGridRows,
              localIndex: wonMonsterQuadrant - wonCollection.start
            },
            handlePrizeCaught,
            handlePrizeChaseFailed,
            handlePrizeMissed,
            tutorialMonsterSpawnPos ?? undefined
          )
          if (tutorialMonsterSpawnPos !== null) {
            const monsterEntity = getCurrentBobAnchor()
            if (monsterEntity !== null) attachMonsterDialog(monsterEntity)
          }
          showToast('findMonster')
        })
      } else {
        hideToast(() => startBoard(currentCheckpoint, currentBoardIndex + 1))
      }
    }

    if (
      toastPhase === 'monsterCollected' &&
      toastExitStartedAt === null &&
      toastPhaseStartedAt !== null &&
      elapsedTime - toastPhaseStartedAt >= MONSTER_COLLECTED_STAY_DURATION
    ) {
      hideToast(() => {
        resetToIdleAfterChase('inventory')
        // The Codex opens on the monster just caught, its card already open (type, level, story).
        const caughtSlot = currentCheckpoint - 1
        codexCollectionIndex = RESOLVED_COLLECTIONS.indexOf(getCollectionForSlot(caughtSlot))
        codexSelectedSlot = caughtSlot
      })
    }

    if (
      toastPhase === 'monsterNotCollected' &&
      toastExitStartedAt === null &&
      toastPhaseStartedAt !== null &&
      elapsedTime - toastPhaseStartedAt >= MONSTER_COLLECTED_STAY_DURATION
    ) {
      hideToast(() => resetToIdleAfterChase())
    }

    // Weekly Rewards claim: same stay as Monster Collected, then back to the Weekly Rewards panel
    // (now showing its claimed state) that was closed for the celebration.
    if (
      toastPhase === 'rewardClaimed' &&
      toastExitStartedAt === null &&
      toastPhaseStartedAt !== null &&
      elapsedTime - toastPhaseStartedAt >= MONSTER_COLLECTED_STAY_DURATION
    ) {
      hideToast(() => openWeeklyRewardsPanel())
    }

    // Only the front (oldest) item can possibly be due - everything behind it entered more
    // recently and hasn't reached its own duration yet.
    if (notificationStack.length > 0 && elapsedTime - notificationStack[0].enteredAt >= NOTIFICATION_DURATION_SEC) {
      notificationStack.shift()
    }
  }
  engine.addSystem((dt: number) => guard('uiSystem', () => tick(dt)))
}

function pushNotification(event: NotificationEvent) {
  prefetchLeaderboardFaces([event.address])
  notificationStack.push({ id: notificationIdCounter++, event, enteredAt: elapsedTime })
  if (notificationStack.length > NOTIFICATION_MAX_VISIBLE) notificationStack.shift()
}

// Debug panel: fills the activity feed with made-up events, on this client only (or empties it). Short
// names with wide letters, one as long as names get, and the longest kind of second line.
export function debugToggleNotifications() {
  if (notificationStack.length > 0) {
    notificationStack.length = 0
    return
  }
  const [first, second, third, fourth] = DEBUG_FAKE_RIVAL_ENTRIES.filter((rival) => rival.faceAddress.startsWith('0x')).map((rival) => rival.faceAddress)
  pushNotification({ playerName: 'Ryumi', address: first, kind: 'points', amount: 23, checkpoint: 0 })
  pushNotification({ playerName: 'Enteniu m', address: second, kind: 'points', amount: 47, checkpoint: 0 })
  pushNotification({ playerName: 'WWWMMM', address: third, kind: 'captured', amount: 0, checkpoint: 21 })
  pushNotification({ playerName: 'MonsterHunter99#a1b2', address: fourth, kind: 'bestTime', amount: 0, checkpoint: 0 })
}

export function showCheckpointSelect() {
  if (screen === 'board') previousScreen = 'board'
  screen = 'checkpointSelect'
  // Open on the season's featured collection.
  selectorCollectionIndex = RESOLVED_COLLECTIONS.indexOf(getFeaturedCollection())
  selectorCheckpoint = null
}

// Which collection the level selector shows (index into RESOLVED_COLLECTIONS); the arrows step it.
export let selectorCollectionIndex = 0
// The level picked in it, for its play button; null = the collection's next one (getNextCheckpoint).
export let selectorCheckpoint: number | null = null

export function selectCheckpoint(checkpoint: number) {
  selectorCheckpoint = checkpoint
}

export function stepSelectorCollection(delta: number) {
  const count = getPublishedCollectionCount()
  selectorCollectionIndex = (selectorCollectionIndex + delta + count) % count
  selectorCheckpoint = null
}

// Play is now the only way into the game (the header's checkpoint-select icon is gone). A player
// who hasn't caught anything yet drops straight into the featured collection's first level (the
// selector would just be an extra tap); after that, the selector opens so they can pick.
export function handlePlayPressed() {
  if (collectedMonsters.some((caught) => caught)) showCheckpointSelect()
  else startCheckpoint(getFeaturedCollection().start + 1)
}

// Chase succeeded: grant the collection (mirrors what reportBoardTime's checkpointComplete used
// to do client-side, now deferred until the player actually catches the prize), hand off from the
// "find the monster" toast to "monster collected", and let the player start another round once
// that toast's own timer closes it (see the system loop).
export function handlePrizeCaught() {
  collectedMonsters[currentCheckpoint - 1] = true
  collectionCounts[currentCheckpoint - 1]++
  room.send('reportMonsterCaught', { playerName: getPlayer()?.name ?? 'Unknown', checkpoint: currentCheckpoint })
  stopTickingSound()
  playPrizeSound()
  // Was 180 (the sweep's opposite half) so it picked up where the board-win orbit (0deg->180deg)
  // left off - but the catch now happens much later, disconnected from that shot, and 180deg
  // showed the player's back instead of their front. Same start as the board-win orbit fixes it.
  triggerCelebrationCamera('fistpump', 0, false)
  hideToast(() => showToast('monsterCollected'))
}

// Chase failed (ran out of attempts): no collection is granted - the player can replay the
// checkpoint's boards to try catching the monster again.
export function handlePrizeChaseFailed() {
  stopTickingSound()
  playTimeoutSound()
  triggerDefeatEmote()
  hideToast(() => showToast('monsterNotCollected'))
}

// A hop timed out and the prize moved to a new spot without being caught: shake the "find the
// monster" toast and play a dedicated sound for it (distinct from the board-match fail sound).
export function handlePrizeMissed() {
  playLoseAChanceSound()
  triggerToastShake()
}

export function resetToIdleAfterChase(nextScreen: Screen = 'hidden') {
  screen = nextScreen
  previousScreen = null
  playAmbientMusic()
  won = false
  gameOver = false
  checkpointComplete = false
  endScreenShownAt = null
}

export function startBoard(checkpoint: number, boardIndex: number) {
  const config = CHECKPOINTS[checkpoint - 1].boards[boardIndex]
  currentCheckpoint = checkpoint
  currentBoardIndex = boardIndex
  COLS = config.cols
  ROWS = config.rows
  GAME_DURATION = config.duration
  FLIP_TIMEOUT = config.flipTimeout
  SCORE_MULTIPLIER = config.scoreMultiplier

  const collection = getCollectionForCheckpoint(checkpoint)
  currentCardImage = collection.cardImage
  currentCardGrid = collection.cardGrid

  cells = buildCells()
  revealedUnmatched = []
  screen = 'board'
  previousScreen = null
  timeRemaining = GAME_DURATION
  gameOver = false
  won = false
  checkpointComplete = false
  stopPrizeChase()
  stopTickingSound()
  resetToastState()
  errors = 0
  matchStreak = 0
  score = 0
  endScreenShownAt = null
  countdownStart = elapsedTime
  playCountdownSound()
  room.send('requestBestTime', { checkpoint, boardIndex })
}

export function startCheckpoint(checkpoint: number) {
  // The selector opens by itself when the level is lost or left: on that level, to try again.
  selectorCollectionIndex = RESOLVED_COLLECTIONS.indexOf(getCollectionForCheckpoint(checkpoint))
  selectorCheckpoint = checkpoint
  showPlayerFloorSpinner()
  startBoard(checkpoint, 0)
}

export function closeBoard() {
  hidePlayerFloorSpinner()
  stopBoardMusic()
  playAmbientMusic()
  screen = 'checkpointSelect'
  previousScreen = null
  gameOver = false
  won = false
  checkpointComplete = false
  stopPrizeChase()
  stopTickingSound()
  resetToastState()
  endScreenShownAt = null
  countdownStart = null
}

export function closeCheckpointSelect() {
  screen = previousScreen === 'board' ? 'board' : 'hidden'
  previousScreen = null
}

// Leaderboard, Monster Codex, Battle and Weekly Rewards are mutually exclusive: opening one closes
// whichever other is open. Switching between Codex and Leaderboard keeps previousScreen, so closing
// the second one still returns to the board if the first was opened over it.
export function closeCodexOrLeaderboard() {
  if (screen === 'battle') closeBattle()
  else if (screen === 'inventory' || screen === 'leaderboard' || screen === 'challenges') closeInventory()
}

// The win sequence (toasts + monster chase) and the "Time's up" screen run on their own timers and
// can't pause: a Codex/Leaderboard opened over them got drawn under the toast and then yanked away
// (or left a stale previousScreen that brought back a dead board on close). Ignore opens meanwhile.
export function isBoardSequenceRunning(): boolean {
  return toastPhase !== null || gameOver
}

export function showInventory() {
  if (isBoardSequenceRunning()) return
  closeWeeklyRewardsPanel()
  if (screen === 'board') previousScreen = 'board'
  screen = 'inventory'
  // Open on the season's featured collection, on its first monster caught.
  codexCollectionIndex = RESOLVED_COLLECTIONS.indexOf(getFeaturedCollection())
  codexSelectedSlot = getDefaultCodexSlot(codexCollectionIndex)
}

export function closeInventory() {
  screen = previousScreen === 'board' ? 'board' : 'hidden'
  previousScreen = null
  codexSelectedSlot = null
}

// Which collection the Codex shows (index into RESOLVED_COLLECTIONS; the arrows step it) and which
// of its monsters the details panel shows (a global slot; null while it's closed).
export let codexCollectionIndex = 0
export let codexSelectedSlot: number | null = null

export function stepCodexCollection(delta: number) {
  const count = getPublishedCollectionCount()
  codexCollectionIndex = (codexCollectionIndex + delta + count) % count
  codexSelectedSlot = getDefaultCodexSlot(codexCollectionIndex)
}

export function selectCodexSlot(slot: number | null) {
  codexSelectedSlot = slot
}

// A collection's first monster caught, or its first monster if none is.
export function getDefaultCodexSlot(collectionIndex: number): number {
  const collection = RESOLVED_COLLECTIONS[collectionIndex] ?? RESOLVED_COLLECTIONS[0]
  for (let slot = collection.start; slot <= collection.end; slot++) if (collectedMonsters[slot]) return slot
  return collection.start
}

// The Codex's PLAY LEVEL button: the level that awards the monster, as the level selector would
// start it - only when it's unlocked and the player is in the camp (where Collect shows).
export function canPlayCodexLevel(slot: number): boolean {
  return playerInPlayArea && !isBoardSequenceRunning() && isCheckpointUnlocked(slot + 1)
}

export function playCodexLevel(slot: number) {
  if (!canPlayCodexLevel(slot)) return
  codexSelectedSlot = null
  startCheckpoint(slot + 1)
}

export function showLeaderboard() {
  if (isBoardSequenceRunning()) return
  closeWeeklyRewardsPanel()
  if (screen === 'board') previousScreen = 'board'
  screen = 'leaderboard'
  leaderboardTab = 'memory'
  prefetchLeaderboardFaces([getPlayer()?.userId ?? ''])
  room.send('requestMySeasonRank', {})
}

// The Rankings window's tab: the season's Memory Match leaderboard, or the weekly battle ranking (one
// table per rank).
export type LeaderboardTab = 'memory' | 'battle'
export let leaderboardTab: LeaderboardTab = 'memory'

export function setLeaderboardTab(tab: LeaderboardTab) {
  leaderboardTab = tab
  if (tab === 'battle') openBattleRanking()
}

export function closeLeaderboard() {
  screen = previousScreen === 'board' ? 'board' : 'hidden'
  previousScreen = null
}

// Battle screen: the defence team, the rival selector, the fight and the history.
// Locked (the corner button shows a padlock) until one monster of each type is caught.
export function showBattle() {
  if (isBoardSequenceRunning() || !hasOneOfEachType()) return
  closeWeeklyRewardsPanel()
  if (screen === 'board') previousScreen = 'board'
  screen = 'battle'
  cancelEditTeam()
  resetBattleView()
}

// FIGHT button shown at a fight table (in place of COLLECT): straight to the rival selector.
export function showBattleRivals() {
  showBattle()
  if (screen === 'battle') openRivalsAtOwnRank()
}

// Weekly challenges (shared/challenges.ts): progress only for now.
export function showChallenges() {
  if (isBoardSequenceRunning()) return
  closeWeeklyRewardsPanel()
  if (screen === 'board') previousScreen = 'board'
  screen = 'challenges'
}

export function closeChallenges() {
  screen = previousScreen === 'board' ? 'board' : 'hidden'
  previousScreen = null
}

export function closeBattle() {
  abandonLiveFight()
  cancelEditTeam()
  resetBattleView()
  screen = previousScreen === 'board' ? 'board' : 'hidden'
  previousScreen = null
}

// The fight result's X: out of the fight, to the battle ranking on the player's own rank.
export function closeFightToRanking() {
  closeBattle()
  showLeaderboard()
  setLeaderboardTab('battle')
}

// The welcome panel and combat tutorial (game/tutorial.ts), in their own window. Opened over nothing
// (first visit) or from the Battle screen's "How to battle"; closing returns there.
export function showTutorialScreen() {
  closeWeeklyRewardsPanel()
  cancelEditTeam()
  resetBattleView()
  screen = 'tutorial'
  previousScreen = null
}

export function closeTutorialScreen(returnToBattle: boolean) {
  resetBattleView()
  screen = 'hidden'
  previousScreen = null
  if (returnToBattle) showBattle()
}
