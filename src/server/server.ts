import { engine } from '@dcl/sdk/ecs'
import { Storage } from '@dcl/sdk/server'
import { room } from '../shared/messages'
import checkpointsData from '../checkpoints.json'
import { setupTeams } from './teams'
import { weekIdFor } from '../shared/weeks'
import { isCollectionPublished, seasonFor } from '../shared/seasons'
import { RESOLVED_COLLECTIONS, getCollectionForCheckpoint } from '../game/collections'
import { capturesAfterLoss } from '../shared/combat'
import { PLAYTEST_STARTER_MONSTERS } from '../debugFlags'
import { setupBattle } from './battle'
import { setupLanguage } from './language'
import { countChallenge, setupChallenges } from './challenges'
import { setupTutorial } from './tutorial'
import { getDebugMonsters, setupDebugSettings } from './debugSettings'
import { WEEKLY_EARLY_SLOTS, WEEKLY_REQUIRED_DAYS, WeeklyRewardsRecord, claimWeeklyReward, dayIdFor, getWeeklyRecord, registerLevelComplete } from './weeklyRewards'

// One leaderboard per week, each under its own key. Past weeks are simply never read again - they
// stay archived in storage for a future history screen or prize payout.
const LEADERBOARD_KEY_PREFIX = 'leaderboard-'
const LEADERBOARD_TOP_N = 10
// Running per-wallet total across every week, never reset. Deliberately outside the
// LEADERBOARD_KEY_PREFIX namespace so it isn't picked up by the weekly prefix scans below
// (backfillAllTime's own scan, requestBackup's).
const ALL_TIME_KEY = 'alltime-leaderboard'
// One leaderboard per season (shared/seasons.ts), keyed by its number; also outside that namespace.
const SEASON_KEY_PREFIX = 'season-leaderboard-'
const SERVER_TICK_INTERVAL = 1 // seconds between heartbeat broadcasts
const NO_BEST_TIME = -1
const TOTAL_CHECKPOINTS = checkpointsData.length
const PROGRESS_KEY = 'progress'
const BEST_TIME_KEY_PREFIX = 'bestTime-'
// Same wallet listed in scene.json's logsPermissions - only this address may trigger requestBackup.
const OWNER_ADDRESS = '0x4B538E1E044922aec2F428EC7E17A99f44205fF9'
// Every wallet the server has ever seen a message from, so requestBackup knows whose player
// storage to dump (player storage has no "list all addresses" API). Persisted under this key so
// the list survives a server restart.
const KNOWN_PLAYERS_KEY = 'known-players'

// Highest level (1-based) the player has won, i.e. caught its monster - 0 if none yet. Levels
// unlock in order, so this also means every level below it was won.
function highestWonLevel(progress: PlayerProgress): number {
  return progress.collectedMonsters.lastIndexOf(true) + 1
}

function bestTimeKey(checkpoint: number, boardIndex: number): string {
  return `${BEST_TIME_KEY_PREFIX}${checkpoint}-${boardIndex}`
}


interface LeaderboardEntry {
  playerName: string
  score: number
}

type LeaderboardMap = Record<string, LeaderboardEntry> // keyed by wallet address

interface PlayerProgress {
  highestUnlockedCheckpoint: number
  collectedMonsters: boolean[]
  collectionCounts: number[]
}

// The progress the game sees: the saved one plus the debug panel's monsters in a preview, or the
// playtest starter pack (server/debugSettings.ts getDebugMonsters) - the first
// PLAYTEST_STARTER_MONSTERS of each collection, or all of them; each caught at least once. A copy:
// never saved.
async function getShownProgress(address: string): Promise<PlayerProgress> {
  const progress = await getPlayerProgress(address)
  const extra = await getDebugMonsters(address)
  if (extra === 'none') return progress
  const shown: PlayerProgress = { ...progress, collectedMonsters: [...progress.collectedMonsters], collectionCounts: [...progress.collectionCounts] }
  for (const collection of RESOLVED_COLLECTIONS) {
    const last = extra === 'all' ? collection.end : Math.min(collection.end, collection.start + PLAYTEST_STARTER_MONSTERS - 1)
    for (let slot = collection.start; slot <= last; slot++) {
      shown.collectedMonsters[slot] = true
      shown.collectionCounts[slot] = Math.max(1, shown.collectionCounts[slot] ?? 0)
    }
  }
  return shown
}

