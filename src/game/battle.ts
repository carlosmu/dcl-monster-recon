import { getPlayer } from '@dcl/sdk/players'
import { room } from '../shared/messages'
import { guard } from '../errorTrap'
import { elapsedTime } from './gameFlow'
import type { FightMonster, MonsterType } from '../shared/combat'

// Async PvP on the client: the Battle screen's views (teams, rival selector, fight), the rivals the
// server sent, and the fight being shown. The server resolves every fight; this only asks and shows.

export type BattleView = 'teams' | 'rivals' | 'fight' | 'history'

export interface Rival {
  address: string
  playerName: string
  level: number
  attackedToday: boolean
  practice: boolean // the training rival (shared/combat.ts TRAINING_RIVAL)
}

// A fight always seen from the player's side, whether they attacked or defended: "attacker" is the
// player (bottom row of the fight view) and "defender" the rival (top row); winners are flipped to
// match when the player was the defender.
export interface ShownFight {
  at: number
  playerAttacked: boolean
  attackerName: string
  defenderName: string
  attackerTeam: FightMonster[]
  defenderTeam: FightMonster[]
  matchUps: { winner: string; reason: string }[]
  winner: string
  decidedBy: string
}

interface MessageFight {
  at: number
  attackerAddress: string
  attackerName: string
  attackerTeam: { slot: number; type: string; level: number }[]
  defenderName: string
  defenderTeam: { slot: number; type: string; level: number }[]
  matchUps: { winner: string; reason: string }[]
  winner: string
  decidedBy: string
}

const FLIPPED_SIDE: Record<string, string> = { attacker: 'defender', defender: 'attacker' }

function toShownFight(data: MessageFight): ShownFight {
  const toMonster = (m: { slot: number; type: string; level: number }): FightMonster => ({ slot: m.slot, type: m.type as MonsterType, level: m.level })
  const myAddress = getPlayer()?.userId?.toLowerCase() ?? ''
  const playerAttacked = data.attackerAddress.toLowerCase() === myAddress
  const side = (winner: string) => (playerAttacked ? winner : FLIPPED_SIDE[winner] ?? winner)
  return {
    at: data.at,
    playerAttacked,
    attackerName: playerAttacked ? data.attackerName : data.defenderName,
    defenderName: playerAttacked ? data.defenderName : data.attackerName,
    attackerTeam: (playerAttacked ? data.attackerTeam : data.defenderTeam).map(toMonster),
    defenderTeam: (playerAttacked ? data.defenderTeam : data.attackerTeam).map(toMonster),
    matchUps: data.matchUps.map((m) => ({ winner: side(m.winner), reason: m.reason })),
    winner: side(data.winner),
    decidedBy: data.decidedBy
  }
}

export let battleView: BattleView = 'teams'
export let rivals: Rival[] = []
export let rivalsLoaded = false
export let currentFight: ShownFight | null = null
export let fightShownAt = 0
// The last refused attack's reason, shown on the rival selector.
export let battleMessage = ''
let attacking = false
// The player's past fights, newest first, and the view a fight returns to when closed.
export let battleHistory: ShownFight[] = []
export let historyLoaded = false
let fightReturnView: 'rivals' | 'history' = 'rivals'

// Reveal pacing: the trios show face down for FIGHT_REVEAL_DELAY seconds, then one match-up turns
// over every FIGHT_REVEAL_STEP seconds; the result shows one step after the last.
const FIGHT_REVEAL_DELAY = 1
const FIGHT_REVEAL_STEP = 1.5

export function setupBattle() {
  room.onMessage('rivalsUpdate', (data) => guard('rivalsUpdate', () => {
    rivals = data.rivals.map((r) => ({ ...r }))
    rivalsLoaded = true
  }))
  room.onMessage('fightResult', (data) => guard('fightResult', () => {
    attacking = false
    if (data.error !== '') {
      battleMessage = data.error
      return
    }
    showFight(toShownFight(data), 'rivals')
  }))
  room.onMessage('battleHistoryUpdate', (data) => guard('battleHistoryUpdate', () => {
    battleHistory = data.fights.map(toShownFight)
    historyLoaded = true
  }))
}

export function resetBattleView() {
  battleView = 'teams'
  battleMessage = ''
  currentFight = null
}

export function openRivals() {
  battleView = 'rivals'
  battleMessage = ''
  rivalsLoaded = false
  room.send('requestRivals', {})
}

export function attackRival(address: string) {
  if (attacking) return
  attacking = true
  battleMessage = ''
  room.send('attackRival', { playerName: getPlayer()?.name ?? 'Unknown', defender: address })
}

export function isAttacking(): boolean {
  return attacking
}

// How many match-ups are face up (0..3), and whether the final result is showing.
export function getRevealedMatchUps(): number {
  const t = elapsedTime - fightShownAt - FIGHT_REVEAL_DELAY
  return t < 0 ? 0 : Math.min(3, Math.floor(t / FIGHT_REVEAL_STEP) + 1)
}

export function isFightResultShown(): boolean {
  return elapsedTime - fightShownAt >= FIGHT_REVEAL_DELAY + 3 * FIGHT_REVEAL_STEP
}

function showFight(fight: ShownFight, returnTo: 'rivals' | 'history') {
  currentFight = fight
  fightShownAt = elapsedTime
  fightReturnView = returnTo
  battleView = 'fight'
}

export function openHistory() {
  battleView = 'history'
  historyLoaded = false
  room.send('requestBattleHistory', {})
}

// Plays a past fight again in the fight view; the stored result, never recomputed.
export function replayFight(fight: ShownFight) {
  showFight(fight, 'history')
}

// Closing a fight goes back where it came from: the rival selector (refreshed: that rival is now
// attacked today) or the history.
export function leaveFight() {
  currentFight = null
  if (fightReturnView === 'history') battleView = 'history'
  else openRivals()
}
