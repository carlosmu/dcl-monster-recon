import { Storage } from '@dcl/sdk/server'
import { room } from '../shared/messages'
import { getMonsterType } from '../game/collections'
import { type FightMonster, type FightTeam, TRAINING_RIVAL, levelFromCatches, resolveFight } from '../shared/combat'
import { getDefenders, getPlayerTeams, isTeamComplete } from './teams'
import { getRankName, starsFor } from '../shared/stars'
import { resetDayIdFor, weekIdFor } from '../shared/weeks'
import { countChallenge } from './challenges'
import { DEBUG_FAKE_RIVALS, DEBUG_FAKE_RIVAL_ENTRIES } from '../debugFlags'

// Async PvP (design/data-v2.md, section 4): the rival selector, the attack against a saved defence,
// the one-attack-per-rival-a-day limit and both players' fight history.
const HISTORY_KEY = 'battle-history'
// When the player last opened their history (ms): defences after it show as new.
const SEEN_KEY = 'battle-seen'
// Stars and fight counts (design/data-v2.md, section 5); the rank is derived from stars.
const STATS_KEY = 'battle'
// Weekly battle ranking (scene storage, one key per week): stars gained since Monday 10:00 UTC per
// player, with their current rank - the client shows one table per rank.
const WEEK_KEY_PREFIX = 'battle-week-'
const RANKING_TOP_N = 10

type BattleWeek = Record<string, { playerName: string; starsGained: number; rank: string }>
const DAILY_KEY = 'battle-daily'
const HISTORY_SIZE = 20

interface StoredFightMonster {
  slot: number
  type: string
  level: number
}

// What both players' history keeps for a fight. Replays only read it; the winner is never
// recomputed. stars is the change each side actually got (applyFight).
export interface FightRecord {
  id: string
  at: number
  mode: 'async' | 'live'
  attacker: { address: string; playerName: string; team: StoredFightMonster[] }
  defender: { address: string; playerName: string; team: StoredFightMonster[] }
  matchUps: { winner: string; reason: string }[]
  winner: string
  decidedBy: string
  stars: { attacker: number; defender: number }
}

interface BattleStats {
  stars: number
  wins: number
  losses: number
  draws: number
}

interface DailyAttacks {
  dayId: string
  targets: string[]
}

export interface BattleDeps {
  trackPlayer: (address: string) => void
  // The player's catches per monster slot, and the highest level they've won (0 = none).
  getCollectionCounts: (address: string) => Promise<number[]>
}

// Cached by promise per player, so two writes in a row mutate the same object (see teams.ts).
const historyCache = new Map<string, Promise<FightRecord[]>>()
const dailyCache = new Map<string, Promise<DailyAttacks>>()
const statsCache = new Map<string, Promise<BattleStats>>()
const weekCache = new Map<string, Promise<BattleWeek>>()

function getBattleWeek(weekId: string): Promise<BattleWeek> {
  let week = weekCache.get(weekId)
  if (!week) {
    week = (async () => (await Storage.get<BattleWeek>(WEEK_KEY_PREFIX + weekId)) ?? {})()
    weekCache.set(weekId, week)
  }
  return week
}

// One rank's table this week, best first.
function getRankTable(week: BattleWeek, rank: string): { address: string; playerName: string; starsGained: number }[] {
  return Object.keys(week)
    .filter((address) => week[address].rank === rank)
    .map((address) => ({ address, playerName: week[address].playerName, starsGained: week[address].starsGained }))
    .sort((a, b) => b.starsGained - a.starsGained)
}

// 1-based position of a player in their rank's table this week, 0 if not in it.
function getWeeklyPosition(week: BattleWeek, address: string): number {
  const entry = week[address]
  if (entry === undefined) return 0
  return getRankTable(week, entry.rank).findIndex((e) => e.address === address) + 1
}