function defaultProgress(): PlayerProgress {
  return {
    highestUnlockedCheckpoint: 1,
    collectedMonsters: new Array(TOTAL_CHECKPOINTS).fill(false),
    collectionCounts: new Array(TOTAL_CHECKPOINTS).fill(0)
  }
}

// In-memory per-player progress, cached by the PROMISE (not just the resolved value) so
// back-to-back reportBoardTime calls for the same player (e.g. clearing checkpoints 1, 2, 3 in
// quick succession) all await the same in-flight fetch and mutate the same object, instead of
// each doing its own Storage.player.get and clobbering each other's writes on save - the read/set
// race that was dropping all but the last checkpoint completed in a burst.
const progressCache = new Map<string, Promise<PlayerProgress>>()

// Brings progress saved by an earlier version up to the current level list (design/data-v2.md, V1
// compatibility). When a collection is appended:
// - the per-slot arrays saved with fewer levels are padded to TOTAL_CHECKPOINTS;
// - a player who had caught the monster of what was then the last level stayed on it (catching it
//   didn't unlock a next level that didn't exist yet), so the level after it unlocks now.
// Only fixes the in-memory copy; it's saved with the player's next catch.
function normalizeProgress(progress: PlayerProgress): PlayerProgress {
  for (let slot = progress.collectedMonsters.length; slot < TOTAL_CHECKPOINTS; slot++) progress.collectedMonsters[slot] = false
  for (let slot = progress.collectionCounts.length; slot < TOTAL_CHECKPOINTS; slot++) progress.collectionCounts[slot] = 0
  const highest = progress.highestUnlockedCheckpoint
  if (progress.collectedMonsters[highest - 1] === true && highest < TOTAL_CHECKPOINTS) {
    progress.highestUnlockedCheckpoint = highest + 1
  }
  return progress
}

function getPlayerProgress(address: string): Promise<PlayerProgress> {
  let progress = progressCache.get(address)
  if (!progress) {
    progress = (async () => normalizeProgress((await Storage.player.get<PlayerProgress>(address, PROGRESS_KEY)) ?? defaultProgress()))()
    progressCache.set(address, progress)
  }
  return progress
}

// In-memory mirror of KNOWN_PLAYERS_KEY, cached by PROMISE (same reasoning as progressCache above)
// so back-to-back messages from players not yet loaded all await the same in-flight read instead of
// each writing their own partial view back and clobbering one another.
let knownPlayers: Promise<Set<string>> | null = null

function trackPlayer(address: string): void {
  void (async () => {
    if (!knownPlayers) {
      knownPlayers = (async () => new Set(((await Storage.get<string[]>(KNOWN_PLAYERS_KEY)) ?? [])))()
    }
    const players = await knownPlayers
    if (players.has(address)) return
    players.add(address)
    await Storage.set(KNOWN_PLAYERS_KEY, [...players])
  })()
}

// Builds the initial all-time total by summing every archived weekly leaderboard (including
// migrated weeks) the first time ALL_TIME_KEY doesn't exist yet - after that it's only ever
// incremented directly by reportScore, never recomputed from the weeks again.
async function backfillAllTime(): Promise<LeaderboardMap> {
  const allTime: LeaderboardMap = {}
  let offset = 0
  for (;;) {
    const { data, pagination } = await Storage.getValues({ prefix: LEADERBOARD_KEY_PREFIX, limit: 100, offset })
    for (const { value } of data) {
      for (const [address, entry] of Object.entries(value as LeaderboardMap)) {
        allTime[address] = { playerName: entry.playerName, score: (allTime[address]?.score ?? 0) + entry.score }
      }
    }
    offset += data.length
    if (data.length === 0 || offset >= pagination.total) break
  }
  await Storage.set(ALL_TIME_KEY, allTime)
  console.log(`[Server] All-time leaderboard backfilled from ${offset} week(s), ${Object.keys(allTime).length} player(s)`)
  return allTime
}

