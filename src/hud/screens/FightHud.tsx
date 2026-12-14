import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { getPlayer } from '@dcl/sdk/players'
import {
  BATTLE_FLIP_DURATION,
  FIGHT_HUD_CARD_WIDTH_PX,
  FIGHT_HUD_FACE_SIZE_PX,
  FIGHT_HUD_PLAYER_WIDTH_PX,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_RADIUS_PX
} from '../layout'
import { FALLBACK_PROFILE_PIC_IMAGE } from '../atlas'
import { currentFight, getMatchUpAnticipation, getMatchUpRevealTime, isAwaitingFinalMatchUp } from '../../game/battle'
import type { FightMonster } from '../../shared/combat'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import { GameText, TEXT_IVORY, TEXT_RED } from '../GameText'
import { renderFightCard } from './BattleFight'

const NAME_FONT_SIZE_PX = 18
const LABEL_FONT_SIZE_PX = 16
const VS_FONT_SIZE_PX = 30
const NAME_MAX_CHARS = 10
const LABEL_HEIGHT_PX = 22
// Stands in for a round not played yet (drawn face down; its slot sets the card's size).
const UNPLAYED_CARD: FightMonster = { slot: 0, type: 'Strength', level: 0, captures: 0 }

// The top HUD during a fight, in place of the score / collection bar: the player on the left and
// the rival on the right, each with their face, name and three round cards. A round's cards turn
// over when it's played (the winner framed in gold, the loser shaded) and the player's side says
// WIN / LOSE / DRAW under it.
export function FightHud() {
  const fight = currentFight
  if (fight === null) return null
  const myAddress = getPlayer()?.userId ?? ''
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: 0, left: 0 },
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: { top: 6, bottom: 6, left: 10, right: 10 },
        borderRadius: MATCH_POPUP_RADIUS_PX,
        borderWidth: 2,
        borderColor: MATCH_POPUP_BORDER_COLOR
      }}
      uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
    >
      {renderPlayer(fight.playerAttacked ? myAddress : fight.rivalAddress, fight.attackerName)}
      {[0, 1, 2].map((index) => renderCardSlot('a', index, true))}
      <UiEntity uiTransform={{ width: 70, flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
        <GameText text="VS" fontSize={VS_FONT_SIZE_PX} />
        {isAwaitingFinalMatchUp() && <GameText text="Final!" color={TEXT_RED} fontSize={LABEL_FONT_SIZE_PX} />}
      </UiEntity>
      {[0, 1, 2].map((index) => renderCardSlot('d', index, false))}
      {renderPlayer(fight.playerAttacked ? fight.rivalAddress : myAddress, fight.defenderName)}
    </UiEntity>
  )
}

function renderPlayer(address: string, name: string) {
  const shown = name.length > NAME_MAX_CHARS ? `${name.slice(0, NAME_MAX_CHARS - 1)}.` : name
  return (
    <UiEntity uiTransform={{ width: FIGHT_HUD_PLAYER_WIDTH_PX, flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
      <UiEntity
        uiTransform={{ width: FIGHT_HUD_FACE_SIZE_PX, height: FIGHT_HUD_FACE_SIZE_PX, flexShrink: 0, borderRadius: 999 }}
        uiBackground={{
          textureMode: 'stretch',
          texture: { src: getLeaderboardFaceUrl(address) ?? FALLBACK_PROFILE_PIC_IMAGE },
          uvs: [0, 0, 0, 1, 1, 1, 1, 0],
          color: Color4.White()
        }}
      />
      <GameText text={shown} fontSize={NAME_FONT_SIZE_PX} uiTransform={{ margin: { top: 4 } }} />
    </UiEntity>
  )
}

// One round's card on one side ('a' = the player, 'd' = the rival). The player's side gets the
// round's result under it once the cards have turned over.
function renderCardSlot(side: 'a' | 'd', index: number, showLabel: boolean) {
  const fight = currentFight
  if (fight === null) return null
  const revealTime = getMatchUpRevealTime(index)
  const matchUp = fight.matchUps[index] ?? { winner: '', reason: '' }
  const mine = side === 'a'
  const monster = (mine ? fight.attackerTeam[index] : fight.defenderTeam[index]) ?? UNPLAYED_CARD
  const won = matchUp.winner === (mine ? 'attacker' : 'defender')
  const lost = matchUp.winner === (mine ? 'defender' : 'attacker')
  const revealed = revealTime >= BATTLE_FLIP_DURATION
  const label = matchUp.winner === 'draw' ? 'DRAW' : won ? 'WIN' : 'LOSE'
  return (
    <UiEntity key={`${side}${index}`} uiTransform={{ flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
      {renderFightCard(`hud-${side}${index}`, monster, revealTime, getMatchUpAnticipation(index), won, lost, FIGHT_HUD_CARD_WIDTH_PX)}
      <UiEntity uiTransform={{ height: LABEL_HEIGHT_PX, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
        {showLabel && revealed && <GameText text={label} color={label === 'LOSE' ? TEXT_RED : TEXT_IVORY} fontSize={LABEL_FONT_SIZE_PX} />}
      </UiEntity>
    </UiEntity>
  )
}
