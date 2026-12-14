import { isServer } from '@dcl/sdk/network'
import { setupUi } from './hud/setupUi'
import { setupTouchControls } from './touchControls'

export async function main() {
  if (isServer()) {
    const { startServer } = await import('./server/server')
    await startServer()
    return
  }

  setupTouchControls()

  setupUi()
}

