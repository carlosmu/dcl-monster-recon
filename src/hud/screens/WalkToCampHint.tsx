import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import {
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_BORDER_PX,
  MATCH_POPUP_RADIUS_PX,
  getPlayButtonBottomPercent
} from '../layout'
import { GameText } from '../GameText'
import { t } from '../../i18n'

const HINT_FONT_SIZE_PX = 32
const HINT_HEIGHT_PX = 64

// Where the Collect button goes, while the player is outside the play area (they spawn just outside
// it): says where to go, so a new player who skipped the welcome isn't left with nothing to do.
export function WalkToCampHint() {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { bottom: getPlayButtonBottomPercent(), left: 0 },
        width: '100%',
        height: HINT_HEIGHT_PX,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <UiEntity
        uiTransform={{
          flexShrink: 0,
          height: HINT_HEIGHT_PX,
          alignItems: 'center',
          justifyContent: 'center',
          padding: { left: 24, right: 24 },
          borderRadius: MATCH_POPUP_RADIUS_PX,
          borderWidth: MATCH_POPUP_BORDER_PX,
          borderColor: MATCH_POPUP_BORDER_COLOR
        }}
        uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
      >
        <GameText text={t('main.walkToCamp')} fontSize={HINT_FONT_SIZE_PX} />
      </UiEntity>
    </UiEntity>
  )
}
