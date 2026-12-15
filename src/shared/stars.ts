// Battle stars and ranks (design/data-v2.md, section 5). Fights give stars, never Memory Match
// points. Shared so the server applies them and the client shows the same rank.
// PROVISIONAL values, to tune in playtests.

import type { Difficulty, Side } from './combat'

// Stars a fight gives each side, by how hard the rival was for the attacker (decided 2026-12-15): hard
// wins pay more, and a defence that falls to someone much stronger loses nothing. One that holds an
// impossible attack earns nothing either, so nobody can lose on purpose to feed a friend. A draw gives 0.
// Stars never go below 0.
export const ATTACK_WIN_STARS: Record<Difficulty, number> = { easy: 2, even: 3, hard: 4, impossible: 0 }
const ATTACK_LOSS_STARS = -1
const DEFENSE_HELD_STARS: Record<Difficulty, number> = { easy: 3, even: 3, hard: 1, impossible: 0 }
const DEFENSE_FELL_STARS: Record<Difficulty, number> = { easy: 0, even: -1, hard: -1, impossible: 0 }

// Permanent ranks, from the stars a player holds: they move up and down with them.
export const RANKS = [
  { name: 'Beginner', minStars: 0 },
  { name: 'Intermediate', minStars: 20 },
  { name: 'Advanced', minStars: 60 }
]

// The star change for `side` in a fight won by `winner` ('none' = a tied fight).
export function starsFor(winner: Side | 'none', side: Side, difficulty: Difficulty): number {
  if (winner === 'none') return 0
  if (side === 'attacker') return winner === 'attacker' ? ATTACK_WIN_STARS[difficulty] : ATTACK_LOSS_STARS
  return winner === 'defender' ? DEFENSE_HELD_STARS[difficulty] : DEFENSE_FELL_STARS[difficulty]
}

export function getRankIndex(stars: number): number {
  let index = 0
  for (let i = 0; i < RANKS.length; i++) if (stars >= RANKS[i].minStars) index = i
  return index
}

export function getRankName(stars: number): string {
  return RANKS[getRankIndex(stars)].name
}

// Progress toward the next rank: its name and the stars still missing, or null at the top rank;
// fraction is 0..1 through the current rank.
export function getNextRank(stars: number): { name: string; starsToGo: number; fraction: number } | null {
  const index = getRankIndex(stars)
  const next = RANKS[index + 1]
  if (next === undefined) return null
  const from = RANKS[index].minStars
  return { name: next.name, starsToGo: next.minStars - stars, fraction: (stars - from) / (next.minStars - from) }
}
