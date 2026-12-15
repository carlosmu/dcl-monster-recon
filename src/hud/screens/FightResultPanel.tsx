import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import { getPlayer } from '@dcl/sdk/players'
import {
  ACCENT_COLOR,
  BATTLE_RESULT_POP_DURATION,
  BATTLE_RESULT_POP_SCALE,
  CLOSE_BUTTON_SIZE_PX,
  GAME_TEXT_LINE_HEIGHT_EM,
  HUD_PANEL_RADIUS_PX,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_RADIUS_PX,
  WINDOW_CLOSE_INSET_PX,
  getPlayerClearancePx
} from '../layout'
import {
  ATLAS_02_IMAGE,
  ATLAS_03_IMAGE,
  BACK_IMAGE,
  CLOSE_BUTTON_UVS,
  FALLBACK_PROFILE_PIC_IMAGE,
  LAUREL_LEFT_UVS,
  LAUREL_RIGHT_UVS,
  SCORE_ICON_UVS,
  WEEKLY_REWARDS_CHAMPION_ICON_UVS
} from '../atlas'
import { type ShownFight, currentFight, getFightResultTime, isUpsetWin, leaveFight } from '../../game/battle'
import { closeFightToRanking } from '../../game/gameFlow'
import { type FightMonster, TRAINING_RIVAL } from '../../shared/combat'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import { GameText, TEXT_BROWN, TEXT_IVORY, textIvory } from '../GameText'
import { renderMonsterCard } from '../MonsterCard'
import { explainMatchUp } from './FightClash'
import { summarizeRound } from '../../game/explainRound'
import { t, playerLabel, starsText } from '../../i18n'

// After the title pops in with the score: the stars, then the rounds, then Continue and the X.
const STARS_DELAY_S = 0.4
const ROUNDS_DELAY_S = 0.7
const CONTINUE_DELAY_S = 1

export const PANEL_SIDE_PADDING_PX = 28
export const PANEL_BORDER_PX = 3
const TITLE_WIDTH_PX = 260
export const LAUREL_SIZE_PX = 76
const SCORE_WIDTH_PX = 220
const PLAYER_NAME_FONT_SIZE_PX = 24
const PLAYER_NAME_MAX_CHARS = 18
const FACE_BORDER_PX = 3
const STARS_FONT_SIZE_PX = 34
const STAR_ICON_SIZE_PX = 40
export const ROUND_GAP_PX = 12
const ROUND_PADDING_PX = 8
export const ROUND_BORDER_PX = 2
const PORTRAIT_GAP_PX = 10
const LEVEL_FONT_SIZE_PX = 20
const WHY_FONT_SIZE_PX = 16
const CROWN_SIZE_PX = 32
const POWER_LOST_FONT_SIZE_PX = 18
const DETAIL_FONT_SIZE_PX = 22
const BUTTON_WIDTH_PX = 240
const BUTTON_HEIGHT_PX = 52
const BUTTON_FONT_SIZE_PX = 28

const GOLD = ACCENT_COLOR
export const LIGHT_RED = Color4.create(1, 0.45, 0.4, 1)
export const LIGHT_GREEN = Color4.fromHexString('#8FDB6B')
export const PANEL_FILL = Color4.fromHexString('#2A1A0FF2')
export const ROUND_FILL = Color4.fromHexString('#3B2617')
export const ROUND_BORDER = Color4.create(MATCH_POPUP_BORDER_COLOR.r, MATCH_POPUP_BORDER_COLOR.g, MATCH_POPUP_BORDER_COLOR.b, 0.35)
// Greys out the monster that lost (the UI can't desaturate a texture).
const LOSER_SHADE = Color4.create(0.2, 0.19, 0.18, 0.65)
const FULL_IMAGE_UVS = [0, 0, 0, 1, 1, 1, 1, 0]

// The round tapped to see why it went that way; the fight it belongs to, so the next one starts closed.
let openRound: { fight: ShownFight; index: number } | null = null

// The sizes that follow the screen's height: on mobile (720 virtual px tall) the whole panel has to
// fit between the fight HUD and the bottom edge, about 540px. width: the three rounds and the side
// padding, narrow enough to fit between the player and the screen's right edge.
function getSizes() {
  return isMobile()
    ? { widthPx: 640, paddingPx: 18, titleFontPx: 54, scoreFontPx: 80, facePx: 78, portraitWidthPx: 76 }
    : { widthPx: 740, paddingPx: 26, titleFontPx: 64, scoreFontPx: 104, facePx: 104, portraitWidthPx: 92 }
}

