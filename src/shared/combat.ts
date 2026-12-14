import { levelInCollection } from '../game/collections'

// Fight resolution (design/data-v2.md, section 4): one pure function for every fight, async and in
// person. No randomness and no engine state, so the same two teams always give the same result, and
// the server can compute it once and store it for replays. Shared so the client could preview it.

export type MonsterType = 'Strength' | 'Instinct' | 'Focus'

// A monster as it enters a fight. level is the monster's number (monsterLevel); captures, how many
// times its owner had caught it, frozen here so a replay doesn't change after more catches.
export interface FightMonster {
  slot: number
  type: MonsterType
  level: number
  captures: number
}

// In fight order: 1st, 2nd, 3rd.
export type FightTeam = [FightMonster, FightMonster, FightMonster]

export type Side = 'attacker' | 'defender'

export interface MatchUp {
  attacker: FightMonster
  defender: FightMonster
  winner: Side | 'draw'
  // 'type': the type triangle decided it; 'level': same type, higher level; 'captures': same type
  // and level (the same monster, or its peer in another collection), more power (monsterPower);
  // 'draw': same type, level and power.
  reason: 'type' | 'level' | 'captures' | 'draw'
}

export interface FightOutcome {
  matchUps: MatchUp[]
  winner: Side | 'none'
  // 'matchUps': more match-ups won; 'levelSum': match-ups tied, higher sum of the trio's levels;
  // 'none': everything tied, nobody wins.
  decidedBy: 'matchUps' | 'levelSum' | 'none'
}

// A monster's level is its number within its collection: the Memory Match level that awards it
// (tomato 1, carrot 2, ...), so every collection runs 1-20 on its own. Decided 2026-12-13; how many
// times it was caught is its captures, a separate number.
export function monsterLevel(slot: number): number {
  return levelInCollection(slot)
}

// A monster's power: its captures, up to MAX_POWER (decided 2026-12-14). Replaying its level to
// catch it again powers it up; past MAX_POWER more captures still count but no longer help in a fight.
export const MAX_POWER = 10
export function monsterPower(captures: number): number {
  return Math.min(captures, MAX_POWER)
}

// The practice rival every player can attack, so the rival selector is never empty and a first
// fight can be won: a fixed defence of the first collection's first three monsters (one of each
// type), caught once each. No daily limit, no history, no stars (server/battle.ts).
export const TRAINING_RIVAL = {
  address: 'training-scout',
  playerName: 'Training Scout',
  defense: [0, 1, 2],
  captures: 1
}

// Strength beats Instinct, Instinct beats Focus, Focus beats Strength.
const BEATS: Record<MonsterType, MonsterType> = {
  Strength: 'Instinct',
  Instinct: 'Focus',
  Focus: 'Strength'
}

// The type a type beats, and the one that beats it (the Codex's "Strong against" / "Weak against").
export function typeBeats(type: MonsterType): MonsterType {
  return BEATS[type]
}

export function typeBeatenBy(type: MonsterType): MonsterType {
  return (Object.keys(BEATS) as MonsterType[]).find((other) => BEATS[other] === type) ?? type
}

export function resolveMatchUp(attacker: FightMonster, defender: FightMonster): MatchUp {
  if (attacker.type !== defender.type) {
    return { attacker, defender, winner: BEATS[attacker.type] === defender.type ? 'attacker' : 'defender', reason: 'type' }
  }
  if (attacker.level !== defender.level) {
    return { attacker, defender, winner: attacker.level > defender.level ? 'attacker' : 'defender', reason: 'level' }
  }
  const attackerPower = monsterPower(attacker.captures)
  const defenderPower = monsterPower(defender.captures)
  if (attackerPower !== defenderPower) {
    return { attacker, defender, winner: attackerPower > defenderPower ? 'attacker' : 'defender', reason: 'captures' }
  }
  return { attacker, defender, winner: 'draw', reason: 'draw' }
}

// 1st vs 1st, 2nd vs 2nd, 3rd vs 3rd; whoever wins more match-ups wins. Provisional tie-breaks
// (GDD, final rules set in week 3): match-ups tied -> the higher sum of the trio's levels; equal
// sums -> nobody wins.
export function resolveFight(attackerTeam: FightTeam, defenderTeam: FightTeam): FightOutcome {
  const matchUps = attackerTeam.map((attacker, index) => resolveMatchUp(attacker, defenderTeam[index]))
  const attackerWins = matchUps.filter((m) => m.winner === 'attacker').length
  const defenderWins = matchUps.filter((m) => m.winner === 'defender').length
  if (attackerWins !== defenderWins) {
    return { matchUps, winner: attackerWins > defenderWins ? 'attacker' : 'defender', decidedBy: 'matchUps' }
  }
  const attackerSum = sumLevels(attackerTeam)
  const defenderSum = sumLevels(defenderTeam)
  if (attackerSum !== defenderSum) {
    return { matchUps, winner: attackerSum > defenderSum ? 'attacker' : 'defender', decidedBy: 'levelSum' }
  }
  return { matchUps, winner: 'none', decidedBy: 'none' }
}

function sumLevels(team: FightTeam): number {
  return team.reduce((sum, monster) => sum + monster.level, 0)
}