async function addToBattleWeek(address: string, playerName: string, starsChange: number) {
  const week = await getBattleWeek(weekIdFor(Date.now()))
  const stats = await getBattleStats(address)
  const entry = week[address] ?? { playerName, starsGained: 0, rank: '' }
  entry.playerName = playerName
  entry.starsGained += starsChange
  entry.rank = getRankName(stats.stars)
  week[address] = entry
}

function getBattleStats(address: string): Promise<BattleStats> {
  let stats = statsCache.get(address)
  if (!stats) {
    stats = (async () => (await Storage.player.get<BattleStats>(address, STATS_KEY)) ?? { stars: 0, wins: 0, losses: 0, draws: 0 })()
    statsCache.set(address, stats)
  }
  return stats
}

// Applies one fight's result to a player's stats and returns the star change actually made (a
// loss at 0 stars changes nothing: stars never go below 0).
async function applyFight(address: string, winner: 'attacker' | 'defender' | 'none', side: 'attacker' | 'defender'): Promise<number> {
  const stats = await getBattleStats(address)
  const before = stats.stars
  stats.stars = Math.max(0, stats.stars + starsFor(winner, side))
  if (winner === 'none') stats.draws++
  else if (winner === side) stats.wins++
  else stats.losses++
  await Storage.player.set(address, STATS_KEY, stats)
  return stats.stars - before
}

async function sendBattleStats(address: string) {
  room.send('battleStatsUpdate', { ...(await getBattleStats(address)) }, { to: [address] })
}

function getHistory(address: string): Promise<FightRecord[]> {
  let history = historyCache.get(address)
  if (!history) {
    history = (async () => (await Storage.player.get<FightRecord[]>(address, HISTORY_KEY)) ?? [])()
    historyCache.set(address, history)
  }
  return history
}

// Today's attacks; a record from an earlier day reads as empty.
async function getDailyAttacks(address: string): Promise<DailyAttacks> {
  let daily = dailyCache.get(address)
  if (!daily) {
    daily = (async () => (await Storage.player.get<DailyAttacks>(address, DAILY_KEY)) ?? { dayId: '', targets: [] })()
    dailyCache.set(address, daily)
  }
  const record = await daily
  // The daily limit resets at 10:00 UTC, the same hour as the weekly rankings.
  const today = resetDayIdFor(Date.now())
  if (record.dayId !== today) {
    record.dayId = today
    record.targets = []
  }
  return record
}

async function addToHistory(address: string, record: FightRecord) {
  const history = await getHistory(address)
  history.unshift(record)
  history.length = Math.min(history.length, HISTORY_SIZE)
  await Storage.player.set(address, HISTORY_KEY, history)
}

function toFightTeam(slots: number[], collectionCounts: number[]): FightTeam {
  const monster = (slot: number): FightMonster => ({ slot, type: getMonsterType(slot), level: levelFromCatches(collectionCounts[slot] ?? 0) })
  return [monster(slots[0]), monster(slots[1]), monster(slots[2])]
}

const EMPTY_RESULT = {
  id: '',
  at: 0,
  attackerAddress: '',
  attackerName: '',
  attackerTeam: [],
  defenderAddress: '',
  defenderName: '',
  defenderTeam: [],
  matchUps: [],
  winner: '',
  decidedBy: '',
  attackerStars: 0,
  defenderStars: 0
}

function sendFightError(address: string, error: string) {
  room.send('fightResult', { ...EMPTY_RESULT, error }, { to: [address] })
}

// Rivals fought without storing anything: the Training Scout, plus the debug rivals when
// DEBUG_FAKE_RIVALS is on. Each has a fixed defence (slots in fight order, with levels).
interface PracticeRival {
  address: string
  playerName: string
  stars: number
  defense: number[]
  levels: number[]
}

const DEBUG_RIVAL_PREFIX = 'debug-rival-'

