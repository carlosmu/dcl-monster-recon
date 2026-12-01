// Week and day boundaries shared by the server's weekly boards and daily limits.

// Reset happens at 10:00 UTC rather than midnight so it doesn't cut off night-owl EU players or
// hit NA players mid-Sunday-evening.
export const RESET_HOUR_UTC = 10

// Identifies a week by the UTC date of its Monday (YYYY-MM-DD), so keys sort chronologically and the
// week boundary is exactly Monday 10:00 UTC - the reset the leaderboard screen advertises.
export function weekIdFor(timestamp: number): string {
  const date = new Date(timestamp - RESET_HOUR_UTC * 60 * 60 * 1000)
  const daysSinceMonday = (date.getUTCDay() + 6) % 7 // getUTCDay(): 0 = Sunday
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - daysSinceMonday))
    .toISOString()
    .slice(0, 10)
}

// Identifies a day (YYYY-MM-DD) with the same 10:00 UTC boundary, for the battle daily limit.
export function resetDayIdFor(timestamp: number): string {
  return new Date(timestamp - RESET_HOUR_UTC * 60 * 60 * 1000).toISOString().slice(0, 10)
}
