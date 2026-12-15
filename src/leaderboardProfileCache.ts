import { executeTask } from '@dcl/sdk/ecs'
import { DEBUG_FAKE_RIVAL_ENTRIES, DEBUG_RIVAL_PREFIX } from './debugFlags'
import { TRAINING_RIVAL } from './shared/combat'

const FAILED = '__failed__'
const faceUrlByAddr = new Map<string, string | typeof FAILED>()
const inFlight = new Set<string>()

// The Training Scout and the debug rivals (debugFlags DEBUG_FAKE_RIVALS) show the face of their faceAddress.
function normAddr(addr: string): string {
  if (addr === TRAINING_RIVAL.address) return TRAINING_RIVAL.faceAddress
  if (addr.startsWith(DEBUG_RIVAL_PREFIX)) return DEBUG_FAKE_RIVAL_ENTRIES[Number(addr.slice(DEBUG_RIVAL_PREFIX.length))]?.faceAddress ?? ''
  return addr ? addr.toLowerCase() : ''
}

// Whether the lambdas can have a profile for it: a wallet, or a Decentraland default avatar ('default11').
function hasProfile(key: string): boolean {
  return key.startsWith('0x') || key.startsWith('default')
}

/** Resolved face texture URL, or `undefined` if still loading / failed / not a wallet. */
export function getLeaderboardFaceUrl(addr: string): string | undefined {
  const k = normAddr(addr)
  if (!hasProfile(k)) return undefined
  const v = faceUrlByAddr.get(k)
  if (v === FAILED) return undefined
  return v
}

/** Fire-and-forget profile fetches for leaderboard wallets (Decentraland lambdas). */
export function prefetchLeaderboardFaces(addresses: string[]) {
  for (const raw of addresses) {
    const k = normAddr(raw)
    if (!hasProfile(k)) continue
    if (faceUrlByAddr.has(k) || inFlight.has(k)) continue
    inFlight.add(k)
    executeTask(async () => {
      try {
        const res = await fetch(`https://peer.decentraland.org/lambdas/profiles/${k}`)
        if (!res.ok) throw new Error(String(res.status))
        const j = (await res.json()) as {
          avatars?: Array<{ avatar?: { snapshots?: { face256?: string; face128?: string } } }>
        }
        const face =
          j?.avatars?.[0]?.avatar?.snapshots?.face256 || j?.avatars?.[0]?.avatar?.snapshots?.face128
        if (typeof face === 'string' && face.startsWith('http')) {
          faceUrlByAddr.set(k, face)
        } else {
          faceUrlByAddr.set(k, FAILED)
        }
      } catch {
        faceUrlByAddr.set(k, FAILED)
      } finally {
        inFlight.delete(k)
      }
    })
  }
}
