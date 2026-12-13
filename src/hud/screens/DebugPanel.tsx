import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { UiCanvasInformation, engine } from '@dcl/sdk/ecs'
import { isMobile } from '@dcl/sdk/platform'
import { DEBUG_CANVAS_INFO } from '../../debugFlags'
import { fightTableCount, isAtFightTable } from '../../game/fightTables'
import { getCaughtSlots, hasOneOfEachType } from '../../game/teams'
import { ATLAS_02_IMAGE, WEEKLY_REWARDS_CHECKBOX_OFF_UVS, WEEKLY_REWARDS_CHECKBOX_ON_UVS } from '../atlas'
import { closeTutorial, debugShowWelcome } from '../../game/tutorial'
import { SERVER_OFFLINE_THRESHOLD, debugUnlockAllLevels, elapsedTime, lastServerTick, lastServerTickAt, screen } from '../../game/gameFlow'
import { debugGiveAllMonsters, debugSkipSplash, setDebugSkipSplash, toggleDebugUnlockAllLevels } from '../../game/debugSettings'

// Debug panel, left edge of the screen (65px in, 205px down), for tools we use while testing.
// Rendered only in preview (MemoryMatchUi gates it on isPreviewRealm()), never in a deployed build.
// Add a row per tool with DebugCheckbox, or a new row component next to it. Settings that should
// survive a reload go through game/debugSettings.ts.
const DEBUG_PANEL_LEFT_PX = 65
const DEBUG_PANEL_TOP_PX = 205
const DEBUG_PANEL_WIDTH_PX = 300
const DEBUG_PANEL_PADDING_PX = 12
const DEBUG_PANEL_TITLE_FONT_SIZE_PX = 16
const DEBUG_ROW_HEIGHT_PX = 40
const DEBUG_CHECKBOX_SIZE_PX = 32
const DEBUG_LABEL_FONT_SIZE_PX = 20
const DEBUG_READOUT_FONT_SIZE_PX = 14
const DEBUG_PANEL_COLOR = Color4.create(0, 0, 0, 0.75)
const DEBUG_BUTTON_COLOR = Color4.create(0.25, 0.35, 0.6, 1)

export function DebugPanel() {
  const serverOnline = lastServerTickAt !== null && elapsedTime - lastServerTickAt < SERVER_OFFLINE_THRESHOLD
  const canvasInfo = UiCanvasInformation.getOrNull(engine.RootEntity)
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
      <DebugButton label="Give all monsters" onPress={debugGiveAllMonsters} />
      <DebugReadout
        value={`Tables ${fightTableCount}, at one: ${isAtFightTable() ? 'yes' : 'no'}`}
        color={isAtFightTable() ? Color4.Green() : Color4.White()}
      />
      <DebugReadout
        value={`Caught ${getCaughtSlots().length}, battle: ${hasOneOfEachType() ? 'unlocked' : 'locked'}`}
        color={hasOneOfEachType() ? Color4.Green() : Color4.White()}
      />
      <DebugReadout
        value={serverOnline ? `Server online (tick ${lastServerTick})` : 'Server offline'}
        color={serverOnline ? Color4.create(0.2, 0.7, 0.3, 1) : Color4.create(0.9, 0.3, 0.3, 1)}
      />
      {DEBUG_CANVAS_INFO && (
        <DebugReadout
          value={
            canvasInfo
              ? `canvas ${canvasInfo.width.toFixed(0)}x${canvasInfo.height.toFixed(0)} dpr=${canvasInfo.devicePixelRatio.toFixed(2)} mobile=${isMobile()}`
              : 'canvas: null'
          }
          color={Color4.Yellow()}
        />
      )}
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

// One line of read-only status text (server heartbeat, canvas size).
function DebugReadout(props: { value: string; color: Color4 }) {
  return (
    <Label
      value={props.value}
      fontSize={DEBUG_READOUT_FONT_SIZE_PX}
      color={props.color}
      textAlign="middle-left"
      uiTransform={{ width: '100%', height: DEBUG_READOUT_FONT_SIZE_PX * 1.4, margin: { top: 6 } }}
    />
  )
}

// One tappable action row (no state to show), same height as a checkbox row.
function DebugButton(props: { label: string; onPress: () => void }) {
  return (
    <UiEntity
      uiTransform={{ width: '100%', height: DEBUG_ROW_HEIGHT_PX, alignItems: 'center', justifyContent: 'center', margin: { top: 6 }, borderRadius: 6 }}
      uiBackground={{ color: DEBUG_BUTTON_COLOR }}
      onMouseDown={props.onPress}
    >
      <Label value={props.label} fontSize={DEBUG_LABEL_FONT_SIZE_PX} color={Color4.White()} textAlign="middle-center" uiTransform={{ width: '100%', height: '100%' }} />
    </UiEntity>
  )
}
