import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { DEBUG_BORDER_RED, DEBUG_BORDER_WHITE, DEBUG_LAYOUT_BORDERS, DEBUG_SCORE_OVERRIDE } from '../../debugFlags'
import { HEADER_LEFT_BOX_HEIGHT_PX, HEADER_LEFT_BOX_PADDING_PX, HEADER_LEFT_BOX_WIDTH_PX, HEADER_LEFT_COLUMN_FRACTION, HEADER_RIGHT_ICON_SIZE_PX, STAT_FONT_SIZE_PX, STAT_ICON_SIZE_PX } from '../layout'
import { BACK_IMAGE, CODEX_BUTTON_UVS, LEADERBOARD_BUTTON_UVS, SCORE_BACKGROUND_UVS, SCORE_ICON_UVS, TIMER_ICON_UVS } from '../atlas'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE } from '../../bitmapFont'
import { previousScreen, screen, showInventory, showLeaderboard, timeRemaining, totalScore } from '../../game/gameFlow'
import { getPausedBlinkColor, getTimerColor } from '../anim'

export function Header() {
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: 'auto',
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
        borderColor: DEBUG_BORDER_RED
      }}
    >
      <UiEntity
        uiTransform={{
          width: `${HEADER_LEFT_COLUMN_FRACTION * 100}%`,
          height: 'auto',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-start',
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_WHITE
        }}
      >
        <UiEntity
          uiTransform={{
            width: HEADER_LEFT_BOX_WIDTH_PX,
            height: HEADER_LEFT_BOX_HEIGHT_PX,
            flexShrink: 0,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: { left: HEADER_LEFT_BOX_PADDING_PX, right: HEADER_LEFT_BOX_PADDING_PX },
            borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
            borderColor: DEBUG_BORDER_WHITE
          }}
        >
          <UiEntity
            uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%' }}
            uiBackground={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: SCORE_BACKGROUND_UVS }}
          />
          <UiEntity uiTransform={{ width: STAT_ICON_SIZE_PX, height: STAT_ICON_SIZE_PX, flexShrink: 0 }} uiBackground={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: SCORE_ICON_UVS }} />
          <UiEntity uiTransform={{ flexGrow: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
            <BitmapText
              text={DEBUG_SCORE_OVERRIDE ? '99.999' : `${totalScore}`}
              font={GERM_ONE_FONT}
              image={GERM_ONE_IMAGE}
              fontSize={STAT_FONT_SIZE_PX}
              color={Color4.White()}
            />
          </UiEntity>
        </UiEntity>

        {(screen === 'board' || previousScreen === 'board') && (
          <UiEntity
            uiTransform={{
              width: HEADER_LEFT_BOX_WIDTH_PX,
              height: HEADER_LEFT_BOX_HEIGHT_PX,
              flexShrink: 0,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              margin: { left: 8 },
              padding: { left: HEADER_LEFT_BOX_PADDING_PX, right: HEADER_LEFT_BOX_PADDING_PX },
              borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
              borderColor: DEBUG_BORDER_WHITE
            }}
          >
            <UiEntity
              uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%' }}
              uiBackground={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: SCORE_BACKGROUND_UVS }}
            />
            {screen === 'board' ? (
              <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexGrow: 1, height: '100%' }}>
                <UiEntity uiTransform={{ width: STAT_ICON_SIZE_PX, height: STAT_ICON_SIZE_PX, flexShrink: 0 }} uiBackground={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: TIMER_ICON_UVS }} />
                <UiEntity uiTransform={{ flexGrow: 1, height: '100%', justifyContent: 'center', alignItems: 'center' }}>
                  <BitmapText text={`${Math.ceil(timeRemaining)}s`} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={STAT_FONT_SIZE_PX} color={getTimerColor()} />
                </UiEntity>
              </UiEntity>
            ) : (
              <BitmapText
                text="Paused"
                font={GERM_ONE_FONT}
                image={GERM_ONE_IMAGE}
                fontSize={STAT_FONT_SIZE_PX}
                color={getPausedBlinkColor()}
                uiTransform={{ width: '100%', flexGrow: 1, height: '100%', justifyContent: 'center' }}
                align="right"
              />
            )}
          </UiEntity>
        )}
      </UiEntity>

      <UiEntity
        uiTransform={{
          width: `${(1 - HEADER_LEFT_COLUMN_FRACTION) * 100}%`,
          height: 'auto',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-end',
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_WHITE
        }}
      >
        <UiEntity uiTransform={{ width: HEADER_RIGHT_ICON_SIZE_PX, height: HEADER_RIGHT_ICON_SIZE_PX, flexShrink: 0 }} onMouseDown={() => showLeaderboard()}>
          <UiEntity
            uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%' }}
            uiBackground={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: LEADERBOARD_BUTTON_UVS }}
          />
        </UiEntity>
        <UiEntity uiTransform={{ width: HEADER_RIGHT_ICON_SIZE_PX, height: HEADER_RIGHT_ICON_SIZE_PX, flexShrink: 0, margin: { left: 8 } }} onMouseDown={() => showInventory()}>
          <UiEntity
            uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%' }}
            uiBackground={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: CODEX_BUTTON_UVS }}
          />
        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}
