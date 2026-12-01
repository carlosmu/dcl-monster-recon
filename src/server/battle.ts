import { Storage } from '@dcl/sdk/server'
import { room } from '../shared/messages'
import { getMonsterType } from '../game/collections'
import { type FightMonster, type FightTeam, TRAINING_RIVAL, levelFromCatches, resolveFight } from '../shared/combat'
import { getDefenders, getPlayerTeams, isTeamComplete } from './teams'
import { starsFor } from '../shared/stars'

// Async PvP (design/data-v2.md, section 4): the rival selector, the attack against a saved defence,
// the one-attack-per-rival-a-day limit and both players' fight history.
const HISTORY_KEY = 'battle-history'
// Stars and fight counts (design/data-v2.md, section 5); the rank is derived from stars.
const STATS_KEY = 'battle'
const DAILY_KEY = 'battle-daily'
const HISTORY_SIZE = 20
// The daily limit resets at 10:00 UTC, the same hour as the weekly rankings.
const DAY_RESET_HOUR_UTC = 10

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

function battleDayIdFor(timestamp: number): string {
  return new Date(timestamp - DAY_RESET_HOUR_UTC * 60 * 60 * 1000).toISOString().slice(0, 10)
}

// Cached by promise per player, so two writes in a row mutate the same object (see teams.ts).
const historyCache = new Map<string, Promise<FightRecord[]>>()
const dailyCache = new Map<string, Promise<DailyAttacks>>()
const statsCache = new Map<string, Promise<BattleStats>>()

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
  const today = battleDayIdFor(Date.now())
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

// A fight against the practice rival: resolved like any other, but not stored, and no daily limit.
function sendPracticeFight(attacker: string, playerName: string, attackerTeam: FightTeam) {
  const monster = (slot: number): FightMonster => ({ slot, type: getMonsterType(slot), level: TRAINING_RIVAL.level })
  const [first, second, third] = TRAINING_RIVAL.defense
  const defenderTeam: FightTeam = [monster(first), monster(second), monster(third)]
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
      defenderAddress: TRAINING_RIVAL.address,
      defenderName: TRAINING_RIVAL.playerName,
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
  room.onMessage('requestBattleStats', async (_data, context) => {
    if (!context) return
    deps.trackPlayer(context.from)
    await sendBattleStats(context.from)
  })

  room.onMessage('requestBattleHistory', async (_data, context) => {
    if (!context) return
    deps.trackPlayer(context.from)
    const history = await getHistory(context.from)
    room.send('battleHistoryUpdate', { fights: history.map(toMessageFight) }, { to: [context.from] })
  })

  room.onMessage('requestRivals', async (_data, context) => {
    if (!context) return
    deps.trackPlayer(context.from)
    const defenders = await getDefenders()
    const daily = await getDailyAttacks(context.from)
    const addresses = Object.keys(defenders).filter((address) => address !== context.from)
    const rivals = await Promise.all(
      addresses.map(async (address) => ({
        address,
        playerName: defenders[address].playerName,
        stars: (await getBattleStats(address)).stars,
        attackedToday: daily.targets.includes(address),
        practice: false
      }))
    )
    rivals.sort((a, b) => b.stars - a.stars)
    const training = { address: TRAINING_RIVAL.address, playerName: TRAINING_RIVAL.playerName, stars: 0, attackedToday: false, practice: true }
    room.send('rivalsUpdate', { rivals: [training, ...rivals] }, { to: [context.from] })
  })

  room.onMessage('attackRival', async (data, context) => {
    if (!context) return
    const attacker = context.from
    const defender = data.defender
    deps.trackPlayer(attacker)
    if (defender === attacker) return sendFightError(attacker, "You can't attack yourself.")
    const attackerTeams = await getPlayerTeams(attacker)
    if (!isTeamComplete(attackerTeams.attack)) return sendFightError(attacker, 'Complete your attack team first.')
    if (defender === TRAINING_RIVAL.address) {
      return sendPracticeFight(attacker, data.playerName, toFightTeam(attackerTeams.attack, await deps.getCollectionCounts(attacker)))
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
    await addToHistory(attacker, record)
    await addToHistory(defender, record)
    room.send('fightResult', { error: '', ...toMessageFight(record) }, { to: [attacker] })
    await sendBattleStats(attacker)
    await sendBattleStats(defender)
    console.log(`[Server] fight ${data.playerName} vs ${record.defender.playerName}: ${record.winner} (${record.decidedBy})`)
  })
}
