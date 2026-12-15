import { Storage } from '@dcl/sdk/server'
// The SDK has no isPreview export; this deep path is the documented working one.
import { isPreview } from '@dcl/asset-packs/dist/admin-toolkit-ui/fetch-utils'
import { room } from '../shared/messages'
import { PLAYTEST_DEBUG_PANEL, PLAYTEST_STARTER_PACK } from '../debugFlags'

// Debug panel options (hud/screens/DebugPanel.tsx), saved per account so they survive a scene
// reload. Used in a preview, and deployed while PLAYTEST_DEBUG_PANEL is on; they only change what
// that account is shown (never its saved progress), so nothing here needs validating.
const DEBUG_SETTINGS_KEY = 'debug-settings'

type DebugSettings = { skipSplash: boolean; starterMonsters: boolean; allMonsters: boolean; fakeRivals: boolean }

const DEFAULTS: DebugSettings = { skipSplash: true, starterMonsters: true, allMonsters: false, fakeRivals: true }

// Cached by promise, like server.ts's progressCache, so concurrent reads share one Storage read.
const cache = new Map<string, Promise<DebugSettings>>()

function getDebugSettings(address: string): Promise<DebugSettings> {
  let settings = cache.get(address)
  if (!settings) {
    settings = (async () => ({ ...DEFAULTS, ...((await Storage.player.get<Partial<DebugSettings>>(address, DEBUG_SETTINGS_KEY)) ?? {}) }))()
    cache.set(address, settings)
  }
  return settings
}

// Monsters shown as caught on top of the saved progress (server.ts getShownProgress), never saved:
// what the debug panel says (in a preview, or deployed with PLAYTEST_DEBUG_PANEL); otherwise the
// playtest starter pack if it's on.
export async function getDebugMonsters(address: string): Promise<'none' | 'starter' | 'all'> {
  if (!isPreview() && !PLAYTEST_DEBUG_PANEL) return PLAYTEST_STARTER_PACK ? 'starter' : 'none'
  const settings = await getDebugSettings(address)
  return settings.allMonsters ? 'all' : settings.starterMonsters ? 'starter' : 'none'
}

// Whether the account's rival selector lists the made-up rivals (debugFlags DEBUG_FAKE_RIVALS).
export async function showsFakeRivals(address: string): Promise<boolean> {
  return (await getDebugSettings(address)).fakeRivals
}

// onMonstersChanged: the account's shown monsters changed, so it gets its progress again.
export function setupDebugSettings(onMonstersChanged: (address: string) => void) {
  room.onMessage('requestDebugSettings', async (_data, context) => {
    if (!context) return
    const { skipSplash, starterMonsters, allMonsters, fakeRivals } = await getDebugSettings(context.from)
    room.send('debugSettingsUpdate', { skipSplash, starterMonsters, allMonsters, fakeRivals }, { to: [context.from] })
  })
  room.onMessage('saveDebugSettings', async (data, context) => {
    if (!context) return
    const settings: DebugSettings = { skipSplash: data.skipSplash, starterMonsters: data.starterMonsters, allMonsters: data.allMonsters, fakeRivals: data.fakeRivals }
    cache.set(context.from, Promise.resolve(settings))
    await Storage.player.set<DebugSettings>(context.from, DEBUG_SETTINGS_KEY, settings)
    onMonstersChanged(context.from)
  })
}
