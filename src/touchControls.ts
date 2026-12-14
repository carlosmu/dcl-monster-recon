import { InputAction, TouchScreenControls, engine } from '@dcl/sdk/ecs'
import { isFullScreenWindowOpen } from './hud/visibility'

// Mobile's native on-screen controls (no-op on desktop). Normally only the jump button and the
// joystick: hiding E, F, pointer (hand) and 1-4 also removes the "+" overflow toggle.
const HIDDEN_BUTTONS = [
  InputAction.IA_POINTER,
  InputAction.IA_PRIMARY,
  InputAction.IA_SECONDARY,
  InputAction.IA_ACTION_3,
  InputAction.IA_ACTION_4,
  InputAction.IA_ACTION_5,
  InputAction.IA_ACTION_6
]

let cleared = false // every control hidden (a full-screen window is open)

export function setupTouchControls() {
  TouchScreenControls.hide(HIDDEN_BUTTONS)
  // While a window is full screen on mobile (hud/visibility.ts isFullScreenWindowOpen) the joystick,
  // the jump button and the crosshair go, and come back when it closes.
  engine.addSystem(() => {
    const clear = isFullScreenWindowOpen()
    if (clear === cleared) return
    cleared = clear
    if (clear) {
      TouchScreenControls.hideAll()
      TouchScreenControls.hideJoystick()
      TouchScreenControls.hideCrosshair()
    } else {
      TouchScreenControls.showAll() // clears the hide list, so the usual hidden buttons go back on it
      TouchScreenControls.hide(HIDDEN_BUTTONS)
      TouchScreenControls.showJoystick()
      TouchScreenControls.showCrosshair()
    }
  })
}
