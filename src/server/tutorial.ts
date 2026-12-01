import { Storage } from '@dcl/sdk/server'
import { room } from '../shared/messages'

// The welcome panel and combat tutorial show once per account, and only to new players: an account
// that already has saved progress (a V1 player) is marked as shown without seeing it.
const TUTORIAL_KEY = 'tutorial-shown'

export function setupTutorial(hasSavedProgress: (address: string) => Promise<boolean>, trackPlayer: (address: string) => void) {
  room.onMessage('requestTutorial', async (_data, context) => {
    if (!context) return
    const address = context.from
    trackPlayer(address)
    if ((await Storage.player.get<boolean>(address, TUTORIAL_KEY)) === true) {
      room.send('tutorialUpdate', { show: false }, { to: [address] })
      return
    }
    const show = !(await hasSavedProgress(address))
    await Storage.player.set(address, TUTORIAL_KEY, true)
    room.send('tutorialUpdate', { show }, { to: [address] })
  })
}
