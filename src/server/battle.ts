import { PlayerIdentityData, engine } from '@dcl/sdk/ecs'
import { Storage } from '@dcl/sdk/server'
import { room } from '../shared/messages'
import { getMonsterType } from '../game/collections'
import { type Difficulty, type FightMonster, type FightTeam, type MonsterType, TRAINING_RIVAL, getDifficulty, monsterLevel, resolveFight, resolveMatchUp } from '../shared/combat'
import { getDefenders, getPlayerTeams, isTeamComplete } from './teams'
import { getRankName, starsFor } from '../shared/stars'
import { resetDayIdFor, weekIdFor } from '../shared/weeks'
import { countChallenge } from './challenges'
import { showsFakeRivals } from './debugSettings'
import { DEBUG_FAKE_RIVALS, DEBUG_FAKE_RIVAL_ENTRIES, DEBUG_RIVAL_PREFIX } from '../debugFlags'
import type { StringKey } from '../i18n/en'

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

// Fights stored before 2026-12-13 have no captures: their level was the catch count then.
interface StoredFightMonster {
  slot: number
  type: string
  level: number
  captures?: number
}

function toMessageMonster(monster: StoredFightMonster) {
  if (monster.captures === undefined) return { slot: monster.slot, type: monster.type, level: monsterLevel(monster.slot), captures: monster.level }
  return { slot: monster.slot, type: monster.type, level: monster.level, captures: monster.captures }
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
  // As FightOutcome's, or 'forfeit': the attacker left after a round. The teams and match-ups then stop
  // at the last round played.
  decidedBy: string
  stars: { attacker: number; defender: number }
  // The attacker's monsters (slots) that lost 1 power; missing in fights stored before 2026-12-15.
  powerLost?: number[]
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
  // The player's caught monsters per slot.
  getCollectedMonsters: (address: string) => Promise<boolean[]>
  // Takes 1 power from each of the player's monsters (slots); returns the ones that had any to lose.
  losePower: (address: string, slots: number[]) => Promise<number[]>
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
async function applyFight(address: string, winner: 'attacker' | 'defender' | 'none', side: 'attacker' | 'defender', difficulty: Difficulty): Promise<number> {
  const stats = await getBattleStats(address)
  const before = stats.stars
  stats.stars = Math.max(0, stats.stars + starsFor(winner, side, difficulty))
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
  const monster = (slot: number): FightMonster => ({ slot, type: getMonsterType(slot), level: monsterLevel(slot), captures: collectionCounts[slot] ?? 0 })
  return [monster(slots[0]), monster(slots[1]), monster(slots[2])]
}

// The player's best monster of each type: the highest level, then the most captures. Null without one of each.
function getBestTeam(collectionCounts: number[]): FightTeam | null {
  const best = (type: MonsterType) =>
    collectionCounts
      .map((captures, slot): FightMonster => ({ slot, type: getMonsterType(slot), level: monsterLevel(slot), captures }))
      .filter((monster) => monster.captures > 0 && monster.type === type)
      .sort((a, b) => b.level - a.level || b.captures - a.captures)[0]
  const team: FightTeam = [best('Strength'), best('Instinct'), best('Focus')]
  return team.some((monster) => monster === undefined) ? null : team
}

// Rivals fought without storing anything: the Training Scout, plus the debug rivals when
// DEBUG_FAKE_RIVALS is on. Each has a fixed defence (slots in fight order, with captures).
interface PracticeRival {
  address: string
  playerName: string
  stars: number
  defense: number[]
  captures: number[]
}

function getPracticeRivals(): PracticeRival[] {
  const training: PracticeRival = { ...TRAINING_RIVAL, stars: 0, captures: TRAINING_RIVAL.defense.map(() => TRAINING_RIVAL.captures) }
  if (!DEBUG_FAKE_RIVALS) return [training]
  return [training, ...DEBUG_FAKE_RIVAL_ENTRIES.map((entry, index) => ({ ...entry, address: `${DEBUG_RIVAL_PREFIX}${index}` }))]
}

// A practice rival's defence, in fight order with its fixed captures.
function practiceDefense(rival: PracticeRival): FightTeam {
  const monster = (index: number): FightMonster => ({ slot: rival.defense[index], type: getMonsterType(rival.defense[index]), level: monsterLevel(rival.defense[index]), captures: rival.captures[index] })
  return [monster(0), monster(1), monster(2)]
}

// A fight being played round by round. The attacker sees the defence's card for each round
// before picking theirs, and the later ones face down (decided 2026-12-15; the client hides them). Practice fights (the Training Scout, debug rivals) aren't stored
// and have no daily limit.
interface OpenFight {
  attackerAddress: string
  playerName: string
  defenderAddress: string
  defenderName: string
  defenderTeam: FightTeam
  picks: FightMonster[]
  practice: boolean
  difficulty: Difficulty // for the attacker, as the rival selector says it; sets the stars (shared/stars.ts)
  table: number
  winners: string[]
}

const openFights = new Map<string, OpenFight>()
// Upper bound on a table index from a client (the scene has about 10).
const MAX_FIGHT_TABLES = 32
// How often the server looks for fights whose player left the scene.
const LEAVE_CHECK_INTERVAL_S = 2

// What's on the fight's table, for its 3D cards (tableFight).
function toTableFight(fight: OpenFight, result: string) {
  return {
    table: fight.table,
    attackerAddress: fight.attackerAddress,
    attackerName: fight.playerName,
    defenderAddress: fight.defenderAddress,
    defenderName: fight.defenderName,
    attacker: fight.picks.map((pick) => pick.slot),
    defender: fight.defenderTeam.map((monster) => monster.slot),
    winners: fight.winners,
    result
  }
}

// Tells every client what's on the fight's table.
function broadcastTableFight(fight: OpenFight, result: string) {
  if (fight.table >= 0) room.send('tableFight', toTableFight(fight, result))
}

const MONSTER_TYPES: MonsterType[] = ['Strength', 'Instinct', 'Focus']
const NO_MONSTER = { slot: -1, type: '', level: 0, captures: 0 }

function hasOneOfEachType(collected: boolean[]): boolean {
  return MONSTER_TYPES.every((type) => collected.some((caught, slot) => caught === true && getMonsterType(slot) === type))
}

function toMessageFight(record: FightRecord) {
  return {
    id: record.id,
    at: record.at,
    attackerAddress: record.attacker.address,
    attackerName: record.attacker.playerName,
    attackerTeam: record.attacker.team.map(toMessageMonster),
    defenderAddress: record.defender.address,
    defenderName: record.defender.playerName,
    defenderTeam: record.defender.team.map(toMessageMonster),
    matchUps: record.matchUps,
    winner: record.winner,
    decidedBy: record.decidedBy,
    attackerStars: record.stars.attacker,
    defenderStars: record.stars.defender,
    powerLost: record.powerLost ?? []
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
    const best = getBestTeam(await deps.getCollectionCounts(context.from))
    const difficultyOf = (defence: FightTeam) => (best === null ? '' : getDifficulty(best, defence))
    const getDefenceDifficulty = async (address: string) => {
      const { defense } = await getPlayerTeams(address)
      return isTeamComplete(defense) ? difficultyOf(toFightTeam(defense, await deps.getCollectionCounts(address))) : ''
    }
    const rivals = await Promise.all(
      addresses.map(async (address) => ({
        address,
        playerName: defenders[address].playerName,
        stars: (await getBattleStats(address)).stars,
        weeklyPosition: getWeeklyPosition(week, address),
        attackedToday: daily.targets.includes(address),
        practice: false,
        difficulty: await getDefenceDifficulty(address)
      }))
    )
    rivals.sort((a, b) => b.stars - a.stars)
    // The Training Scout shows as "Practice"; debug rivals look like real ones (rank from stars).
    const fakeRivals = await showsFakeRivals(context.from)
    const practice = getPracticeRivals().filter((rival) => fakeRivals || rival.address === TRAINING_RIVAL.address).map((rival) => ({
      address: rival.address,
      playerName: rival.playerName,
      stars: rival.stars,
      weeklyPosition: 0,
      attackedToday: false,
      practice: rival.address === TRAINING_RIVAL.address,
      difficulty: difficultyOf(practiceDefense(rival))
    }))
    room.send('rivalsUpdate', { rivals: [...practice, ...rivals] }, { to: [context.from] })
  })

  room.onMessage('startFight', async (data, context) => {
    if (!context) return
    const attacker = context.from
    const defender = data.defender
    deps.trackPlayer(attacker)
    const refuse = (error: StringKey) => room.send('fightStarted', { error, defenderAddress: '', defenderName: '', defenderTeam: [] }, { to: [attacker] })
    if (defender === attacker) return refuse('error.fight.self')
    const table = Number.isInteger(data.table) && data.table >= 0 && data.table < MAX_FIGHT_TABLES ? data.table : -1
    // A fight left open (the scene reloaded mid-fight) is cancelled first.
    if (openFights.has(attacker)) await cancelFight(attacker)
    // One fight per table, so its 3D cards show one fight.
    for (const [other, fight] of openFights) {
      if (other !== attacker && table >= 0 && fight.table === table) return refuse('error.fight.tableBusy')
    }
    if (!hasOneOfEachType(await deps.getCollectedMonsters(attacker))) return refuse('error.fight.needTypes')
    const practiceRival = getPracticeRivals().find((rival) => rival.address === defender)
    if (practiceRival !== undefined) {
      openFights.set(attacker, { attackerAddress: attacker, playerName: data.playerName, defenderAddress: defender, defenderName: practiceRival.playerName, defenderTeam: practiceDefense(practiceRival), picks: [], practice: true, difficulty: 'easy', table, winners: [] })
      broadcastTableFight(openFights.get(attacker)!, '')
      room.send('fightStarted', { error: '', defenderAddress: defender, defenderName: practiceRival.playerName, defenderTeam: practiceDefense(practiceRival) }, { to: [attacker] })
      return
    }
    const defenderTeams = await getPlayerTeams(defender)
    const defenders = await getDefenders()
    if (!isTeamComplete(defenderTeams.defense) || defenders[defender] === undefined) return refuse('error.fight.noDefense')
    const daily = await getDailyAttacks(attacker)
    if (daily.targets.includes(defender)) return refuse('error.fight.attackedToday')
    // Claimed before any await below, so a second start sent at once is refused too.
    daily.targets.push(defender)
    await Storage.player.set(attacker, DAILY_KEY, daily)
    const defenderTeam = toFightTeam(defenderTeams.defense, await deps.getCollectionCounts(defender))
    const best = getBestTeam(await deps.getCollectionCounts(attacker))
    openFights.set(attacker, {
      attackerAddress: attacker,
      playerName: data.playerName,
      defenderAddress: defender,
      defenderName: defenders[defender].playerName,
      defenderTeam,
      picks: [],
      practice: false,
      difficulty: best === null ? 'even' : getDifficulty(best, defenderTeam), // never null: needTypes above
      table,
      winners: []
    })
    broadcastTableFight(openFights.get(attacker)!, '')
    room.send('fightStarted', { error: '', defenderAddress: defender, defenderName: defenders[defender].playerName, defenderTeam }, { to: [attacker] })
  })

  room.onMessage('playRound', async (data, context) => {
    if (!context) return
    const attacker = context.from
    const fight = openFights.get(attacker)
    const refuse = (error: StringKey) => room.send('roundResult', { error, round: -1, attacker: NO_MONSTER, defender: NO_MONSTER, winner: '', reason: '' }, { to: [attacker] })
    if (fight === undefined) return refuse('error.fight.none')
    const slot = data.slot
    const collected = await deps.getCollectedMonsters(attacker)
    if (!Number.isInteger(slot) || collected[slot] !== true) return refuse('error.fight.notCaught')
    if (fight.picks.some((pick) => pick.type === getMonsterType(slot))) return refuse('error.fight.typePlayed')
    if (fight.picks.length >= 3) return
    const pick: FightMonster = { slot, type: getMonsterType(slot), level: monsterLevel(slot), captures: (await deps.getCollectionCounts(attacker))[slot] ?? 0 }
    if (openFights.get(attacker) !== fight) return // left while this was loading
    playPick(attacker, fight, pick)
    if (fight.picks.length === 3) await finishFight(attacker)
  })

  // A fight whose player left the scene is cancelled, so its table frees up.
  let leaveCheckTimer = 0
  engine.addSystem((dt) => {
    leaveCheckTimer += dt
    if (leaveCheckTimer < LEAVE_CHECK_INTERVAL_S || openFights.size === 0) return
    leaveCheckTimer = 0
    const present = new Set<string>()
    for (const [, identity] of engine.getEntitiesWith(PlayerIdentityData)) present.add(identity.address.toLowerCase())
    for (const attacker of [...openFights.keys()]) {
      if (!present.has(attacker.toLowerCase())) void cancelFight(attacker)
    }
  })

  room.onMessage('requestTableFights', (_data, context) => {
    if (!context) return
    for (const fight of openFights.values()) {
      if (fight.table < 0) continue
      room.send('tableFight', toTableFight(fight, ''), { to: [context.from] })
    }
  })

  room.onMessage('cancelFight', async (_data, context) => {
    if (!context) return
    await cancelFight(context.from)
  })

  // Sends one round's result: the pick against the defence monster in the same position.
  function playPick(attacker: string, fight: OpenFight, pick: FightMonster) {
    const round = fight.picks.length
    fight.picks.push(pick)
    const matchUp = resolveMatchUp(pick, fight.defenderTeam[round])
    fight.winners.push(matchUp.winner)
    if (fight.picks.length < 3) broadcastTableFight(fight, '')
    room.send('roundResult', { error: '', round, attacker: pick, defender: fight.defenderTeam[round], winner: matchUp.winner, reason: matchUp.reason }, { to: [attacker] })
  }

  // The attacker left their open fight (or the scene). With a round played it's a defeat (decided
  // 2026-12-15), or leaving would dodge losing. Before that, or in practice, nobody wins or loses
  // anything, it isn't kept, and the daily attack comes back.
  async function cancelFight(attacker: string) {
    const fight = openFights.get(attacker)
    if (fight === undefined) return
    if (!fight.practice && fight.picks.length > 0) return finishFight(attacker, true)
    openFights.delete(attacker)
    broadcastTableFight(fight, 'cancel')
    if (fight.practice) return
    const daily = await getDailyAttacks(attacker)
    daily.targets = daily.targets.filter((target) => target !== fight.defenderAddress)
    await Storage.player.set(attacker, DAILY_KEY, daily)
  }

  // Ends the attacker's open fight, its three rounds played: stores it and sends fightResult as a whole.
  // forfeit: they left it after one or two rounds; the defender wins, and no fightResult is sent.
  async function finishFight(attacker: string, forfeit: boolean = false) {
    const fight = openFights.get(attacker)
    if (fight === undefined) return
    openFights.delete(attacker)
    const outcome = forfeit
      ? { matchUps: fight.picks.map((pick, round) => resolveMatchUp(pick, fight.defenderTeam[round])), winner: 'defender' as const, decidedBy: 'forfeit' }
      : resolveFight([fight.picks[0], fight.picks[1], fight.picks[2]], fight.defenderTeam)
    broadcastTableFight(fight, forfeit ? 'cancel' : outcome.winner)
    const at = Date.now()
    const defender = fight.defenderAddress
    const record: FightRecord = {
      id: `${at}-${attacker}`,
      at,
      mode: 'async',
      attacker: { address: attacker, playerName: fight.playerName, team: fight.picks },
      defender: { address: defender, playerName: fight.defenderName, team: fight.defenderTeam.slice(0, fight.picks.length) },
      matchUps: outcome.matchUps.map((m) => ({ winner: m.winner, reason: m.reason })),
      winner: outcome.winner,
      decidedBy: outcome.decidedBy,
      stars: { attacker: 0, defender: 0 }
    }
    if (fight.practice) {
      room.send('fightResult', { error: '', ...toMessageFight(record) }, { to: [attacker] })
      return
    }
    record.stars = {
      attacker: await applyFight(attacker, outcome.winner, 'attacker', fight.difficulty),
      defender: await applyFight(defender, outcome.winner, 'defender', fight.difficulty)
    }
    // A lost attack weakens the attacker's monsters that lost their round. Not a draw, and not the
    // defender's: their defence is attacked while they're away.
    if (outcome.winner === 'defender') {
      const losers = fight.picks.filter((_, round) => outcome.matchUps[round].winner === 'defender').map((pick) => pick.slot)
      record.powerLost = await deps.losePower(attacker, losers)
    }
    await addToBattleWeek(attacker, record.attacker.playerName, record.stars.attacker)
    await addToBattleWeek(defender, record.defender.playerName, record.stars.defender)
    const weekId = weekIdFor(at)
    await Storage.set(WEEK_KEY_PREFIX + weekId, await getBattleWeek(weekId))
    await addToHistory(attacker, record)
    await addToHistory(defender, record)
    if (!forfeit) room.send('fightResult', { error: '', ...toMessageFight(record) }, { to: [attacker] })
    await sendBattleStats(attacker)
    await sendBattleStats(defender)
    if (!forfeit) await countChallenge(attacker, 'fightsPlayed')
    if (record.winner === 'attacker') await countChallenge(attacker, 'fightsWon')
    console.log(`[Server] fight ${record.attacker.playerName} vs ${record.defender.playerName}: ${record.winner} (${record.decidedBy})`)
  }
}
