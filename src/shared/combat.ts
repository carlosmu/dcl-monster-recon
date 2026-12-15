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
  // Levels count the type bonus (fightLevel). 'type': the winner had the bonus; 'level': it won on
  // its own level, same type or against the bonus; 'captures': levels tied, more power
  // (monsterPower); 'draw': levels and power tied.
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

// A monster that lost its round in a lost attack loses 1 power, down to 1 (decided 2026-12-15): its
// captures after it. Catches past MAX_POWER don't soften it.
export function capturesAfterLoss(captures: number): number {
  return captures <= 1 ? captures : monsterPower(captures) - 1
}

// The practice rival every player can attack, so the rival selector is never empty and a first
// fight can be won: a fixed defence of the first collection's first three monsters (one of each
// type), caught once each. No daily limit, no history, no stars (server/battle.ts).
export const TRAINING_RIVAL = {
  address: 'training-scout',
  playerName: 'Training Scout',
  faceAddress: 'default2', // one of Decentraland's default avatar profiles (leaderboardProfileCache.ts)
  defense: [0, 1, 2],
  captures: 1
}

// Strength is strong against Instinct, Instinct against Focus, Focus against Strength. The strong
// side fights with TYPE_BONUS extra levels instead of always winning (decided 2026-12-14).
// PROVISIONAL value, to tune in playtests.
export const TYPE_BONUS = 5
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

type TypeAndLevel = Pick<FightMonster, 'type' | 'level'>

// The level a monster fights a rival with: its own, plus TYPE_BONUS when its type is the strong one.
export function fightLevel(monster: TypeAndLevel, rival: TypeAndLevel): number {
  return monster.level + (BEATS[monster.type] === rival.type ? TYPE_BONUS : 0)
}

export function resolveMatchUp(attacker: FightMonster, defender: FightMonster): MatchUp {
  const attackerLevel = fightLevel(attacker, defender)
  const defenderLevel = fightLevel(defender, attacker)
  if (attackerLevel !== defenderLevel) {
    const attackerWins = attackerLevel > defenderLevel
    const [best, worst] = attackerWins ? [attacker, defender] : [defender, attacker]
    return { attacker, defender, winner: attackerWins ? 'attacker' : 'defender', reason: BEATS[best.type] === worst.type ? 'type' : 'level' }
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
// sums -> nobody wins. The sums are of plain levels, without the type bonus.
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

// How hard a defence is for a player who sees it and plays their best monster of each type: of the six
// orders they can play them in, how many win and how many lose. A rival of their own level is 'even' (one
// wins, one loses, the rest draw); one a few levels up is 'hard' (a single order wins).
export type Difficulty = 'easy' | 'even' | 'hard' | 'impossible'
const ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
export function getDifficulty(best: FightTeam, defence: FightTeam): Difficulty {
  const winners = ORDERS.map(([a, b, c]) => resolveFight([best[a], best[b], best[c]], defence).winner)
  const wins = winners.filter((winner) => winner === 'attacker').length
  const losses = winners.filter((winner) => winner === 'defender').length
  if (wins === 0) return 'impossible'
  return wins > losses ? 'easy' : wins === losses ? 'even' : 'hard'
}

function sumLevels(team: FightTeam): number {
  return team.reduce((sum, monster) => sum + monster.level, 0)
}
