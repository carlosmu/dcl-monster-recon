import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { CLOSE_BUTTON_SIZE_PX, HUD_PANEL_RADIUS_PX, MATCH_POPUP_BORDER_COLOR, WINDOW_CLOSE_INSET_PX, getCanvasMainWidthPx, getScreenRightMarginPx } from '../layout'
import { ATLAS_02_IMAGE, CLOSE_BUTTON_UVS } from '../atlas'
import { answerLeaveFight, askLeaveFight, doesLeavingUseAttack } from '../../game/battle'
import { GameText } from '../GameText'
import { getSizes, renderAction } from './BattleScreen'
import { PANEL_BORDER_PX, PANEL_FILL, PANEL_SIDE_PADDING_PX } from './FightResultPanel'

const BACKDROP = Color4.create(0, 0, 0, 0.5)

// The windows' X, in the screen's top-right corner, where the corner row is outside a fight.
export function FightExitButton() {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: WINDOW_CLOSE_INSET_PX, right: getScreenRightMarginPx() },
        width: CLOSE_BUTTON_SIZE_PX,
        height: CLOSE_BUTTON_SIZE_PX
      }}
      uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: CLOSE_BUTTON_UVS }}
      onMouseDown={askLeaveFight}
    />
  )
}

// "Leave the fight?", in the fight result's dark panel, over everything. The pick's clock keeps running;
// if it plays the last card meanwhile, the question goes (battle.ts isLeaveAsked).
export function LeaveFightDialog() {
  const sizes = getSizes()
  return (
    <UiEntity
      uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', pointerFilter: 'block' }}
      uiBackground={{ color: BACKDROP }}
    >
      <UiEntity
        uiTransform={{
          width: getCanvasMainWidthPx() * 0.75,
          flexShrink: 0,
          flexDirection: 'column',
          alignItems: 'center',
          padding: PANEL_SIDE_PADDING_PX,
          borderRadius: HUD_PANEL_RADIUS_PX,
          borderWidth: PANEL_BORDER_PX,
          borderColor: MATCH_POPUP_BORDER_COLOR
        }}
        uiBackground={{ color: PANEL_FILL }}
      >
        <GameText text="Leave the fight?" fontSize={sizes.rankFont} />
        <GameText
          text={`You won't win or lose any stars.${doesLeavingUseAttack() ? "\nYou can't attack this rival again today." : ''}`}
          fontSize={sizes.statsFont}
          uiTransform={{ margin: { top: sizes.gap / 2 } }}
        />
        <UiEntity uiTransform={{ width: '100%', height: sizes.button, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', margin: { top: sizes.gap } }}>
          {renderAction('leave', 'Leave', () => answerLeaveFight(true), false, sizes)}
          <UiEntity uiTransform={{ width: sizes.gap, flexShrink: 0 }} />
          {renderAction('stay', 'STAY', () => answerLeaveFight(false), true, sizes)}
        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}
