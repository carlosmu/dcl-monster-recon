// Weekly challenges (design/data-v2.md, section 6): the same every week for now, collection and
// battle ones apart so a player who only plays alone can still complete theirs. They track progress
// only: no reward yet. Shared so the server counts and the client shows the same list.

export type ChallengeMetric = 'levelsCompleted' | 'monstersCaught' | 'fightsPlayed' | 'fightsWon'

export interface ChallengeDef {
  id: string
  kind: 'collection' | 'battle'
  metric: ChallengeMetric
  target: number
  title: string
}

// levelsCompleted: a level's last board won. monstersCaught: a monster caught after it.
// fightsPlayed / fightsWon: attacks on other players (practice fights against Training Scout and
// defences don't count).
export const WEEKLY_CHALLENGES: ChallengeDef[] = [
  { id: 'complete-3-levels', kind: 'collection', metric: 'levelsCompleted', target: 3, title: 'Complete 3 levels' },
  { id: 'catch-5-monsters', kind: 'collection', metric: 'monstersCaught', target: 5, title: 'Catch 5 monsters' },
  { id: 'play-3-fights', kind: 'battle', metric: 'fightsPlayed', target: 3, title: 'Fight 3 rivals' },
  { id: 'win-2-fights', kind: 'battle', metric: 'fightsWon', target: 2, title: 'Win 2 fights' }
]