export async function startServer() {
  // These handlers go first, before the Storage reads below: a message that arrives with no handler
  // yet is dropped, and a client asks for its data only once, as soon as it joins.
  room.onMessage('requestWeeklyRewards', async (_data, context) => {
    if (!context) return
    trackPlayer(context.from)
    sendWeeklyRewards(context.from, await getWeeklyRecord(context.from, weekIdFor(Date.now())))
  })

  room.onMessage('claimWeeklyReward', async (data, context) => {
    if (!context) return
    trackPlayer(context.from)
    const weekId = weekIdFor(Date.now())
    room.send('weeklyRewardClaimResult', await claimWeeklyReward(context.from, data.playerName, weekId), { to: [context.from] })
    sendWeeklyRewards(context.from, await getWeeklyRecord(context.from, weekId))
  })

  setupTeams(async (address) => (await getShownProgress(address)).collectedMonsters, trackPlayer)
  setupChallenges(trackPlayer)
  setupLanguage(trackPlayer)
  setupTutorial(async (address) => ((await Storage.player.get<PlayerProgress>(address, PROGRESS_KEY)) ?? null) !== null, trackPlayer)
  setupDebugSettings(async (address) => room.send('progressUpdate', await getShownProgress(address), { to: [address] }))
  setupBattle({
    trackPlayer,
    getCollectionCounts: async (address) => (await getShownProgress(address)).collectionCounts,
    getCollectedMonsters: async (address) => (await getShownProgress(address)).collectedMonsters,
    losePower: async (address, slots) => {
      const progress = await getPlayerProgress(address)
      const weakened = slots.filter((slot) => capturesAfterLoss(progress.collectionCounts[slot]) < progress.collectionCounts[slot])
      if (weakened.length === 0) return []
      for (const slot of weakened) progress.collectionCounts[slot] = capturesAfterLoss(progress.collectionCounts[slot])
      await Storage.player.set(address, PROGRESS_KEY, progress)
      room.send('progressUpdate', await getShownProgress(address), { to: [address] })
      return weakened
    }
  })

  room.onMessage('requestProgress', async (_data, context) => {
    if (!context) return
    trackPlayer(context.from)
    room.send('progressUpdate', await getShownProgress(context.from), { to: [context.from] })
  })

  let currentWeekId = weekIdFor(Date.now())
  let leaderboard: LeaderboardMap = (await Storage.get<LeaderboardMap>(LEADERBOARD_KEY_PREFIX + currentWeekId)) ?? {}
  let allTime: LeaderboardMap = (await Storage.get<LeaderboardMap>(ALL_TIME_KEY)) ?? (await backfillAllTime())
  let currentSeason = seasonFor(Date.now())
  let seasonBoard: LeaderboardMap = (await Storage.get<LeaderboardMap>(SEASON_KEY_PREFIX + currentSeason)) ?? {}
  // Per-wallet highestWonLevel for everyone on the all-time board (which includes everyone on the
  // weekly one), shown as both boards' Level column and used to break score ties. Kept current by
  // reportMonsterCaught; a wallet not loaded yet just shows 0.
  const levels = new Map<string, number>()

  // Never throws: a failed read leaves the wallet at 0 and is dropped from progressCache, so the
  // next getPlayerProgress retries instead of reusing the rejected promise.
  async function loadLevel(address: string): Promise<void> {
    try {
      levels.set(address, highestWonLevel(await getPlayerProgress(address)))
    } catch (error) {
      progressCache.delete(address)
      console.log(`[Server] Could not load level for ${address}: ${error}`)
    }
  }

  // The wallets actually shown on either board (top N by score) load first, in parallel - at most
  // 2 x LEADERBOARD_TOP_N reads - and requestLeaderboard waits on this, so a player joining right
  // after a restart sees real levels instead of a board full of 0s.
  const shownLevelsLoaded = Promise.all(
    [...new Set([...topAddresses(leaderboard), ...topAddresses(allTime), ...topAddresses(seasonBoard)])].map(loadLevel)
  )

  // Then everyone else in the background, one wallet at a time, so the handlers below are registered
  // right away instead of waiting on ~100 player-storage reads. Re-broadcasts once done.
  void (async () => {
    await shownLevelsLoaded
    for (const address of Object.keys(allTime)) if (!levels.has(address)) await loadLevel(address)
    broadcastLeaderboard(leaderboard, currentWeekId, levels)
    broadcastAllTimeLeaderboard(allTime, levels)
    broadcastSeasonLeaderboard(seasonBoard, currentSeason, levels)
    console.log(`[Server] Levels loaded for ${levels.size} player(s)`)
  })()

  // Swaps in the new week's (empty, or whatever another instance already wrote) table once the clock
  // crosses Monday 10:00 UTC. currentWeekId is updated before the await so a second call from the
  // next tick returns early instead of racing this one.
  async function rolloverIfNeeded(): Promise<void> {
    const season = seasonFor(Date.now())
    if (season !== currentSeason) {
      currentSeason = season
      seasonBoard = (await Storage.get<LeaderboardMap>(SEASON_KEY_PREFIX + season)) ?? {}
      broadcastSeasonLeaderboard(seasonBoard, currentSeason, levels)
      console.log(`[Server] Season leaderboard rolled over to season ${season}`)
    }
    const weekId = weekIdFor(Date.now())
    if (weekId === currentWeekId) return
    currentWeekId = weekId
    leaderboard = (await Storage.get<LeaderboardMap>(LEADERBOARD_KEY_PREFIX + weekId)) ?? {}
    broadcastLeaderboard(leaderboard, currentWeekId, levels)
    console.log(`[Server] Leaderboard rolled over to week ${weekId}`)
  }

  room.onMessage('reportScore', async (data, context) => {
    if (!context) return
    trackPlayer(context.from)
    await rolloverIfNeeded()
    const address = context.from
    const previousScore = leaderboard[address]?.score ?? 0
    leaderboard[address] = { playerName: data.playerName, score: previousScore + data.points }
    const previousAllTimeScore = allTime[address]?.score ?? 0
    allTime[address] = { playerName: data.playerName, score: previousAllTimeScore + data.points }
    if (currentSeason > 0) seasonBoard[address] = { playerName: data.playerName, score: (seasonBoard[address]?.score ?? 0) + data.points }
    if (!levels.has(address)) await loadLevel(address)

    await Storage.set(LEADERBOARD_KEY_PREFIX + currentWeekId, leaderboard)
    await Storage.set(ALL_TIME_KEY, allTime)
    if (currentSeason > 0) await Storage.set(SEASON_KEY_PREFIX + currentSeason, seasonBoard)
    broadcastLeaderboard(leaderboard, currentWeekId, levels)
    broadcastAllTimeLeaderboard(allTime, levels)
    broadcastSeasonLeaderboard(seasonBoard, currentSeason, levels)
    room.send('playerNotification', { playerName: data.playerName, address, kind: 'points', amount: data.points, checkpoint: 0 })
    console.log(`[Server] ${data.playerName} (${address}) +${data.points} pts -> ${leaderboard[address].score} (all-time ${allTime[address].score})`)
  })

  void shownLevelsLoaded.then(() => {
    broadcastLeaderboard(leaderboard, currentWeekId, levels)
    broadcastAllTimeLeaderboard(allTime, levels)
    broadcastSeasonLeaderboard(seasonBoard, currentSeason, levels)
  })

  room.onMessage('requestLeaderboard', async (_data, context) => {
    if (!context) return
    trackPlayer(context.from)
    await shownLevelsLoaded
    broadcastLeaderboard(leaderboard, currentWeekId, levels, [context.from])
    broadcastAllTimeLeaderboard(allTime, levels, [context.from])
    broadcastSeasonLeaderboard(seasonBoard, currentSeason, levels, [context.from])
  })

  room.onMessage('requestMySeasonRank', async (_data, context) => {
    if (!context) return
    trackPlayer(context.from)
    await rolloverIfNeeded()
    if (!levels.has(context.from)) await loadLevel(context.from)
    const position = sortedEntries(seasonBoard, levels).findIndex((entry) => entry.address === context.from) + 1
    room.send(
      'mySeasonRankUpdate',
      { position, score: seasonBoard[context.from]?.score ?? 0, level: levels.get(context.from) ?? 0 },
      { to: [context.from] }
    )
  })

  room.onMessage('requestMyScore', async (_data, context) => {
    if (!context) return
    trackPlayer(context.from)
    await rolloverIfNeeded()
    room.send('myScoreUpdate', { score: leaderboard[context.from]?.score ?? 0 }, { to: [context.from] })
  })

  room.onMessage('requestBestTime', async (data, context) => {
    if (!context) return
    trackPlayer(context.from)
    const key = bestTimeKey(data.checkpoint, data.boardIndex)
    const best = await Storage.player.get<number>(context.from, key)
    room.send(
      'personalBestUpdate',
      { checkpoint: data.checkpoint, boardIndex: data.boardIndex, bestTimeSeconds: best ?? NO_BEST_TIME },
      { to: [context.from] }
    )
  })

  room.onMessage('reportBoardTime', async (data, context) => {
    if (!context) return
    trackPlayer(context.from)
    // The level's last board won completes the level (weekly challenges).
    if (data.boardIndex === (checkpointsData[data.checkpoint - 1]?.boards.length ?? 0) - 1) {
      await countChallenge(context.from, 'levelsCompleted')
    }
    const key = bestTimeKey(data.checkpoint, data.boardIndex)
    const current = await Storage.player.get<number>(context.from, key)
    // Only a strictly better time than an existing record counts as "new best" - the very first
    // clear of a board always has current === null, so it doesn't fire a notification.
    const isNewBest = current !== null && data.timeSeconds < current
    const best = current === null || data.timeSeconds < current ? data.timeSeconds : current
    if (best !== current) await Storage.player.set(context.from, key, best)
    room.send(
      'personalBestUpdate',
      { checkpoint: data.checkpoint, boardIndex: data.boardIndex, bestTimeSeconds: best },
      { to: [context.from] }
    )
    if (isNewBest) {
      room.send('playerNotification', { playerName: data.playerName, address: context.from, kind: 'bestTime', amount: 0, checkpoint: 0 })
    }
  })

  room.onMessage('reportMonsterCaught', async (data, context) => {
    if (!context) return
    trackPlayer(context.from)
    // A collection whose season hasn't started can't be played yet (shared/seasons.ts).
    if (!isCollectionPublished(getCollectionForCheckpoint(data.checkpoint).id, Date.now())) return
    await countChallenge(context.from, 'monstersCaught')
    const progress = await getPlayerProgress(context.from)
    progress.collectedMonsters[data.checkpoint - 1] = true
    progress.collectionCounts[data.checkpoint - 1] = (progress.collectionCounts[data.checkpoint - 1] ?? 0) + 1
    if (data.checkpoint === progress.highestUnlockedCheckpoint && progress.highestUnlockedCheckpoint < TOTAL_CHECKPOINTS) {
      progress.highestUnlockedCheckpoint++
    }
    await Storage.player.set(context.from, PROGRESS_KEY, progress)
    room.send('progressUpdate', await getShownProgress(context.from), { to: [context.from] })
    const level = highestWonLevel(progress)
    if (level !== (levels.get(context.from) ?? 0)) {
      levels.set(context.from, level)
      if (leaderboard[context.from]) broadcastLeaderboard(leaderboard, currentWeekId, levels)
      if (allTime[context.from]) broadcastAllTimeLeaderboard(allTime, levels)
      if (seasonBoard[context.from]) broadcastSeasonLeaderboard(seasonBoard, currentSeason, levels)
    }
    room.send('playerNotification', { playerName: data.playerName, address: context.from, kind: 'captured', amount: 0, checkpoint: data.checkpoint })
    // Catching the monster is what completes a level (same definition as highestWonLevel), so it's
    // also the only thing that counts today toward Weekly Rewards - entering the scene, opening the
    // panel or starting a level without finishing it never reaches here.
    const now = Date.now()
    sendWeeklyRewards(context.from, await registerLevelComplete(context.from, weekIdFor(now), dayIdFor(now)))
  })

  // TEMP (duration calibration): dumps every bestTime-* key for the caller. Remove once
  // checkpoints.json durations have been recalibrated from a real playthrough.
  room.onMessage('requestAllBestTimes', async (_data, context) => {
    if (!context) return
    const { data } = await Storage.player.getValues(context.from, { prefix: BEST_TIME_KEY_PREFIX, limit: 200 })
    const entries = data.map(({ key, value }) => ({ key, seconds: value as number }))
    room.send('allBestTimesUpdate', { entries }, { to: [context.from] })
  })

  // Owner-only: consolidates every leaderboard week and every known player's progress/best-times
  // into one dated snapshot key, so the whole dataset can be pulled with a single
  // `sdk-commands storage scene get backup-<key>` instead of enumerating keys by hand.
  room.onMessage('requestBackup', async (_data, context) => {
    if (!context || context.from.toLowerCase() !== OWNER_ADDRESS.toLowerCase()) return

    const leaderboards: Record<string, LeaderboardMap> = {}
    let offset = 0
    for (;;) {
      const { data, pagination } = await Storage.getValues({ prefix: LEADERBOARD_KEY_PREFIX, limit: 100, offset })
      for (const { key, value } of data) leaderboards[key] = value as LeaderboardMap
      offset += data.length
      if (data.length === 0 || offset >= pagination.total) break
    }

    const players: Record<string, { progress: PlayerProgress; bestTimes: Record<string, number> }> = {}
    const knownAddresses = await (knownPlayers ?? Promise.resolve(new Set<string>()))
    for (const address of knownAddresses) {
      const progress = (await Storage.player.get<PlayerProgress>(address, PROGRESS_KEY)) ?? defaultProgress()
      const { data: bestTimeEntries } = await Storage.player.getValues(address, { prefix: BEST_TIME_KEY_PREFIX, limit: 200 })
      const bestTimes: Record<string, number> = {}
      for (const { key, value } of bestTimeEntries) bestTimes[key] = value as number
      players[address] = { progress, bestTimes }
    }

    const snapshotKey = `backup-${Date.now()}`
    await Storage.set(snapshotKey, { generatedAt: Date.now(), leaderboards, players })
    console.log(
      `[Server] Backup snapshot '${snapshotKey}': ${Object.keys(leaderboards).length} leaderboard week(s), ${Object.keys(players).length} player(s)`
    )
    room.send('backupComplete', { snapshotKey, playerCount: Object.keys(players).length }, { to: [context.from] })
  })

  let tick = 0
  let sinceLastTick = 0
  engine.addSystem((dt: number) => {
    sinceLastTick += dt
    if (sinceLastTick >= SERVER_TICK_INTERVAL) {
      sinceLastTick = 0
      tick++
      room.send('serverTick', { tick })
      // Rolls the week over on an idle room too, so players sitting in the scene across Monday
      // 10:00 UTC see the table clear instead of a stale one.
      void rolloverIfNeeded()
    }
  })
}

