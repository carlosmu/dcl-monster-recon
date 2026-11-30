import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { getToastBottomPercent, getToastShakeOffsetPx } from '../anim'
import { TOAST_LIFT_PX } from '../layout'
import { currentCheckpoint, isNewBestTime, lastBoardTime, score, toastPhase, wonMonsterQuadrant } from '../../game/gameFlow'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE } from '../../bitmapFont'
import { renderMonsterIcon } from '../components'
import { PRIZE_CHASE_MAX_ATTEMPTS, getPrizeChaseChancesRemaining } from '../../prizeChase'
import { MONSTER_NAMES } from '../../game/collections'

export function WinToast() {
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        positionType: 'absolute',
        position: { bottom: `${getToastBottomPercent()}%`, left: 0 },
        // Extra lift above the animated bottom%: margin is raw px (1920x1080 virtual reference,
        // scaled by virtualWidth/virtualHeight), so it composes with the '%' position above
        // without mixing units on the same value - '%' drives the slide, this is a fixed offset
        // on top of wherever that lands.
        margin: { bottom: TOAST_LIFT_PX },
        // uiTransform defaults to flexDirection: 'row', where alignItems only centers the
        // cross axis (vertical) - justifyContent is what centers along a row's main axis.
        justifyContent: 'center'
      }}
    >
      <UiEntity
        uiTransform={{
          flexDirection: toastPhase === 'boardComplete' ? 'column' : 'row',
          alignItems: 'center',
          padding: { top: 16, bottom: 16, left: 20, right: 20 },
          borderRadius: 15,
          // Missed-hop shake (see triggerToastShake()) - a decaying left/right wobble independent
          // of the enter/exit slide on the wrapper above.
          margin: { left: getToastShakeOffsetPx() }
        }}
        // Placeholder background until the toast gets its own frame art - solid black at 85% opacity.
        uiBackground={{ color: Color4.create(0, 0, 0, 0.85) }}
      >
        {toastPhase === 'boardComplete' && (
          <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center' }}>
            <BitmapText text="Board complete!" font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={36} />
            <BitmapText text={`+${score} pts`} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={24} uiTransform={{ margin: { top: 8 } }} />
            {isNewBestTime && (
              <BitmapText
                text={`New Best Time! ${lastBoardTime.toFixed(1)}s`}
                font={GERM_ONE_FONT}
                image={GERM_ONE_IMAGE}
                fontSize={20}
                uiTransform={{ margin: { top: 8 } }}
              />
            )}
          </UiEntity>
        )}
        {toastPhase === 'findMonster' && renderMonsterIcon(wonMonsterQuadrant, 64)}
        {toastPhase === 'findMonster' && (
          <UiEntity uiTransform={{ flexDirection: 'column', margin: { left: 16 } }}>
            <BitmapText text="Mission:" font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={28} />
            <BitmapText
              text={`Collect the monster.\nChances: ${getPrizeChaseChancesRemaining()}/${PRIZE_CHASE_MAX_ATTEMPTS}`}
              font={GERM_ONE_FONT}
              image={GERM_ONE_IMAGE}
              fontSize={20}
            />
          </UiEntity>
        )}
        {toastPhase === 'monsterCollected' && (
          <BitmapText
            text={`${MONSTER_NAMES[currentCheckpoint - 1] ?? 'Monster'} Collected!`}
            font={GERM_ONE_FONT}
            image={GERM_ONE_IMAGE}
            fontSize={28}
          />
        )}
        {toastPhase === 'monsterNotCollected' && (
          <BitmapText text="Monster Not Collected" font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={28} />
        )}
        {toastPhase === 'rewardClaimed' && (
          <BitmapText text="Reward Claimed" font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={28} />
        )}
      </UiEntity>
    </UiEntity>
  )
}