function getPracticeRivals(): PracticeRival[] {
  const training: PracticeRival = { ...TRAINING_RIVAL, stars: 0, levels: TRAINING_RIVAL.defense.map(() => TRAINING_RIVAL.level) }
  if (!DEBUG_FAKE_RIVALS) return [training]
  return [training, ...DEBUG_FAKE_RIVAL_ENTRIES.map((entry, index) => ({ ...entry, address: `${DEBUG_RIVAL_PREFIX}${index}` }))]
}

// A fight against a practice rival: resolved like any other, but not stored, and no daily limit.
function sendPracticeFight(attacker: string, playerName: string, attackerTeam: FightTeam, rival: PracticeRival) {
  const monster = (index: number): FightMonster => ({ slot: rival.defense[index], type: getMonsterType(rival.defense[index]), level: rival.levels[index] })
  const defenderTeam: FightTeam = [monster(0), monster(1), monster(2)]
  const outcome = resolveFight(attackerTeam, defenderTeam)
  const at = Date.now()
  room.send(
    'fightResult',
    {
      error: '',
      id: `${at}-${attacker}`,
      at,
      attackerAddress: attacker,
      attackerName: playerName,
      attackerTeam,
      defenderAddress: rival.address,
      defenderName: rival.playerName,
      defenderTeam,
      matchUps: outcome.matchUps.map((m) => ({ winner: m.winner, reason: m.reason })),
      winner: outcome.winner,
      decidedBy: outcome.decidedBy,
      attackerStars: 0,
      defenderStars: 0
    },
    { to: [attacker] }
  )
}

function toMessageFight(record: FightRecord) {
  return {
    id: record.id,
    at: record.at,
    attackerAddress: record.attacker.address,
    attackerName: record.attacker.playerName,
    attackerTeam: record.attacker.team,
    defenderAddress: record.defender.address,
    defenderName: record.defender.playerName,
    defenderTeam: record.defender.team,
    matchUps: record.matchUps,
    winner: record.winner,
    decidedBy: record.decidedBy,
    attackerStars: record.stars.attacker,
    defenderStars: record.stars.defender
  }
}

