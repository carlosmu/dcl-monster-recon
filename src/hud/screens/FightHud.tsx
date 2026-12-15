import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { getPlayer } from '@dcl/sdk/players'
import {
  ACCENT_COLOR,
  BATTLE_FLIP_DURATION,
  CANVAS_MAIN_PADDING_PX,
  FIGHT_HUD_BAR_HEIGHT_PX,
  FIGHT_HUD_CARD_WIDTH_PX,
  FIGHT_HUD_FACE_SIZE_PX,
  FIGHT_HUD_WIDTH_PX,
  HUD_PANEL_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  getCanvasMainWidthPx
} from '../layout'
import { ATLAS_02_IMAGE, FALLBACK_PROFILE_PIC_IMAGE, FIGHT_HUD_BAR_IMAGE, FIGHT_HUD_SWORDS_IMAGE, WEEKLY_REWARDS_CHAMPION_ICON_UVS } from '../atlas'
import { currentFight, getMatchUpAnticipation, getMatchUpRevealTime, getPickSecondsLeft, isAwaitingFinalMatchUp } from '../../game/battle'
import { elapsedTime } from '../../game/gameFlow'
import { getCollectionForSlot } from '../../game/collections'
import type { FightMonster } from '../../shared/combat'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import { renderMonsterCard } from '../MonsterCard'
import { GameText, ShadowText, TEXT_IVORY, textIvory } from '../GameText'
import { getFightCardMotion } from './BattleFight'

const FULL_IMAGE_UVS = [0, 0, 0, 1, 1, 1, 1, 0]

// Across, from each end: the face (inset so the bar's bevelled corner shows), the three cards, and
// the score in what's left in the middle (100px).
const FACE_INSET_PX = 12
const FACE_TOP_PX = 2
const FACE_BORDER_PX = 3
const CARD_FRAME_PX = 3
const CARD_GAP_PX = 2
const CARD_BOX_WIDTH_PX = FIGHT_HUD_CARD_WIDTH_PX + 2 * CARD_FRAME_PX
const CARDS_WIDTH_PX = 3 * CARD_BOX_WIDTH_PX + 2 * CARD_GAP_PX
const CARDS_INSET_PX = FACE_INSET_PX + FIGHT_HUD_FACE_SIZE_PX + 4
const SCORE_WIDTH_PX = FIGHT_HUD_WIDTH_PX - 2 * (CARDS_INSET_PX + CARDS_WIDTH_PX)
// Down: the name, then the cards, which hang out of the bar's bottom edge. The gap between the two
// is the half of a winner's crown that sticks out of its card.
const NAME_FONT_SIZE_PX = 21
const NAME_HEIGHT_PX = 27
const NAME_MAX_CHARS = 18
const CARDS_TOP_PX = 38
const CROWN_SIZE_PX = 28

const SCORE_FONT_SIZE_PX = 42
const SCORE_DIGIT_WIDTH_PX = 30
const SWORDS_SIZE_PX = 38
const FINAL_FONT_SIZE_PX = 18
// The pick's clock, under the cards.
const TIMER_TOP_PX = 128
const TIMER_FONT_SIZE_PX = 26

const CARD_FILL = Color4.fromHexString('#3B2617')
const WAITING_FRAME = Color4.fromHexString('#8A6A35')
const WON_FRAME = Color4.fromHexString('#FFD04A')
const LOST_FRAME = Color4.fromHexString('#5A3A1E')
const LOSER_SHADE = Color4.create(0, 0, 0, 0.45)
// The round being played: its two cards' frames and a ring around them pulse.
const PULSE_PERIOD_S = 1.2
const RING_PX = 3
// Stands in for a round not played yet (drawn face down; its slot sets the card's size).
const UNPLAYED_CARD: FightMonster = { slot: 0, type: 'Strength', level: 0, captures: 0 }

