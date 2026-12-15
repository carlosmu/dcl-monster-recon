import { isMobile } from '@dcl/sdk/platform'
import { isBoardSequenceRunning, screen } from '../game/gameFlow'
import { battleView } from '../game/battle'
import { isCelebrationCameraActive } from '../celebration'
import { isTutorialCinematicActive } from '../tutorialChase'
import { isSplashActive } from '../splash'
import { isBoardWindowVisible } from './anim'

// Which parts of the HUD are on screen right now. Every rule lives here, so a new moment that
// should hide something is one line in this file rather than a condition spread over the screens.
//
// | Moment                                  | HUD bar | Corner row | Feed |
// | Splash / tutorial cinematic             |   no    |     no     |  no  |
// | Full-screen window (mobile, see below)  |   no    |     no     |  no  |
// | Rival selector (right-hand panel)       |   no    |     no     |  no  |
// | Celebration camera (3s orbit)           |   yes   |     no     |  no  |
// | Board window up                         |   yes   |     no     |  no  |
// | Combat tutorial window                  |   yes   |     no     |  yes |
// | Fight                                   |   yes   |     no     |  no  |
// | Win sequence, chase, "Time's up"        |   yes   |     no     |  yes |
// | Anything else                           |   yes   |     yes    |  yes |
//
// The bar's buttons (language, effects, music) go with the bar, but stay up in the rival selector.
//
// The corner row hides during the win sequence / "Time's up" because its buttons ignore taps then
// (gameFlow.isBoardSequenceRunning) - a button that does nothing reads as broken.
export interface HudVisibility {
  hudBar: boolean
  barButtons: boolean
  cornerRow: boolean
  notificationFeed: boolean
}

// On mobile the corner row's windows (Codex, My Defense and its fight history, Leaderboard, Challenges)
// take the whole screen: the rest of the scene's UI goes (the HUD
// above, the Weekly Rewards button and the debug panel in MemoryMatchUi.tsx) and so do the native
// touch controls (touchControls.ts).
export function isFullScreenWindowOpen(): boolean {
  if (!isMobile()) return false
  if (screen === 'battle') return battleView === 'teams' || battleView === 'history'
  return screen === 'inventory' || screen === 'leaderboard' || screen === 'challenges'
}

// The rival selector (RivalsPanel.tsx) opens beside the player; the rest of the HUD hides, except the bar's buttons.
export function isRivalsPanelOpen(): boolean {
  return screen === 'battle' && battleView === 'rivals'
}

export function getHudVisibility(): HudVisibility {
  if (isSplashActive() || isTutorialCinematicActive() || isFullScreenWindowOpen()) {
    return { hudBar: false, barButtons: false, cornerRow: false, notificationFeed: false }
  }
  if (isRivalsPanelOpen()) return { hudBar: false, barButtons: true, cornerRow: false, notificationFeed: false }
  const celebrating = isCelebrationCameraActive()
  const onBoard = isBoardWindowVisible()
  const fighting = screen === 'battle' && battleView === 'fight'
  return {
    hudBar: true,
    barButtons: true,
    cornerRow: !celebrating && !onBoard && !isBoardSequenceRunning() && screen !== 'tutorial' && !fighting,
    notificationFeed: !celebrating && !onBoard && !fighting
  }
}