export function setupBattle(deps: BattleDeps) {
  room.onMessage('requestBattleRanking', async (data, context) => {
    if (!context) return
    deps.trackPlayer(context.from)
    const weekId = weekIdFor(Date.now())
    const week = await getBattleWeek(weekId)
    const table = getRankTable(week, data.rank)
    const myIndex = table.findIndex((e) => e.address === context.from)
    room.send(
      'battleRankingUpdate',
      {
        weekId,
        rank: data.rank,
        entries: table.slice(0, RANKING_TOP_N),
        myPosition: myIndex + 1,
        myStarsGained: myIndex >= 0 ? table[myIndex].starsGained : 0
      },
      { to: [context.from] }
    )
  })

  room.onMessage('requestBattleStats', async (_data, context) => {
    if (!context) return
    deps.trackPlayer(context.from)
    await sendBattleStats(context.from)
  })

  room.onMessage('requestBattleHistory', async (_data, context) => {
    if (!context) return
    deps.trackPlayer(context.from)
    const history = await getHistory(context.from)
    const seenAt = (await Storage.player.get<number>(context.from, SEEN_KEY)) ?? 0
    room.send('battleHistoryUpdate', { fights: history.map(toMessageFight), seenAt }, { to: [context.from] })
  })

  room.onMessage('markBattleSeen', async (_data, context) => {
    if (!context) return
    await Storage.player.set(context.from, SEEN_KEY, Date.now())
  })

  room.onMessage('requestRivals', async (_data, context) => {
    if (!context) return
    deps.trackPlayer(context.from)
    const defenders = await getDefenders()
    const daily = await getDailyAttacks(context.from)
    const addresses = Object.keys(defenders).filter((address) => address !== context.from)
    const week = await getBattleWeek(weekIdFor(Date.now()))
    const rivals = await Promise.all(
      addresses.map(async (address) => ({
        address,
        playerName: defenders[address].playerName,
        stars: (await getBattleStats(address)).stars,
        weeklyPosition: getWeeklyPosition(week, address),
        attackedToday: daily.targets.includes(address),
        practice: false
      }))
    )
    rivals.sort((a, b) => b.stars - a.stars)
    // The Training Scout shows as "Practice"; debug rivals look like real ones (rank from stars).
    const practice = getPracticeRivals().map((rival) => ({
      address: rival.address,
      playerName: rival.playerName,
      stars: rival.stars,
      weeklyPosition: 0,
      attackedToday: false,
      practice: rival.address === TRAINING_RIVAL.address
    }))
    room.send('rivalsUpdate', { rivals: [...practice, ...rivals] }, { to: [context.from] })
  })

  room.onMessage('attackRival', async (data, context) => {
    if (!context) return
    const attacker = context.from
    const defender = data.defender
    deps.trackPlayer(attacker)
    if (defender === attacker) return sendFightError(attacker, "You can't attack yourself.")
    const attackerTeams = await getPlayerTeams(attacker)
    if (!isTeamComplete(attackerTeams.attack)) return sendFightError(attacker, 'Complete your attack team first.')
    const practiceRival = getPracticeRivals().find((rival) => rival.address === defender)
    if (practiceRival !== undefined) {
      return sendPracticeFight(attacker, data.playerName, toFightTeam(attackerTeams.attack, await deps.getCollectionCounts(attacker)), practiceRival)
    }
    const defenderTeams = await getPlayerTeams(defender)
    const defenders = await getDefenders()
    if (!isTeamComplete(defenderTeams.defense) || defenders[defender] === undefined) return sendFightError(attacker, 'This rival has no defence team.')
    const daily = await getDailyAttacks(attacker)
    if (daily.targets.includes(defender)) return sendFightError(attacker, 'You already attacked this rival today.')
    // Claimed before any await below, so a second attack sent at once is refused too.
    daily.targets.push(defender)

    const attackerTeam = toFightTeam(attackerTeams.attack, await deps.getCollectionCounts(attacker))
    const defenderTeam = toFightTeam(defenderTeams.defense, await deps.getCollectionCounts(defender))
    const outcome = resolveFight(attackerTeam, defenderTeam)
    const at = Date.now()
    const record: FightRecord = {
      id: `${at}-${attacker}`,
      at,
      mode: 'async',
      attacker: { address: attacker, playerName: data.playerName, team: attackerTeam },
      defender: { address: defender, playerName: defenders[defender].playerName, team: defenderTeam },
      matchUps: outcome.matchUps.map((m) => ({ winner: m.winner, reason: m.reason })),
      winner: outcome.winner,
      decidedBy: outcome.decidedBy,
      stars: {
        attacker: await applyFight(attacker, outcome.winner, 'attacker'),
        defender: await applyFight(defender, outcome.winner, 'defender')
      }
    }
    await Storage.player.set(attacker, DAILY_KEY, daily)
    await addToBattleWeek(attacker, record.attacker.playerName, record.stars.attacker)
    await addToBattleWeek(defender, record.defender.playerName, record.stars.defender)
    const weekId = weekIdFor(at)
    await Storage.set(WEEK_KEY_PREFIX + weekId, await getBattleWeek(weekId))
    await addToHistory(attacker, record)
    await addToHistory(defender, record)
    room.send('fightResult', { error: '', ...toMessageFight(record) }, { to: [attacker] })
    await sendBattleStats(attacker)
    await sendBattleStats(defender)
    await countChallenge(attacker, 'fightsPlayed')
    if (record.winner === 'attacker') await countChallenge(attacker, 'fightsWon')
    console.log(`[Server] fight ${data.playerName} vs ${record.defender.playerName}: ${record.winner} (${record.decidedBy})`)
  })
}
