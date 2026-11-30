import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { CLOSE_BUTTON_SIZE_PX, SCREEN_TITLE_FONT_SIZE_PX, getCodexIconSizePx, getFramePaddingPx } from '../layout'
import { DEBUG_BORDER_RED, DEBUG_BORDER_WHITE, DEBUG_LAYOUT_BORDERS } from '../../debugFlags'
import { ATLAS_02_IMAGE, BOARD_FRAME_IMAGE, CLOSE_BUTTON_UVS, FRAME_SLICE } from '../atlas'
import { closeInventory } from '../../game/gameFlow'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE_BROWN } from '../../bitmapFont'
import { CODEX_GROUPS, getGroupRowSize } from '../../game/collections'
import { renderRarityBlock } from '../components'

export function CodexScreen() {
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: 'auto',
        minHeight: '80%',
        maxHeight: '100%',
        flexDirection: 'column',
        alignItems: 'center',
        padding: getFramePaddingPx(),
        borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
        borderColor: DEBUG_BORDER_RED
      }}
      uiBackground={{
        textureMode: 'nine-slices',
        texture: { src: BOARD_FRAME_IMAGE },
        textureSlices: { top: FRAME_SLICE, bottom: FRAME_SLICE, left: FRAME_SLICE, right: FRAME_SLICE }
      }}
    >
      <UiEntity
        uiTransform={{
          width: CLOSE_BUTTON_SIZE_PX,
          height: CLOSE_BUTTON_SIZE_PX,
          positionType: 'absolute',
          position: { top: 8, right: 8 },
          alignItems: 'center',
          justifyContent: 'center'
        }}
        uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: CLOSE_BUTTON_UVS }}
        onMouseDown={() => closeInventory()}
      />
      <BitmapText
        text="Monster Codex"
        font={GERM_ONE_FONT}
        image={GERM_ONE_IMAGE_BROWN}
        fontSize={SCREEN_TITLE_FONT_SIZE_PX}
        uiTransform={{
          margin: { bottom: 12 },
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_WHITE
        }}
      />
      <UiEntity
        uiTransform={{
          width: '95%',
          flexDirection: 'column',
          alignItems: 'flex-start',
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_WHITE
        }}
      >
        {CODEX_GROUPS.map((group) => {
          const groupRowSize = getGroupRowSize(group)
          const iconSizePx = getCodexIconSizePx(groupRowSize)
          return (
            <UiEntity
              key={group.map((r) => r.label).join('+')}
              uiTransform={{
                width: '100%',
                flexDirection: 'row',
                justifyContent: group.length > 1 ? 'space-between' : 'flex-start',
                alignItems: 'flex-start',
                margin: { bottom: 34 }
              }}
            >
              {group.map((rarity, rarityIndex) =>
                renderRarityBlock(rarity, iconSizePx, group.length > 1 && rarityIndex === 0 ? 21.6 : 0)
              )}
            </UiEntity>
          )
        })}
      </UiEntity>
    </UiEntity>
  )
}
