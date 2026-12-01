// Battle stars and ranks (design/data-v2.md, section 5). Fights give stars, never Memory Match
// points. Shared so the server applies them and the client shows the same rank.
// PROVISIONAL values, to tune after playtest 1.

import type { Side } from './combat'

// Stars a fight gives each side, the same attacking or defending: a defence that holds earns like
// any win, one that falls loses a star (GDD). Stars never go below 0.
export const STARS_WIN = 3
export const STARS_LOSS = -1
export const STARS_DRAW = 0

// Permanent ranks, from the stars a player holds: they move up and down with them.
export const RANKS = [
  { name: 'Beginner', minStars: 0 },
  { name: 'Intermediate', minStars: 20 },
  { name: 'Advanced', minStars: 60 }
]

// The star change for `side` in a fight won by `winner` ('none' = a tied fight).
export function starsFor(winner: Side | 'none', side: Side): number {
  if (winner === 'none') return STARS_DRAW
  return winner === side ? STARS_WIN : STARS_LOSS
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
