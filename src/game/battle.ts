import { getPlayer } from '@dcl/sdk/players'
import { room } from '../shared/messages'
import { guard } from '../errorTrap'
import { elapsedTime } from './gameFlow'
import type { FightMonster, MonsterType } from '../shared/combat'

// Async PvP on the client: the Battle screen's views (teams, rival selector, fight), the rivals the
// server sent, and the fight being shown. The server resolves every fight; this only asks and shows.

export type BattleView = 'teams' | 'rivals' | 'fight'

export interface Rival {
  address: string
  playerName: string
  level: number
  attackedToday: boolean
  practice: boolean // the training rival (shared/combat.ts TRAINING_RIVAL)
}

export interface ShownFight {
  attackerName: string
  defenderName: string
  attackerTeam: FightMonster[]
  defenderTeam: FightMonster[]
  matchUps: { winner: string; reason: string }[]
  winner: string
  decidedBy: string
}

export let battleView: BattleView = 'teams'
export let rivals: Rival[] = []
export let rivalsLoaded = false
export let currentFight: ShownFight | null = null
export let fightShownAt = 0
// The last refused attack's reason, shown on the rival selector.
export let battleMessage = ''
let attacking = false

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
    const toMonster = (m: { slot: number; type: string; level: number }): FightMonster => ({ slot: m.slot, type: m.type as MonsterType, level: m.level })
    currentFight = {
      attackerName: data.attackerName,
      defenderName: data.defenderName,
      attackerTeam: data.attackerTeam.map(toMonster),
      defenderTeam: data.defenderTeam.map(toMonster),
      matchUps: data.matchUps.map((m) => ({ ...m })),
      winner: data.winner,
      decidedBy: data.decidedBy
    }
    fightShownAt = elapsedTime
    battleView = 'fight'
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

// Back to the rival selector after a fight, with the list refreshed (that rival is now attacked).
export function leaveFight() {
  currentFight = null
  openRivals()
}