// The top HUD during a fight, in place of the score / collection bar: a scoreboard hanging from the
// screen's top edge. The player on the left and the rival on the right, each with their face at the
// bar's end and their name over three round cards; the rounds each has won in the middle. A round's
// cards turn over when it's played: the winner's gets a bright frame and a crown, the loser's goes
// dark; on a draw both stay plain. The cards carry no type, level or captures: just the monster.
// Under it all, the clock counting down the player's pick; at 0 the hand's card is played (battle.ts
// updatePickTimer).
export function FightHud() {
  const fight = currentFight
  if (fight === null) return null
  const myAddress = getPlayer()?.userId ?? ''
  const secondsLeft = getPickSecondsLeft()
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        // Up over canvas_main's top padding, flush with the screen's edge (like the HUD bar).
        position: { top: -CANVAS_MAIN_PADDING_PX, left: (getCanvasMainWidthPx() - FIGHT_HUD_WIDTH_PX) / 2 },
        width: FIGHT_HUD_WIDTH_PX,
        height: FIGHT_HUD_BAR_HEIGHT_PX
      }}
      uiBackground={{ textureMode: 'stretch', texture: { src: FIGHT_HUD_BAR_IMAGE }, uvs: FULL_IMAGE_UVS }}
    >
      {renderScore()}
      {/* ShownFight always has the local player as the attacker, even when they were attacked. */}
      {renderPlayer('attacker', myAddress, fight.attackerName)}
      {renderPlayer('defender', fight.rivalAddress, fight.defenderName)}
      {secondsLeft !== null && (
        <UiEntity key="timer" uiTransform={{ positionType: 'absolute', position: { top: TIMER_TOP_PX, left: 0 }, width: '100%', justifyContent: 'center' }}>
          <ShadowText text={`Pick a card: ${secondsLeft}s`} fontSize={TIMER_FONT_SIZE_PX} />
        </UiEntity>
      )}
    </UiEntity>
  )
}

// A round counts (score, frames) once its cards have turned over.
function isRoundShown(index: number): boolean {
  return getMatchUpRevealTime(index) >= BATTLE_FLIP_DURATION
}

// The round being played: the first one whose cards haven't turned over (3 = none left).
function getActiveRound(): number {
  return [0, 1, 2].filter(isRoundShown).length
}

