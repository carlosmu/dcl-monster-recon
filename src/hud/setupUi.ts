import { ReactEcsRenderer } from '@dcl/sdk/react-ecs'
import { setupGame, startGameLoop } from '../game/gameFlow'
import { MemoryMatchUi } from './MemoryMatchUi'

// Entry point called from main(). Same order as the old single-file setupUi(): game state, audio and
// network handlers first, then the UI renderer, then the per-frame game system.
export function setupUi() {
  setupGame()

  // virtualWidth/virtualHeight lets the renderer scale raw-px sizes to fit any real screen, per the
  // build-ui skill. On mobile the SDK replaces this 16:9 size with 1600x720 (see layout.ts).
  // screenInset: 'none' keeps the UI on the whole screen. The SDK now defaults it to 'device',
  // which wraps the UI in a container inset by UiCanvasInformation.screenInsetArea (notch, status
  // bar, home indicator) - so once the explorer started reporting real insets on mobile, the UI
  // stopped filling the screen. canvas_main already reserves its own top/bottom margins, so the
  // device inset was doubling up.
  ReactEcsRenderer.setUiRenderer(MemoryMatchUi, { virtualWidth: 1920, virtualHeight: 1080, screenInset: 'none' })

  startGameLoop()
}
