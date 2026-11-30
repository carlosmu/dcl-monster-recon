import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { toastPhase, wonMonsterQuadrant } from '../../game/gameFlow'
import { SPINNER_SIZE_PX } from '../layout'
import { renderMonsterIcon, renderSpinner } from '../components'
import { getMonsterPulseScale } from '../anim'
import { ATLAS_02_IMAGE, WEEKLY_REWARDS_ICON_UVS } from '../atlas'

export function RewardSpotlight() {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        // The reward version sits 15vh lower than the monster one.
        position: { top: toastPhase === 'rewardClaimed' ? '65%' : '50%', left: '50%' },
        margin: { top: -(SPINNER_SIZE_PX * 3) / 2, left: -(SPINNER_SIZE_PX * 3) / 2 },
        width: SPINNER_SIZE_PX * 3,
        height: SPINNER_SIZE_PX * 3,
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      {/* Spinner (4.5x) is bigger than its box (3x) - overflows symmetrically behind the icon
      since the box centers it via flex, no clipping set. */}
      {renderSpinner(SPINNER_SIZE_PX * 4.5)}
      <UiEntity
        uiTransform={{
          positionType: 'absolute',
          position: { top: 0, left: 0 },
          width: '100%',
          height: '100%',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        {toastPhase === 'rewardClaimed' ? (
          <UiEntity
            uiTransform={{ width: 192 * getMonsterPulseScale(), height: 192 * getMonsterPulseScale(), flexShrink: 0 }}
            uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_ICON_UVS }}
          />
        ) : (
          renderMonsterIcon(wonMonsterQuadrant, 192 * getMonsterPulseScale())
        )}
      </UiEntity>
    </UiEntity>
  )
}
