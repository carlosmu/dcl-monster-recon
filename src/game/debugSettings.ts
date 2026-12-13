import { executeTask } from '@dcl/sdk/ecs'
import { getRealm } from '~system/Runtime'
import { room } from '../shared/messages'
import { guard } from '../errorTrap'
import { debugUnlockAllLevels, setDebugUnlockAllLevels } from './gameFlow'

// Preview debug panel options that survive a scene reload: saved per account on the server
// (server/debugSettings.ts). Asked for only in a preview, so a deployed build never applies them.
export let debugSkipSplash = false

export function setupDebugSettings() {
  room.onMessage('debugSettingsUpdate', (data) => guard('debugSettingsUpdate', () => {
    debugSkipSplash = data.skipSplash
    if (data.unlockAllLevels !== debugUnlockAllLevels) setDebugUnlockAllLevels(data.unlockAllLevels)
  }))
  executeTask(async () => {
    const { realmInfo } = await getRealm({})
    if (realmInfo?.isPreview) room.send('requestDebugSettings', {})
  })
}

export function setDebugSkipSplash(on: boolean) {
  debugSkipSplash = on
  saveDebugSettings()
}

export function toggleDebugUnlockAllLevels() {
  setDebugUnlockAllLevels(!debugUnlockAllLevels)
  saveDebugSettings()
}

function saveDebugSettings() {
  room.send('saveDebugSettings', { skipSplash: debugSkipSplash, unlockAllLevels: debugUnlockAllLevels })
}

// Not a setting: marks every monster caught in this account's saved progress (preview storage only;
// the server refuses it outside a preview). The server answers with progressUpdate.
export function debugGiveAllMonsters() {
  room.send('debugGiveAllMonsters', {})
}
