import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { ATLAS_02_IMAGE, WEEKLY_REWARDS_CHECKBOX_OFF_UVS, WEEKLY_REWARDS_CHECKBOX_ON_UVS } from '../atlas'
import { closeTutorial, debugShowWelcome } from '../../game/tutorial'
import { debugUnlockAllLevels, screen } from '../../game/gameFlow'
import { debugSkipSplash, setDebugSkipSplash, toggleDebugUnlockAllLevels } from '../../game/debugSettings'

// Debug panel, left edge of the screen (50px in, 150px down), for tools we use while testing.
// Rendered only in preview (MemoryMatchUi gates it on isPreviewRealm()), never in a deployed build.
// Add a row per tool with DebugCheckbox, or a new row component next to it. Settings that should
// survive a reload go through game/debugSettings.ts.
const DEBUG_PANEL_LEFT_PX = 50
const DEBUG_PANEL_TOP_PX = 150
const DEBUG_PANEL_WIDTH_PX = 300
const DEBUG_PANEL_PADDING_PX = 12
const DEBUG_PANEL_TITLE_FONT_SIZE_PX = 16
const DEBUG_ROW_HEIGHT_PX = 40
const DEBUG_CHECKBOX_SIZE_PX = 32
const DEBUG_LABEL_FONT_SIZE_PX = 20
const DEBUG_PANEL_COLOR = Color4.create(0, 0, 0, 0.75)

export function DebugPanel() {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: DEBUG_PANEL_LEFT_PX, top: DEBUG_PANEL_TOP_PX },
        width: DEBUG_PANEL_WIDTH_PX,
        flexDirection: 'column',
        padding: DEBUG_PANEL_PADDING_PX,
        borderRadius: 10
      }}
      uiBackground={{ color: DEBUG_PANEL_COLOR }}
    >
      <Label
        value="DEBUG (preview only)"
        fontSize={DEBUG_PANEL_TITLE_FONT_SIZE_PX}
        color={Color4.Yellow()}
        textAlign="middle-left"
        uiTransform={{ width: '100%', height: DEBUG_PANEL_TITLE_FONT_SIZE_PX * 1.4 }}
      />
      <DebugCheckbox label="Unlock all levels" checked={debugUnlockAllLevels} onToggle={toggleDebugUnlockAllLevels} />
      <DebugCheckbox label="Skip splash (logo)" checked={debugSkipSplash} onToggle={() => setDebugSkipSplash(!debugSkipSplash)} />
      <DebugCheckbox label="Welcome / tutorial" checked={screen === 'tutorial'} onToggle={() => (screen === 'tutorial' ? closeTutorial() : debugShowWelcome())} />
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
