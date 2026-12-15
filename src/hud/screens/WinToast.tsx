import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { getToastBottomPercent, getToastShakeOffsetPx } from '../anim'
import {
  CHASE_HOP_BAR_HEIGHT_PX,
  CHASE_HOP_BAR_WIDTH_PX,
  CHASE_PIP_GAP_PX,
  CHASE_PIP_SIZE_PX,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_BORDER_PX,
  MATCH_POPUP_RADIUS_PX,
  TIMER_BAR_FILL_COLOR,
  TIMER_BAR_LOW_COLOR,
  TIMER_BAR_TRACK_COLOR,
  TOAST_LIFT_PX,
  ACCENT_COLOR
} from '../layout'
import { MAX_POWER, monsterPower } from '../../shared/combat'
import { collectionCounts, currentCheckpoint, toastPhase, wonMonsterQuadrant } from '../../game/gameFlow'
import { GameText } from '../GameText'
import { renderMonsterIcon } from '../components'
import { PRIZE_CHASE_MAX_ATTEMPTS, getPrizeChaseChancesRemaining, getPrizeChaseDistance, getPrizeChaseHopFraction } from '../../prizeChase'
import { levelInCollection } from '../../game/collections'
import { t, monsterName } from '../../i18n'

// The hop bar turns red in its last quarter.
const HOP_BAR_LOW_FRACTION = 0.25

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
          flexDirection: 'row',
          alignItems: 'center',
          padding: { top: 16, bottom: 16, left: 20, right: 20 },
          borderRadius: MATCH_POPUP_RADIUS_PX,
          borderWidth: MATCH_POPUP_BORDER_PX,
          borderColor: MATCH_POPUP_BORDER_COLOR,
          // Missed-hop shake (see triggerToastShake()) - a decaying left/right wobble independent
          // of the enter/exit slide on the wrapper above.
          margin: { left: getToastShakeOffsetPx() }
        }}
        // Same claim-bite look as the match popup and the level complete panel.
        uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
      >
        {toastPhase === 'findMonster' && renderMonsterIcon(wonMonsterQuadrant, 64)}
        {toastPhase === 'findMonster' && (
          <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'flex-start', margin: { left: 16 } }}>
            <GameText text={t('chase.collect')} fontSize={28} align="left" />
            <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0, margin: { top: 8 } }}>
              {renderChancePips()}
              {renderDistance()}
            </UiEntity>
            {renderHopBar()}
          </UiEntity>
        )}
        {toastPhase === 'monsterCollected' && (
          <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center' }}>
            <GameText text={t('chase.collected', { monster: monsterName(currentCheckpoint - 1) })} fontSize={28} />
            {renderPowerGain()}
          </UiEntity>
        )}
        {toastPhase === 'monsterNotCollected' && (
          <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center' }}>
            <GameText text={t('chase.notCollected')} fontSize={28} />
            <GameText text={t('chase.replay', { level: levelInCollection(currentCheckpoint - 1) })} fontSize={20} uiTransform={{ margin: { top: 6 } }} />
          </UiEntity>
        )}
        {toastPhase === 'rewardClaimed' && (
          <GameText text={t('chase.rewardClaimed')} fontSize={28} />
        )}
      </UiEntity>
    </UiEntity>
  )
}

// Under "Collected!": the monster's power with this catch counted (collectionCounts is already up
// by one), as a line and a bar of MAX_POWER segments - "Power up!" when it grew, "Max power" once
// it's full, plain "Power" on the first catch.
const POWER_BAR_WIDTH_PX = 240
const POWER_BAR_HEIGHT_PX = 14
function renderPowerGain() {
  const captures = collectionCounts[currentCheckpoint - 1] ?? 0
  const power = monsterPower(captures)
  const grew = captures > 1 && power > monsterPower(captures - 1)
  const title = t(captures <= 1 ? 'common.power' : grew ? 'chase.powerUp' : 'chase.maxPower')
  return (
    <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', margin: { top: 6 } }}>
      <GameText text={`${title}  ${power}/${MAX_POWER}`} fontSize={20} color={ACCENT_COLOR} />
      <UiEntity uiTransform={{ width: POWER_BAR_WIDTH_PX, height: POWER_BAR_HEIGHT_PX, flexDirection: 'row', margin: { top: 4 } }}>
        {Array.from({ length: MAX_POWER }, (_, i) => (
          <UiEntity
            key={`power-${i}`}
            uiTransform={{ flexGrow: 1, height: '100%', margin: { left: i === 0 ? 0 : 3 }, borderRadius: 3 }}
            uiBackground={{ color: i < power ? ACCENT_COLOR : TIMER_BAR_TRACK_COLOR }}
          />
        ))}
      </UiEntity>
    </UiEntity>
  )
}

// One pip per chance: gold while it's still left, dark once spent (the current hop counts as left).
function renderChancePips() {
  const left = getPrizeChaseChancesRemaining()
  return (
    <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0 }}>
      {Array.from({ length: PRIZE_CHASE_MAX_ATTEMPTS }, (_, index) => (
        <UiEntity
          key={index}
          uiTransform={{
            width: CHASE_PIP_SIZE_PX,
            height: CHASE_PIP_SIZE_PX,
            flexShrink: 0,
            margin: { right: CHASE_PIP_GAP_PX },
            borderRadius: CHASE_PIP_SIZE_PX / 2,
            borderWidth: MATCH_POPUP_BORDER_PX,
            borderColor: MATCH_POPUP_BORDER_COLOR
          }}
          uiBackground={{ color: index < left ? MATCH_POPUP_BORDER_COLOR : TIMER_BAR_TRACK_COLOR }}
        />
      ))}
    </UiEntity>
  )
}

// How far the monster is, live: "12 m". Nothing while it's between hops.
function renderDistance() {
  const distance = getPrizeChaseDistance()
  if (distance === null) return null
  return <GameText text={`${Math.round(distance)} m`} fontSize={24} uiTransform={{ margin: { left: 8 } }} />
}

// Time left before the monster hops to another spot.
function renderHopBar() {
  const fraction = getPrizeChaseHopFraction()
  return (
    <UiEntity
      uiTransform={{
        width: CHASE_HOP_BAR_WIDTH_PX,
        height: CHASE_HOP_BAR_HEIGHT_PX,
        flexShrink: 0,
        margin: { top: 10 },
        borderRadius: CHASE_HOP_BAR_HEIGHT_PX / 2
      }}
      uiBackground={{ color: TIMER_BAR_TRACK_COLOR }}
    >
      <UiEntity
        uiTransform={{ width: CHASE_HOP_BAR_WIDTH_PX * fraction, height: '100%', borderRadius: CHASE_HOP_BAR_HEIGHT_PX / 2 }}
        uiBackground={{ color: fraction > HOP_BAR_LOW_FRACTION ? TIMER_BAR_FILL_COLOR : TIMER_BAR_LOW_COLOR }}
      />
    </UiEntity>
  )
}
