import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { FIGHT_HAND_CARD_GAP_PX, FIGHT_HAND_CARD_WIDTH_PX, MATCH_POPUP_BACKGROUND, MATCH_POPUP_RADIUS_PX, getPlayButtonBottomPercent } from '../layout'
import { currentFight, getHandCards, playCard, stepHandCard } from '../../game/battle'
import { renderMonsterCard } from '../MonsterCard'
import { renderCollectionArrow } from '../components'
import { GameText } from '../GameText'

const HAND_TITLE_FONT_SIZE_PX = 28

// A live fight's hand, where the Collect / FIGHT button goes: one card per type not played yet
// this fight. Tap a card to play it this round; the arrows under it switch to another caught
// monster of that type (strongest first).
export function FightHand() {
  const round = (currentFight?.matchUps.length ?? 0) + 1
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { bottom: getPlayButtonBottomPercent(), left: 0 },
        width: '100%',
        flexDirection: 'column',
        alignItems: 'center'
      }}
    >
      <UiEntity
        uiTransform={{ padding: { left: 24, right: 24, top: 4, bottom: 4 }, borderRadius: MATCH_POPUP_RADIUS_PX, margin: { bottom: 10 } }}
        uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
      >
        <GameText text={`Round ${round}: pick a card`} fontSize={HAND_TITLE_FONT_SIZE_PX} />
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' }}>
        {getHandCards().map((card, index) => (
          <UiEntity
            key={card.type}
            uiTransform={{ flexDirection: 'column', alignItems: 'center', flexShrink: 0, margin: { left: index === 0 ? 0 : FIGHT_HAND_CARD_GAP_PX } }}
          >
            {renderMonsterCard(card.slot, FIGHT_HAND_CARD_WIDTH_PX, () => playCard(card.slot), card.captures)}
            {card.choiceCount > 1 && (
              <UiEntity uiTransform={{ flexDirection: 'row', margin: { top: 6 } }}>
                {renderCollectionArrow(-1, card.choiceIndex, (delta) => stepHandCard(card.type, delta), card.choiceCount)}
                {renderCollectionArrow(1, card.choiceIndex, (delta) => stepHandCard(card.type, delta), card.choiceCount)}
              </UiEntity>
            )}
          </UiEntity>
        ))}
      </UiEntity>
    </UiEntity>
  )
}
