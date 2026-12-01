import { Storage } from '@dcl/sdk/server'
import { room } from '../shared/messages'
import { type ChallengeMetric, WEEKLY_CHALLENGES } from '../shared/challenges'
import { weekIdFor } from '../shared/weeks'

// Weekly challenge progress (design/data-v2.md, section 6): one player key per week, so the reset is
// just a new key. Counters only; which challenges exist and their targets are in shared/challenges.ts.
const CHALLENGES_KEY_PREFIX = 'challenges-'

type ChallengeCounters = Partial<Record<ChallengeMetric, number>>

// Cached by promise per player and week (see teams.ts).
const countersCache = new Map<string, Promise<ChallengeCounters>>()

function getCounters(address: string, weekId: string): Promise<ChallengeCounters> {
  const cacheKey = `${address}|${weekId}`
  let counters = countersCache.get(cacheKey)
  if (!counters) {
    counters = (async () => (await Storage.player.get<ChallengeCounters>(address, CHALLENGES_KEY_PREFIX + weekId)) ?? {})()
    countersCache.set(cacheKey, counters)
  }
  return counters
}

async function sendChallenges(address: string, weekId: string) {
  const counters = await getCounters(address, weekId)
  room.send(
    'challengesUpdate',
    { weekId, progress: WEEKLY_CHALLENGES.map((challenge) => Math.min(challenge.target, counters[challenge.metric] ?? 0)) },
    { to: [address] }
  )
}

// Counts one more of `metric` for this week's challenges and sends the player their progress.
export async function countChallenge(address: string, metric: ChallengeMetric) {
  const weekId = weekIdFor(Date.now())
  const counters = await getCounters(address, weekId)
  counters[metric] = (counters[metric] ?? 0) + 1
  await Storage.player.set(address, CHALLENGES_KEY_PREFIX + weekId, counters)
  await sendChallenges(address, weekId)
}

export function setupChallenges(trackPlayer: (address: string) => void) {
  room.onMessage('requestChallenges', async (_data, context) => {
    if (!context) return
    trackPlayer(context.from)
    await sendChallenges(context.from, weekIdFor(Date.now()))
  })
}
