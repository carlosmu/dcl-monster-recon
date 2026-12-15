import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import { ATLAS_02_IMAGE, WEEKLY_REWARDS_CHECKBOX_OFF_UVS, WEEKLY_REWARDS_CHECKBOX_ON_UVS } from '../atlas'
import { closeTutorial, debugShowWelcome } from '../../game/tutorial'
import { debugToggleNotifications, notificationStack, screen } from '../../game/gameFlow'
import {
  debugAllMonsters,
  debugFakeRivals,
  debugSkipSplash,
  debugStarterMonsters,
  setDebugAllMonsters,
  setDebugFakeRivals,
  setDebugSkipSplash,
  setDebugStarterMonsters
} from '../../game/debugSettings'

// Debug panel, left edge of the screen (65px in, 205px down), for tools we use while testing.
// Rendered in a preview, and deployed while PLAYTEST_DEBUG_PANEL is on (MemoryMatchUi gates it on
// isDebugPanelEnabled()).
// One checkbox per tool. "Unlock 3 monsters" (each collection's first three) and "Give all monsters"
// only add monsters to what the game sees, never to the saved progress, so switching them off
// brings it back. "Fake rivals" lists the made-up ones in the rival selector. Settings that should survive a reload go through game/debugSettings.ts.
// On mobile the client's own profile and minimap cover the top-left corner, so the panel moves
// right of them and under the HUD bar.
const DEBUG_PANEL_LEFT_PX = 65
const DEBUG_PANEL_TOP_PX = 205
const DEBUG_PANEL_LEFT_MOBILE_PX = 120
const DEBUG_PANEL_TOP_MOBILE_PX = 130
const DEBUG_PANEL_WIDTH_PX = 250
const DEBUG_PANEL_PADDING_PX = 12
const DEBUG_PANEL_TITLE_FONT_SIZE_PX = 24
const DEBUG_ROW_HEIGHT_PX = 40
const DEBUG_CHECKBOX_SIZE_PX = 32
const DEBUG_LABEL_FONT_SIZE_PX = 16
const DEBUG_PANEL_COLOR = Color4.create(0, 0, 0, 0.75)

export function DebugPanel() {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: isMobile()
          ? { left: DEBUG_PANEL_LEFT_MOBILE_PX, top: DEBUG_PANEL_TOP_MOBILE_PX }
          : { left: DEBUG_PANEL_LEFT_PX, top: DEBUG_PANEL_TOP_PX },
        width: DEBUG_PANEL_WIDTH_PX,
        flexDirection: 'column',
        padding: DEBUG_PANEL_PADDING_PX,
        borderRadius: 10
      }}
      uiBackground={{ color: DEBUG_PANEL_COLOR }}
    >
      <Label
        value="Playtest Panel"
        fontSize={DEBUG_PANEL_TITLE_FONT_SIZE_PX}
        color={Color4.Yellow()}
        textAlign="middle-left"
        uiTransform={{ width: '100%', height: DEBUG_PANEL_TITLE_FONT_SIZE_PX * 1.4 }}
      />
      <DebugCheckbox label="Unlock 3 monsters" checked={debugStarterMonsters} onToggle={() => setDebugStarterMonsters(!debugStarterMonsters)} />
      <DebugCheckbox label="Skip splash" checked={debugSkipSplash} onToggle={() => setDebugSkipSplash(!debugSkipSplash)} />
      <DebugCheckbox label="Tutorial" checked={screen === 'tutorial'} onToggle={() => (screen === 'tutorial' ? closeTutorial() : debugShowWelcome())} />
      <DebugCheckbox label="Give all monsters" checked={debugAllMonsters} onToggle={() => setDebugAllMonsters(!debugAllMonsters)} />
      <DebugCheckbox label="Fake rivals" checked={debugFakeRivals} onToggle={() => setDebugFakeRivals(!debugFakeRivals)} />
      <DebugCheckbox label="Sample notifications" checked={notificationStack.length > 0} onToggle={debugToggleNotifications} />
    </UiEntity>
  )
}

// One tappable row: checkbox art (atlas_02 E5 / F5, the Weekly Rewards boxes) and its label.
function DebugCheckbox(props: { label: string; checked: boolean; onToggle: () => void }) {
  return (
    <UiEntity
      uiTransform={{ width: '100%', height: DEBUG_ROW_HEIGHT_PX, flexDirection: 'row', alignItems: 'center', margin: { top: 6 } }}
      onMouseDown={props.onToggle}
    >
      <UiEntity
        uiTransform={{ width: DEBUG_CHECKBOX_SIZE_PX, height: DEBUG_CHECKBOX_SIZE_PX, flexShrink: 0, margin: { right: 10 } }}
        uiBackground={{
          textureMode: 'stretch',
          texture: { src: ATLAS_02_IMAGE },
          uvs: props.checked ? WEEKLY_REWARDS_CHECKBOX_ON_UVS : WEEKLY_REWARDS_CHECKBOX_OFF_UVS
        }}
      />
      <Label
        value={props.label}
        fontSize={DEBUG_LABEL_FONT_SIZE_PX}
        color={Color4.White()}
        textAlign="middle-left"
        uiTransform={{ width: 0, flexGrow: 1, height: '100%' }}
      />
    </UiEntity>
  )
}
