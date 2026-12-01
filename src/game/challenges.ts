import { room } from '../shared/messages'
import { guard } from '../errorTrap'
import { WEEKLY_CHALLENGES } from '../shared/challenges'
import { RESET_HOUR_UTC } from '../shared/weeks'

// This week's challenge progress, as the server counts it: challengeProgress[i] is for
// WEEKLY_CHALLENGES[i], capped at its target.
export let challengeProgress: number[] = WEEKLY_CHALLENGES.map(() => 0)

export function setupChallenges() {
  room.onMessage('challengesUpdate', (data) => guard('challengesUpdate', () => {
    challengeProgress = [...data.progress]
  }))
  room.send('requestChallenges', {})
}

// "3d 4h", "5h 12m", "8m": time left until the weekly reset (Monday 10:00 UTC).
export function getTimeUntilResetText(): string {
  const now = Date.now()
  const date = new Date(now)
  const daysUntilMonday = (8 - date.getUTCDay()) % 7 // getUTCDay(): 0 = Sunday, 1 = Monday
  let reset = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + daysUntilMonday, RESET_HOUR_UTC)
  if (reset <= now) reset += 7 * 24 * 60 * 60 * 1000
  const minutes = Math.floor((reset - now) / 60000)
  const days = Math.floor(minutes / (24 * 60))
  const hours = Math.floor((minutes % (24 * 60)) / 60)
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${minutes % 60}m`
  return `${minutes}m`
}
