import { executeTask } from '@dcl/sdk/ecs'
import { getRealm } from '~system/Runtime'
import { room } from '../shared/messages'
import { guard } from '../errorTrap'
import { PLAYTEST_DEBUG_PANEL } from '../debugFlags'

// Debug panel options that survive a scene reload: saved per account on the server
// (server/debugSettings.ts, which also holds the defaults). Asked for only in a preview or while
// PLAYTEST_DEBUG_PANEL is on, so a release build never applies them. The monster ones are applied by the server, which answers a
// change with progressUpdate.
export let debugSkipSplash = true
export let debugStarterMonsters = true
export let debugAllMonsters = false
export let debugFakeRivals = true

export function setupDebugSettings() {
  room.onMessage('debugSettingsUpdate', (data) => guard('debugSettingsUpdate', () => {
    debugSkipSplash = data.skipSplash
    debugStarterMonsters = data.starterMonsters
    debugAllMonsters = data.allMonsters
    debugFakeRivals = data.fakeRivals
  }))
  executeTask(async () => {
    const { realmInfo } = await getRealm({})
    if (realmInfo?.isPreview || PLAYTEST_DEBUG_PANEL) room.send('requestDebugSettings', {})
  })
}

export function setDebugSkipSplash(on: boolean) {
  debugSkipSplash = on
  saveDebugSettings()
}

export function setDebugStarterMonsters(on: boolean) {
  debugStarterMonsters = on
  saveDebugSettings()
}

export function setDebugAllMonsters(on: boolean) {
  debugAllMonsters = on
  saveDebugSettings()
}

export function setDebugFakeRivals(on: boolean) {
  debugFakeRivals = on
  saveDebugSettings()
  // Refreshes the rival selector if it's open.
  room.send('requestRivals', {})
}

function saveDebugSettings() {
  room.send('saveDebugSettings', { skipSplash: debugSkipSplash, starterMonsters: debugStarterMonsters, allMonsters: debugAllMonsters, fakeRivals: debugFakeRivals })
}
