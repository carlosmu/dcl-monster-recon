import { Storage } from '@dcl/sdk/server'
import { room } from '../shared/messages'
import { TOTAL_CHECKPOINTS, getMonsterType } from '../game/collections'

// Defence and attack teams (design/data-v2.md, section 3).
const TEAMS_KEY = 'teams'
// Scene-wide index of every player with a defence team, for the rival selector (player storage
// can't be listed). It never holds the team itself: the fight reads it from the defender's own
// storage, so the attacker can't see it.
const DEFENDERS_KEY = 'battle-defenders'

export type TeamKind = 'defense' | 'attack'

// A team is 3 slots in fight order. EMPTY_SLOT marks a hole left when one of its monsters moved to
// the other team: the team is incomplete until it's saved again with 3 monsters. An incomplete
// attack can't fight; an incomplete defence isn't listed as a rival.
export const EMPTY_SLOT = -1

export interface PlayerTeams {
  defense: number[] | null
  attack: number[] | null
  updatedAt: number
}

export function isTeamComplete(team: number[] | null): team is number[] {
  return team !== null && team.length === 3 && !team.includes(EMPTY_SLOT)
}

export type DefenderIndex = Record<string, { playerName: string; updatedAt: number }>

// Cached by promise, like the server's progress cache: two saves in a row from the same player
// mutate the same object instead of each reading storage and overwriting the other.
const teamsCache = new Map<string, Promise<PlayerTeams>>()
let defendersCache: Promise<DefenderIndex> | null = null

export function getPlayerTeams(address: string): Promise<PlayerTeams> {
  let teams = teamsCache.get(address)
  if (!teams) {
    teams = (async () => (await Storage.player.get<PlayerTeams>(address, TEAMS_KEY)) ?? { defense: null, attack: null, updatedAt: 0 })()
    teamsCache.set(address, teams)
  }
  return teams
}

export function getDefenders(): Promise<DefenderIndex> {
  if (!defendersCache) defendersCache = (async () => (await Storage.get<DefenderIndex>(DEFENDERS_KEY)) ?? {})()
  return defendersCache
}

// Why a team can't be saved, or null if it can. collectedMonsters is the player's progress.
function validateTeam(slots: number[], collectedMonsters: boolean[]): string | null {
  if (slots.length !== 3) return 'A team needs 3 monsters.'
  if (new Set(slots).size !== 3) return 'A monster can only be once in a team.'
  for (const slot of slots) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= TOTAL_CHECKPOINTS || collectedMonsters[slot] !== true) {
      return 'You can only use monsters you caught.'
    }
  }
  if (new Set(slots.map(getMonsterType)).size !== 3) return 'A team needs one Strength, one Instinct and one Focus.'
  return null
}

function sendTeams(address: string, teams: PlayerTeams, error: string) {
  room.send('teamsUpdate', { defense: teams.defense ?? [], attack: teams.attack ?? [], error }, { to: [address] })
}

// getCollectedMonsters reads the caller's caught monsters from the server's progress (server.ts).
export function setupTeams(getCollectedMonsters: (address: string) => Promise<boolean[]>, trackPlayer: (address: string) => void) {
  room.onMessage('requestTeams', async (_data, context) => {
    if (!context) return
    trackPlayer(context.from)
    sendTeams(context.from, await getPlayerTeams(context.from), '')
  })

  room.onMessage('saveTeam', async (data, context) => {
    if (!context) return
    trackPlayer(context.from)
    const address = context.from
    const teams = await getPlayerTeams(address)
    if (data.kind !== 'defense' && data.kind !== 'attack') return
    const kind: TeamKind = data.kind
    const slots = [...data.slots]
    const error = validateTeam(slots, await getCollectedMonsters(address))
    if (error !== null) {
      sendTeams(address, teams, error)
      return
    }
    // A monster can't be in both teams: one taken from the other team moves, leaving a hole there.
    const otherKind: TeamKind = kind === 'defense' ? 'attack' : 'defense'
    const other = teams[otherKind]
    const otherAfter = other === null ? null : other.map((slot) => (slots.includes(slot) ? EMPTY_SLOT : slot))
    const previous = { team: teams[kind], other, updatedAt: teams.updatedAt }
    teams[kind] = slots
    teams[otherKind] = otherAfter !== null && otherAfter.every((slot) => slot === EMPTY_SLOT) ? null : otherAfter
    teams.updatedAt = Date.now()
    if (!(await Storage.player.set(address, TEAMS_KEY, teams))) {
      teams[kind] = previous.team
      teams[otherKind] = previous.other
      teams.updatedAt = previous.updatedAt
      sendTeams(address, teams, 'Could not save the team. Try again.')
      return
    }
    // Listed as a rival only with a complete defence.
    const defenders = await getDefenders()
    const listed = defenders[address] !== undefined
    if (isTeamComplete(teams.defense)) {
      defenders[address] = { playerName: data.playerName, updatedAt: teams.updatedAt }
      await Storage.set(DEFENDERS_KEY, defenders)
    } else if (listed) {
      delete defenders[address]
      await Storage.set(DEFENDERS_KEY, defenders)
    }
    sendTeams(address, teams, '')
    console.log(`[Server] ${data.playerName} (${address}) saved ${kind} team [${slots.join(', ')}]`)
  })
}
