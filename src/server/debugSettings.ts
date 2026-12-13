import { Storage } from '@dcl/sdk/server'
import { room } from '../shared/messages'

// Preview debug panel options (hud/screens/DebugPanel.tsx), saved per account so they survive a
// scene reload. Only a preview client ever asks for or saves them, and they only change that
// client's own debug view, so nothing here needs validating.
const DEBUG_SETTINGS_KEY = 'debug-settings'

type DebugSettings = { skipSplash: boolean; unlockAllLevels: boolean }

export function setupDebugSettings() {
  room.onMessage('requestDebugSettings', async (_data, context) => {
    if (!context) return
    const saved = await Storage.player.get<DebugSettings>(context.from, DEBUG_SETTINGS_KEY)
    room.send(
      'debugSettingsUpdate',
      { skipSplash: saved?.skipSplash ?? false, unlockAllLevels: saved?.unlockAllLevels ?? false },
      { to: [context.from] }
    )
  })
  room.onMessage('saveDebugSettings', async (data, context) => {
    if (!context) return
    await Storage.player.set<DebugSettings>(context.from, DEBUG_SETTINGS_KEY, {
      skipSplash: data.skipSplash,
      unlockAllLevels: data.unlockAllLevels
    })
  })
}