function sendWeeklyRewards(address: string, record: WeeklyRewardsRecord) {
  const { weekId, completedDays, progress, claimed } = record
  room.send(
    'weeklyRewardsUpdate',
    { weekId, completedDays, progress, requiredDays: WEEKLY_REQUIRED_DAYS, claimed, claimOrder: record.claimOrder ?? 0, earlySlots: WEEKLY_EARLY_SLOTS },
    { to: [address] }
  )
}

// Addresses of the top LEADERBOARD_TOP_N by score - the rows a board actually shows.
function topAddresses(board: LeaderboardMap): string[] {
  return Object.entries(board)
    .sort(([, a], [, b]) => b.score - a.score)
    .slice(0, LEADERBOARD_TOP_N)
    .map(([address]) => address)
}

function broadcastLeaderboard(leaderboard: LeaderboardMap, weekId: string, levels: Map<string, number>, to?: string[]) {
  const entries = Object.entries(leaderboard)
    .map(([address, entry]) => ({ ...entry, address, level: levels.get(address) ?? 0 }))
    // Score first; level only breaks ties.
    .sort((a, b) => b.score - a.score || b.level - a.level)
    .slice(0, LEADERBOARD_TOP_N)
  room.send('leaderboardUpdate', { weekId, entries }, to ? { to } : undefined)
}

function broadcastAllTimeLeaderboard(allTime: LeaderboardMap, levels: Map<string, number>, to?: string[]) {
  const entries = Object.entries(allTime)
    .map(([address, entry]) => ({ ...entry, address, level: levels.get(address) ?? 0 }))
    // Score first; level only breaks ties.
    .sort((a, b) => b.score - a.score || b.level - a.level)
    .slice(0, LEADERBOARD_TOP_N)
  room.send('leaderboardAllTimeUpdate', { entries }, to ? { to } : undefined)
}

function sortedEntries(board: LeaderboardMap, levels: Map<string, number>) {
  return Object.entries(board)
    .map(([address, entry]) => ({ ...entry, address, level: levels.get(address) ?? 0 }))
    // Score first; level only breaks ties.
    .sort((a, b) => b.score - a.score || b.level - a.level)
}

function broadcastSeasonLeaderboard(seasonBoard: LeaderboardMap, season: number, levels: Map<string, number>, to?: string[]) {
  const entries = sortedEntries(seasonBoard, levels).slice(0, LEADERBOARD_TOP_N)
  room.send('leaderboardSeasonUpdate', { season, entries }, to ? { to } : undefined)
}
