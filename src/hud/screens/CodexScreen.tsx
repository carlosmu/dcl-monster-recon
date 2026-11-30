import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { getCodexIconSizePx } from '../layout'
import { DEBUG_BORDER_WHITE, DEBUG_LAYOUT_BORDERS } from '../../debugFlags'
import { closeInventory } from '../../game/gameFlow'
import { CODEX_GROUPS, getGroupRowSize } from '../../game/collections'
import { renderRarityBlock } from '../components'
import { Window } from '../Window'

export function CodexScreen() {
  return (
    <Window title="Monster Codex" onClose={closeInventory} minHeight="80%">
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
    </Window>
  )
}
