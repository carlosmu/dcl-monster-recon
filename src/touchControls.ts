import { InputAction, TouchScreenControls, engine } from '@dcl/sdk/ecs'
import { battleView, currentFight } from './game/battle'
import { screen } from './game/gameFlow'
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

// full-screen: every control hidden. fight: the jump button too, its place is Fight!'s
// (hud/screens/FightHand.tsx MobileFightButton); it stays away for the whole fight, not just while
// Fight! is up, so a second tap there doesn't make the player jump. The rival selector covers it too.
type Mode = 'normal' | 'full-screen' | 'fight'
let mode: Mode = 'normal'

function getMode(): Mode {
  if (isFullScreenWindowOpen()) return 'full-screen'
  return screen === 'battle' && (battleView === 'rivals' || (battleView === 'fight' && currentFight !== null)) ? 'fight' : 'normal'
}

export function setupTouchControls() {
  TouchScreenControls.hide(HIDDEN_BUTTONS)
  // While a window is full screen on mobile (hud/visibility.ts isFullScreenWindowOpen) the joystick,
  // the jump button and the crosshair go, and come back when it closes.
  engine.addSystem(() => {
    const next = getMode()
    if (next === mode) return
    mode = next
    if (mode === 'full-screen') {
      TouchScreenControls.hideAll()
      TouchScreenControls.hideJoystick()
      TouchScreenControls.hideCrosshair()
    } else {
      TouchScreenControls.showAll() // clears the hide list, so the usual hidden buttons go back on it
      TouchScreenControls.hide(mode === 'fight' ? [...HIDDEN_BUTTONS, InputAction.IA_JUMP] : HIDDEN_BUTTONS)
      TouchScreenControls.showJoystick()
      TouchScreenControls.showCrosshair()
    }
  })
}
