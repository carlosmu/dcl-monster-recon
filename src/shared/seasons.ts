import { RESET_HOUR_UTC } from './weeks'

// Seasons: every SEASON_WEEKS weeks a new collection comes out and is the featured one until the
// next. All published collections stay playable; a season only decides which one is featured and
// keeps its own leaderboard. A collection with a season is hidden until that season starts, so the
// next ones can be ready in advance: append the collection (game/collections.ts, checkpoints.json,
// its images) and its entry below, then publish.
// A collection with no season would always be out. Seasons go in the order their collections were
// appended, so the collections out at any time are always the first N.

export const SEASON_WEEKS = 8

// PROVISIONAL (YYYY-MM-DD, a Monday; seasons start at RESET_HOUR_UTC): Season 1 is Vegetables and
// Season 2 Insects, which v2 launches with. Set so Season 2 starts on the v2 launch Monday (8 weeks
// after this date); for the playtest it's on from 2026-12-14.
const SEASON_1_START = '2026-10-19'

// Season n's featured collection is SEASONS[n - 1] (a CollectionConfig id).
export const SEASONS: { collectionId: string }[] = [{ collectionId: 'prizes_01' }, { collectionId: 'prizes_02' }]

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const FIRST_START_MS = Date.parse(`${SEASON_1_START}T00:00:00Z`) + RESET_HOUR_UTC * 60 * 60 * 1000

// When season n (1-based) starts, in ms.
export function seasonStartMs(season: number): number {
  return FIRST_START_MS + (season - 1) * SEASON_WEEKS * WEEK_MS
}

// The season on at timestamp: 0 before Season 1. Past the last one prepared, the last stays on.
export function seasonFor(timestamp: number): number {
  if (timestamp < FIRST_START_MS) return 0
  const season = Math.floor((timestamp - FIRST_START_MS) / (SEASON_WEEKS * WEEK_MS)) + 1
  return Math.min(season, SEASONS.length)
}

// The featured collection's id at timestamp, or '' before Season 1.
export function featuredCollectionId(timestamp: number): string {
  return SEASONS[seasonFor(timestamp) - 1]?.collectionId ?? ''
}

// Whether a collection is out at timestamp: no season, or its season has started.
export function isCollectionPublished(collectionId: string, timestamp: number): boolean {
  const index = SEASONS.findIndex((s) => s.collectionId === collectionId)
  return index === -1 || timestamp >= seasonStartMs(index + 1)
}