// Rounds won, crossed swords between them; "Final!" hangs under the bar while the last one decides.
function renderScore() {
  const matchUps = currentFight?.matchUps ?? []
  const digit = (side: string) => (
    <UiEntity key={side} uiTransform={{ width: SCORE_DIGIT_WIDTH_PX, flexShrink: 0, justifyContent: 'center' }}>
      <GameText text={`${matchUps.filter((m, index) => m.winner === side && isRoundShown(index)).length}`} fontSize={SCORE_FONT_SIZE_PX} />
    </UiEntity>
  )
  return (
    <UiEntity
      key="score"
      uiTransform={{
        positionType: 'absolute',
        position: { top: 0, left: (FIGHT_HUD_WIDTH_PX - SCORE_WIDTH_PX) / 2 },
        width: SCORE_WIDTH_PX,
        height: FIGHT_HUD_BAR_HEIGHT_PX,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      {digit('attacker')}
      <UiEntity
        key="swords"
        uiTransform={{ width: SWORDS_SIZE_PX, height: SWORDS_SIZE_PX, flexShrink: 0 }}
        uiBackground={{ textureMode: 'stretch', texture: { src: FIGHT_HUD_SWORDS_IMAGE }, uvs: FULL_IMAGE_UVS }}
      />
      {digit('defender')}
      {isAwaitingFinalMatchUp() && (
        <UiEntity
          key="final"
          uiTransform={{ positionType: 'absolute', position: { top: FIGHT_HUD_BAR_HEIGHT_PX + 6, left: 0 }, width: '100%', justifyContent: 'center' }}
        >
          <UiEntity uiTransform={{ flexShrink: 0, padding: { left: 10, right: 10, top: 2, bottom: 2 }, borderRadius: 8 }} uiBackground={{ color: HUD_PANEL_BACKGROUND }}>
            <GameText text="Final!" color={ACCENT_COLOR} fontSize={FINAL_FONT_SIZE_PX} />
          </UiEntity>
        </UiEntity>
      )}
    </UiEntity>
  )
}

// One player's half: the name over their cards, and their face at the bar's end. The defender's is
// the attacker's mirrored, except for the cards, which go round 1 to 3 from the left on both.
function renderPlayer(side: 'attacker' | 'defender', address: string, name: string) {
  const mine = side === 'attacker'
  const cardsLeftPx = mine ? CARDS_INSET_PX : FIGHT_HUD_WIDTH_PX - CARDS_INSET_PX - CARDS_WIDTH_PX
  const shown = name.length > NAME_MAX_CHARS ? `${name.slice(0, NAME_MAX_CHARS - 1)}.` : name
  return [
    <UiEntity
      key={`${side}-name`}
      uiTransform={{ positionType: 'absolute', position: { top: 0, left: cardsLeftPx }, width: CARDS_WIDTH_PX, height: NAME_HEIGHT_PX, alignItems: 'center', justifyContent: 'center' }}
    >
      <GameText text={shown} fontSize={NAME_FONT_SIZE_PX} />
    </UiEntity>,
    ...[0, 1, 2].map((index) => renderCard(side, index, cardsLeftPx + index * (CARD_BOX_WIDTH_PX + CARD_GAP_PX))),
    <UiEntity
      key={`${side}-face`}
      uiTransform={{
        positionType: 'absolute',
        position: { top: FACE_TOP_PX, left: mine ? FACE_INSET_PX : FIGHT_HUD_WIDTH_PX - FACE_INSET_PX - FIGHT_HUD_FACE_SIZE_PX },
        width: FIGHT_HUD_FACE_SIZE_PX,
        height: FIGHT_HUD_FACE_SIZE_PX,
        borderRadius: FIGHT_HUD_FACE_SIZE_PX / 2,
        borderWidth: FACE_BORDER_PX,
        borderColor: MATCH_POPUP_BORDER_COLOR
      }}
      uiBackground={{ color: CARD_FILL }}
    >
      {/* Its own entity over the fill: a face's background is see-through, and it hangs out of the bar. */}
      <UiEntity
        uiTransform={{ width: '100%', height: '100%', borderRadius: FIGHT_HUD_FACE_SIZE_PX / 2 }}
        uiBackground={{
          textureMode: 'stretch',
          texture: { src: getLeaderboardFaceUrl(address) ?? FALLBACK_PROFILE_PIC_IMAGE },
          uvs: FULL_IMAGE_UVS,
          color: Color4.White()
        }}
      />
    </UiEntity>
  ]
}

// One round's card on one side, in a box of fixed size so its animation (getFightCardMotion: the
// flip, the winner's pop, the loser's shake) never moves the others.
function renderCard(side: 'attacker' | 'defender', index: number, leftPx: number) {
  const fight = currentFight
  if (fight === null) return null
  const monster = (side === 'attacker' ? fight.attackerTeam[index] : fight.defenderTeam[index]) ?? UNPLAYED_CARD
  const winner = fight.matchUps[index]?.winner ?? ''
  const won = winner === side
  const lost = winner !== '' && winner !== 'draw' && !won
  const motion = getFightCardMotion(getMatchUpRevealTime(index), getMatchUpAnticipation(index), won, lost)
  const settled = motion.settled >= 0
  const active = index === getActiveRound()
  const pulse = 0.5 + 0.5 * Math.sin((elapsedTime / PULSE_PERIOD_S) * 2 * Math.PI)
  const frameColor = active ? Color4.lerp(MATCH_POPUP_BORDER_COLOR, WON_FRAME, pulse) : settled && won ? WON_FRAME : settled && lost ? LOST_FRAME : WAITING_FRAME
  const collection = getCollectionForSlot(monster.slot)
  const heightPx = FIGHT_HUD_CARD_WIDTH_PX * (collection.prizeGridCols / collection.prizeGridRows)
  const boxHeightPx = heightPx + 2 * CARD_FRAME_PX
  return (
    <UiEntity
      key={`${side}-card-${index}`}
      uiTransform={{ positionType: 'absolute', position: { top: CARDS_TOP_PX, left: leftPx }, width: CARD_BOX_WIDTH_PX, height: boxHeightPx, alignItems: 'center', justifyContent: 'center' }}
    >
      {active && (
        <UiEntity
          key="ring"
          uiTransform={{
            positionType: 'absolute',
            position: { top: -RING_PX, left: -RING_PX },
            width: CARD_BOX_WIDTH_PX + 2 * RING_PX,
            height: boxHeightPx + 2 * RING_PX,
            borderRadius: 8 + RING_PX,
            borderWidth: RING_PX,
            borderColor: Color4.create(WON_FRAME.r, WON_FRAME.g, WON_FRAME.b, 0.15 + 0.5 * pulse)
          }}
        />
      )}
      <UiEntity
        key="card"
        uiTransform={{ flexShrink: 0, position: { left: motion.offsetPx }, borderWidth: CARD_FRAME_PX, borderColor: frameColor, borderRadius: 8 }}
        uiBackground={{ color: CARD_FILL }}
      >
        {motion.faceUp ? (
          renderMonsterCard(monster.slot, FIGHT_HUD_CARD_WIDTH_PX * motion.scale, undefined, monster.captures, motion.squash, true, false)
        ) : (
          <UiEntity key="back" uiTransform={{ width: FIGHT_HUD_CARD_WIDTH_PX * motion.squash, height: heightPx, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
            <GameText text="?" color={active ? TEXT_IVORY : textIvory(0.5)} fontSize={30} />
          </UiEntity>
        )}
        {settled && lost && (
          <UiEntity key="shade" uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%' }} uiBackground={{ color: LOSER_SHADE }} />
        )}
      </UiEntity>
      {settled && won && (
        <UiEntity
          key="crown"
          uiTransform={{ positionType: 'absolute', position: { top: -CROWN_SIZE_PX / 2, left: (CARD_BOX_WIDTH_PX - CROWN_SIZE_PX) / 2 }, width: CROWN_SIZE_PX, height: CROWN_SIZE_PX }}
          uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_CHAMPION_ICON_UVS }}
        />
      )}
    </UiEntity>
  )
}