// The fight's result, right of the player like the rounds (FightClash), so the celebration shot
// (celebration.ts) shows beside it, to be read in two seconds: the
// title, the score between both players, the stars won or lost, and the three rounds as portraits
// (the winner crowned, the loser greyed out) with the numbers that decided each under it. Tapping a round
// says it in full. Every part keeps its space from the start, so the panel doesn't grow as they appear.
export function FightResultPanel() {
  const fight = currentFight
  if (fight === null) return null
  const time = getFightResultTime()
  const sizes = getSizes()
  const won = fight.winner === 'attacker'
  const lost = fight.winner === 'defender'
  const popProgress = Math.min(1, time / BATTLE_RESULT_POP_DURATION)
  const titleFontPx = sizes.titleFontPx * (BATTLE_RESULT_POP_SCALE - (BATTLE_RESULT_POP_SCALE - 1) * popProgress)
  const showLaurels = won && popProgress === 1
  const detail = getDetail(fight)
  return (
    <UiEntity
      uiTransform={{
        width: sizes.widthPx,
        flexShrink: 0,
        // The body centres it; moved so its left edge is clear of the player.
        positionType: 'relative',
        position: { left: sizes.widthPx / 2 + getPlayerClearancePx() },
        flexDirection: 'column',
        alignItems: 'center',
        padding: { top: sizes.paddingPx, bottom: sizes.paddingPx, left: PANEL_SIDE_PADDING_PX, right: PANEL_SIDE_PADDING_PX },
        borderRadius: HUD_PANEL_RADIUS_PX,
        borderWidth: PANEL_BORDER_PX,
        borderColor: MATCH_POPUP_BORDER_COLOR
      }}
      uiBackground={{ color: PANEL_FILL }}
    >
      <UiEntity uiTransform={{ height: sizes.titleFontPx * GAME_TEXT_LINE_HEIGHT_EM, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        {showLaurels && renderIcon('laurel-left', ATLAS_03_IMAGE, LAUREL_LEFT_UVS, LAUREL_SIZE_PX)}
        <UiEntity key="title" uiTransform={{ width: TITLE_WIDTH_PX, height: '100%', flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
          <GameText text={t(won ? 'fight.victory' : lost ? 'fight.defeat' : 'fight.draw')} color={won ? GOLD : lost ? LIGHT_RED : TEXT_IVORY} fontSize={titleFontPx} />
        </UiEntity>
        {showLaurels && renderIcon('laurel-right', ATLAS_03_IMAGE, LAUREL_RIGHT_UVS, LAUREL_SIZE_PX)}
      </UiEntity>
      {renderScore(fight)}
      <UiEntity uiTransform={{ height: STAR_ICON_SIZE_PX, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', margin: { top: 4 } }}>
        {time >= STARS_DELAY_S && renderStars(fight)}
      </UiEntity>
      <UiEntity uiTransform={{ width: '100%', height: getRoundHeightPx(), flexShrink: 0, flexDirection: 'row', justifyContent: 'center', margin: { top: 10 } }}>
        {time >= ROUNDS_DELAY_S && fight.matchUps.map((_, index) => renderRound(fight, index))}
      </UiEntity>
      <UiEntity uiTransform={{ height: DETAIL_FONT_SIZE_PX * GAME_TEXT_LINE_HEIGHT_EM, flexShrink: 0, justifyContent: 'center', margin: { top: 4 } }}>
        {time >= ROUNDS_DELAY_S && <GameText text={detail.text} color={detail.color} fontSize={DETAIL_FONT_SIZE_PX} />}
      </UiEntity>
      <UiEntity uiTransform={{ height: BUTTON_HEIGHT_PX, flexShrink: 0, margin: { top: 8 } }}>
        {time >= CONTINUE_DELAY_S && (
          <UiEntity
            uiTransform={{ width: BUTTON_WIDTH_PX, height: BUTTON_HEIGHT_PX, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: MATCH_POPUP_RADIUS_PX }}
            uiBackground={{ color: GOLD }}
            onMouseDown={leaveFight}
          >
            <GameText text={t('result.continue')} color={TEXT_BROWN} fontSize={BUTTON_FONT_SIZE_PX} />
          </UiEntity>
        )}
      </UiEntity>
      {/* The windows' X: to the battle ranking, where Continue goes back to the rivals (or the history). */}
      {time >= CONTINUE_DELAY_S && (
        <UiEntity
          key="close"
          uiTransform={{ positionType: 'absolute', position: { top: WINDOW_CLOSE_INSET_PX, right: WINDOW_CLOSE_INSET_PX }, width: CLOSE_BUTTON_SIZE_PX, height: CLOSE_BUTTON_SIZE_PX }}
          uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: CLOSE_BUTTON_UVS }}
          onMouseDown={closeFightToRanking}
        />
      )}
    </UiEntity>
  )
}

// The rounds each player won, big, between their faces and names; the fight winner's in gold.
// ShownFight always has the local player as the attacker.
function renderScore(fight: ShownFight) {
  const { scoreFontPx } = getSizes()
  const digit = (side: string) => (
    <UiEntity key={side} uiTransform={{ width: scoreFontPx * 0.65, flexShrink: 0, justifyContent: 'center' }}>
      <GameText text={`${fight.matchUps.filter((m) => m.winner === side).length}`} color={fight.winner === side ? GOLD : TEXT_IVORY} fontSize={scoreFontPx} />
    </UiEntity>
  )
  return (
    <UiEntity uiTransform={{ width: '100%', flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
      {renderPlayer('attacker', getPlayer()?.userId ?? '', fight.attackerName)}
      <UiEntity uiTransform={{ width: SCORE_WIDTH_PX, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        {digit('attacker')}
        <GameText text="-" fontSize={scoreFontPx * 0.7} />
        {digit('defender')}
      </UiEntity>
      {renderPlayer('defender', fight.rivalAddress, playerLabel(fight.defenderName))}
    </UiEntity>
  )
}

function renderPlayer(side: string, address: string, name: string) {
  const { facePx } = getSizes()
  const shown = name.length > PLAYER_NAME_MAX_CHARS ? `${name.slice(0, PLAYER_NAME_MAX_CHARS - 1)}.` : name
  return (
    <UiEntity key={side} uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'column', alignItems: 'center' }}>
      <UiEntity
        uiTransform={{ width: facePx, height: facePx, flexShrink: 0, borderRadius: facePx / 2, borderWidth: FACE_BORDER_PX, borderColor: MATCH_POPUP_BORDER_COLOR }}
        uiBackground={{ color: ROUND_FILL }}
      >
        {/* Its own entity over the fill: a face's background is see-through. */}
        <UiEntity
          uiTransform={{ width: '100%', height: '100%', borderRadius: facePx / 2 }}
          uiBackground={{ textureMode: 'stretch', texture: { src: getLeaderboardFaceUrl(address) ?? FALLBACK_PROFILE_PIC_IMAGE }, uvs: FULL_IMAGE_UVS }}
        />
      </UiEntity>
      <GameText text={shown} fontSize={PLAYER_NAME_FONT_SIZE_PX} />
    </UiEntity>
  )
}

// The star change, right under the score. A win always gives stars except in practice; a loss takes
// none when the player had none.
function renderStars(fight: ShownFight) {
  const stars = fight.playerStars
  if (fight.rivalAddress === TRAINING_RIVAL.address || (fight.winner === 'attacker' && stars === 0)) {
    return <GameText text={t('result.practice')} color={textIvory(0.75)} fontSize={DETAIL_FONT_SIZE_PX} />
  }
  if (stars === 0) return <GameText text={t(fight.winner === 'defender' ? 'result.noStarsLost' : 'result.noStarChange')} color={textIvory(0.75)} fontSize={DETAIL_FONT_SIZE_PX} />
  return (
    <UiEntity uiTransform={{ flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
      {renderIcon('star', BACK_IMAGE, SCORE_ICON_UVS, STAR_ICON_SIZE_PX)}
      <GameText
        text={starsText(stars, stars > 0 ? '+' : '')}
        color={stars > 0 ? GOLD : LIGHT_RED}
        fontSize={STARS_FONT_SIZE_PX}
        uiTransform={{ margin: { left: 8 } }}
      />
    </UiEntity>
  )
}

function getPortraitHeightPx(): number {
  return getSizes().portraitWidthPx * 1.25 // the prize sheets' cells (5 x 4)
}

// The portraits with their levels and the line under them, plus room on top for the half of the crown that sticks out.
function getRoundHeightPx(): number {
  return CROWN_SIZE_PX / 2 + getPortraitHeightPx() + (LEVEL_FONT_SIZE_PX + WHY_FONT_SIZE_PX) * GAME_TEXT_LINE_HEIGHT_EM + 2 * (ROUND_PADDING_PX + ROUND_BORDER_PX)
}

// One round: the player's monster and the rival's, side by side over the numbers that decided it (green won,
// red lost). Tapping it explains it on the line below; tapping it again hides it.
function renderRound(fight: ShownFight, index: number) {
  const { winner, reason } = fight.matchUps[index]
  const open = isRoundOpen(fight, index)
  return (
    <UiEntity
      key={`round-${index}`}
      uiTransform={{
        height: '100%',
        flexShrink: 0,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-end',
        padding: ROUND_PADDING_PX,
        margin: { left: index === 0 ? 0 : ROUND_GAP_PX },
        borderRadius: MATCH_POPUP_RADIUS_PX,
        borderWidth: ROUND_BORDER_PX,
        borderColor: open ? GOLD : ROUND_BORDER
      }}
      uiBackground={{ color: ROUND_FILL }}
      onMouseDown={() => {
        openRound = open ? null : { fight, index }
      }}
    >
      <UiEntity key="monsters" uiTransform={{ flexShrink: 0, flexDirection: 'row', alignItems: 'flex-end' }}>
        {renderMonster('attacker', fight.attackerTeam[index], winner, fight.powerLost.includes(fight.attackerTeam[index].slot))}
        <UiEntity key="gap" uiTransform={{ width: PORTRAIT_GAP_PX, flexShrink: 0 }} />
        {renderMonster('defender', fight.defenderTeam[index], winner, false)}
      </UiEntity>
      <GameText
        text={summarizeRound(fight.attackerTeam[index], fight.defenderTeam[index], reason)}
        color={winner === 'attacker' ? LIGHT_GREEN : winner === 'defender' ? LIGHT_RED : TEXT_IVORY}
        fontSize={WHY_FONT_SIZE_PX}
        uiTransform={{ width: 2 * getSizes().portraitWidthPx + PORTRAIT_GAP_PX }}
      />
    </UiEntity>
  )
}

function isRoundOpen(fight: ShownFight, index: number): boolean {
  return openRound !== null && openRound.fight === fight && openRound.index === index
}

function renderMonster(side: 'attacker' | 'defender', monster: FightMonster, winner: string, powerLost: boolean) {
  const widthPx = getSizes().portraitWidthPx
  const won = winner === side
  const lost = winner !== 'draw' && !won
  return (
    <UiEntity key={side} uiTransform={{ width: widthPx, flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
      <UiEntity key="portrait" uiTransform={{ width: widthPx, height: getPortraitHeightPx(), flexShrink: 0 }}>
        {renderMonsterCard(monster.slot, widthPx, undefined, monster.captures, 1, false, false)}
        {lost && <UiEntity key="shade" uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%', borderRadius: MATCH_POPUP_RADIUS_PX }} uiBackground={{ color: LOSER_SHADE }} />}
        {powerLost && (
          <UiEntity
            key="power-lost"
            uiTransform={{ positionType: 'absolute', position: { bottom: 0, left: 0 }, width: '100%', height: POWER_LOST_FONT_SIZE_PX * 1.3, alignItems: 'center', justifyContent: 'center', borderRadius: 6 }}
            uiBackground={{ color: PANEL_FILL }}
          >
            <GameText text={t('result.powerLost')} color={LIGHT_RED} fontSize={POWER_LOST_FONT_SIZE_PX} />
          </UiEntity>
        )}
        {won && (
          <UiEntity
            key="crown"
            uiTransform={{ positionType: 'absolute', position: { top: -CROWN_SIZE_PX / 2, left: (widthPx - CROWN_SIZE_PX) / 2 }, width: CROWN_SIZE_PX, height: CROWN_SIZE_PX }}
            uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_CHAMPION_ICON_UVS }}
          />
        )}
      </UiEntity>
      <GameText text={t('level.short', { level: monster.level })} color={lost ? textIvory(0.5) : TEXT_IVORY} fontSize={LEVEL_FONT_SIZE_PX} />
    </UiEntity>
  )
}

export function renderIcon(key: string, image: string, uvs: number[], sizePx: number) {
  return <UiEntity key={key} uiTransform={{ width: sizePx, height: sizePx, flexShrink: 0 }} uiBackground={{ textureMode: 'stretch', texture: { src: image }, uvs }} />
}

// The line under the rounds: why the tapped one went that way. With none tapped, what the score
// alone doesn't say (an upset, a player who left, how a tie on rounds was settled, or how to get lost power back), else
// the hint to tap.
function getDetail(fight: ShownFight): { text: string; color: Color4 } {
  if (openRound !== null && openRound.fight === fight) {
    const { index } = openRound
    const { winner, reason } = fight.matchUps[index]
    return { text: explainMatchUp(fight.attackerTeam[index], fight.defenderTeam[index], winner, reason), color: TEXT_IVORY }
  }
  if (fight.decidedBy === 'forfeit') return { text: t(fight.playerAttacked ? 'result.youLeft' : 'result.rivalLeft'), color: TEXT_IVORY }
  if (isUpsetWin(fight)) return { text: t('result.upset'), color: GOLD }
  if (fight.decidedBy === 'levelSum') {
    const levelSum = (team: FightMonster[]) => team.reduce((sum, m) => sum + m.level, 0)
    return { text: t('result.levelSum', { mine: levelSum(fight.attackerTeam), theirs: levelSum(fight.defenderTeam) }), color: TEXT_IVORY }
  }
  if (fight.powerLost.length > 0) return { text: t('result.powerBack'), color: TEXT_IVORY }
  return { text: t('result.tapRound'), color: textIvory(0.55) }
}
