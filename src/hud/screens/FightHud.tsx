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
  HUD_PANEL_BORDERS,
  HUD_PANEL_BORDER_COLOR,
  HUD_PANEL_CORNERS,
  MATCH_POPUP_BORDER_COLOR,
  getCanvasMainWidthPx
} from '../layout'
import { ATLAS_03_IMAGE, FALLBACK_PROFILE_PIC_IMAGE, SWORDS_ICON_UVS } from '../atlas'
import { canLeaveFight, currentFight, getMatchUpAnticipation, getMatchUpRevealTime, getRivalCard, getRivalCardTime, isAwaitingFinalMatchUp } from '../../game/battle'
import { elapsedTime } from '../../game/gameFlow'
import { getCollectionForSlot } from '../../game/collections'
import type { FightMonster } from '../../shared/combat'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import { renderCardBack, renderCardFront } from '../MonsterCard'
import { GameText } from '../GameText'
import { getFightCardMotion } from './BattleFight'
import { FightExitButton } from './FightExit'
import { TypeIcon } from '../codex/TypeIcon'
import { t, playerLabel } from '../../i18n'

const FULL_IMAGE_UVS = [0, 0, 0, 1, 1, 1, 1, 0]

// Across, from each end: the face (inset so the bar's round corner shows), the three cards, and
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
// Down: the name, then the cards, which hang out of the bar's bottom edge.
const NAME_FONT_SIZE_PX = 21
const NAME_HEIGHT_PX = 27
const NAME_MAX_CHARS = 18
const CARDS_TOP_PX = 38

// Under each card that's face up: its type and level.
const TAG_HEIGHT_PX = 22
const TAG_ICON_SIZE_PX = 18
const TAG_FONT_SIZE_PX = 17

const SCORE_FONT_SIZE_PX = 42
const SCORE_DIGIT_WIDTH_PX = 30
const SWORDS_SIZE_PX = 38
const FINAL_FONT_SIZE_PX = 18

const CARD_FILL = Color4.fromHexString('#3B2617')
const WAITING_FRAME = Color4.fromHexString('#8A6A35')
const WON_FRAME = Color4.fromHexString('#FFD04A')
const LOST_FRAME = Color4.fromHexString('#5A3A1E')
const WAITING_TINT = Color4.create(0.6, 0.6, 0.6, 1) // the backs of the rounds still to come
const LOSER_SHADE = Color4.create(0, 0, 0, 0.45)
// The round being played: its two cards' frames and a ring around them pulse.
const PULSE_PERIOD_S = 1.2
const RING_PX = 3
// Stands in for a round not played yet (drawn face down; its slot sets the card's size).
const UNPLAYED_CARD: FightMonster = { slot: 0, type: 'Strength', level: 0, captures: 0 }

// The top HUD during a fight, in place of the score / collection bar: a scoreboard hanging from the
// screen's top edge. The player on the left and the rival on the right, each with their face at the
// bar's end and their name over three round cards; the rounds each has won in the middle. A round's
// result shows when it's played: the winner's card gets a bright frame, the loser's goes
// dark; on a draw both stay plain. In a live fight the rival's card turns face up when its round
// comes, before the player picks, and the ones after it stay face down; the player's, and both sides' in a
// replay, turn over once the round is played. Under each one face up, its type and level. Its children are the HUD bar's buttons (Header.tsx).
export function FightHud(props: { children?: ReactEcs.JSX.ReactNode }) {
  const fight = currentFight
  if (fight === null) return null
  const myAddress = getPlayer()?.userId ?? ''
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        // Up over canvas_main's top padding, flush with the screen's edge (like the HUD bar).
        position: { top: -CANVAS_MAIN_PADDING_PX, left: (getCanvasMainWidthPx() - FIGHT_HUD_WIDTH_PX) / 2 },
        width: FIGHT_HUD_WIDTH_PX,
        height: FIGHT_HUD_BAR_HEIGHT_PX
      }}
    >
      {/* The bar, in the HUD bar's look. Its own entity, first, so its border doesn't push what's placed over it. */}
      <UiEntity
        key="bar"
        uiTransform={{
          positionType: 'absolute',
          position: { top: 0, left: 0 },
          width: '100%',
          height: '100%',
          borderWidth: HUD_PANEL_BORDERS,
          borderColor: HUD_PANEL_BORDER_COLOR,
          borderRadius: HUD_PANEL_CORNERS
        }}
        uiBackground={{ color: HUD_PANEL_BACKGROUND }}
      />
      {renderScore()}
      {/* ShownFight always has the local player as the attacker, even when they were attacked. */}
      {renderPlayer('attacker', myAddress, fight.attackerName)}
      {renderPlayer('defender', fight.rivalAddress, playerLabel(fight.defenderName))}
      {canLeaveFight() && <FightExitButton />}
      {props.children}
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
        uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_03_IMAGE }, uvs: SWORDS_ICON_UVS }}
      />
      {digit('defender')}
      {isAwaitingFinalMatchUp() && (
        <UiEntity
          key="final"
          uiTransform={{ positionType: 'absolute', position: { top: FIGHT_HUD_BAR_HEIGHT_PX + 6, left: 0 }, width: '100%', justifyContent: 'center' }}
        >
          <UiEntity uiTransform={{ flexShrink: 0, padding: { left: 10, right: 10, top: 2, bottom: 2 }, borderRadius: 8 }} uiBackground={{ color: HUD_PANEL_BACKGROUND }}>
            <GameText text={t('fight.final')} color={ACCENT_COLOR} fontSize={FINAL_FONT_SIZE_PX} />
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
  const known = side === 'defender' ? getRivalCard(index) : null
  const monster = known ?? (side === 'attacker' ? fight.attackerTeam[index] : fight.defenderTeam[index]) ?? UNPLAYED_CARD
  const winner = fight.matchUps[index]?.winner ?? ''
  const won = winner === side
  const lost = winner !== '' && winner !== 'draw' && !won
  const turning = getFightCardMotion(getMatchUpRevealTime(index), getMatchUpAnticipation(index), won, lost)
  const opening = getFightCardMotion(getRivalCardTime(index), 0, false, false)
  const motion = known !== null ? { ...turning, faceUp: opening.faceUp, squash: opening.squash } : turning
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
          renderCardFront(monster.slot, FIGHT_HUD_CARD_WIDTH_PX * motion.scale, monster.captures, motion.squash)
        ) : (
          renderCardBack('back', FIGHT_HUD_CARD_WIDTH_PX, motion.squash, active ? undefined : WAITING_TINT)
        )}
        {settled && lost && (
          <UiEntity key="shade" uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%' }} uiBackground={{ color: LOSER_SHADE }} />
        )}
      </UiEntity>
      {motion.faceUp && (
        <UiEntity
          key="tag"
          uiTransform={{
            positionType: 'absolute',
            position: { top: boxHeightPx + RING_PX, left: 0 },
            width: CARD_BOX_WIDTH_PX,
            height: TAG_HEIGHT_PX,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 6
          }}
          uiBackground={{ color: HUD_PANEL_BACKGROUND }}
        >
          <TypeIcon type={monster.type} sizePx={TAG_ICON_SIZE_PX} />
          <GameText text={t('level.tight', { level: monster.level })} fontSize={TAG_FONT_SIZE_PX} uiTransform={{ margin: { left: 3 } }} />
        </UiEntity>
      )}
    </UiEntity>
  )
}
