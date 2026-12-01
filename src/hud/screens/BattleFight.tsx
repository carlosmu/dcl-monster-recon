import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  BATTLE_CARD_FRAME_PX,
  BATTLE_FIGHT_CARD_WIDTH_PX,
  BATTLE_FIGHT_COLUMN_GAP_PX,
  BATTLE_RESULT_FONT_SIZE_PX,
  BATTLE_RIVALS_MAX_ROWS,
  BATTLE_RIVAL_ROW_HEIGHT_PX,
  BATTLE_TEXT_FONT_SIZE_PX,
  MATCH_POPUP_BORDER_COLOR,
  SCREEN_SUBTITLE_FONT_SIZE_PX,
  SCREEN_TEXT_COLOR
} from '../layout'
import {
  type Rival,
  attackRival,
  battleMessage,
  currentFight,
  getRevealedMatchUps,
  isAttacking,
  isFightResultShown,
  leaveFight,
  resetBattleView,
  rivals,
  rivalsLoaded
} from '../../game/battle'
import type { FightMonster } from '../../shared/combat'
import { renderCardBack, renderMonsterCard } from '../MonsterCard'
import { GameText, TEXT_BROWN, TEXT_RED } from '../GameText'
import { renderButton } from './BattleScreen'

const NO_FRAME = Color4.create(0, 0, 0, 0)
const LOSER_SHADE = Color4.create(0, 0, 0, 0.55)

// Rival selector: everyone with a defence team, by Memory Match level until there are ranks. One
// attack per rival a day (the server enforces it; here it just shows). The practice rival always
// comes first, marked "Practice" instead of a level. The list is capped at
// BATTLE_RIVALS_MAX_ROWS, since the window doesn't scroll.
export function renderRivalsView() {
  const shown = rivals.slice(0, BATTLE_RIVALS_MAX_ROWS)
  return (
    <UiEntity key="rivals" uiTransform={{ width: '90%', flexDirection: 'column', alignItems: 'center' }}>
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <GameText text="Find a rival" color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} />
        {renderButton('Back', resetBattleView, true)}
      </UiEntity>
      {!rivalsLoaded && <GameText text="Loading rivals..." color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 20 } }} />}
      {rivalsLoaded && shown.map(renderRivalRow)}
      {battleMessage !== '' && <GameText text={battleMessage} color={TEXT_RED} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 10 } }} />}
    </UiEntity>
  )
}

function renderRivalRow(rival: Rival) {
  return (
    <UiEntity
      key={rival.address}
      uiTransform={{
        width: '100%',
        height: BATTLE_RIVAL_ROW_HEIGHT_PX,
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: { bottom: 1, top: 0, left: 0, right: 0 },
        borderColor: SCREEN_TEXT_COLOR
      }}
    >
      <GameText text={rival.playerName} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX + 4} align="left" uiTransform={{ width: 0, flexGrow: 1 }} />
      <GameText text={rival.practice ? 'Practice' : `Level ${rival.level}`} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ width: 140 }} />
      <UiEntity uiTransform={{ width: 200, flexShrink: 0, alignItems: 'center', justifyContent: 'flex-end', flexDirection: 'row' }}>
        {rival.attackedToday ? (
          <GameText text="Attacked today" color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />
        ) : (
          renderButton('Attack', () => attackRival(rival.address), !isAttacking())
        )}
      </UiEntity>
    </UiEntity>
  )
}

// The fight, from the attacker's side (the player): the rival's trio on top, the player's below,
// match-up by match-up in columns. Both start face down and turn over one match-up at a time; the
// winner of each is framed in gold, the loser shaded, with why it won between them. Then the result.
export function renderFightView() {
  const fight = currentFight
  if (fight === null) return null
  const revealed = getRevealedMatchUps()
  return (
    <UiEntity key="fight" uiTransform={{ width: '90%', flexDirection: 'column', alignItems: 'center' }}>
      <GameText text={fight.defenderName} color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} />
      <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0, margin: { top: 6 } }}>
        {[0, 1, 2].map((index) => renderMatchUpColumn(index, index < revealed))}
      </UiEntity>
      <GameText text="You" color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} uiTransform={{ margin: { top: 6 } }} />
      {isFightResultShown() && renderFightResult()}
    </UiEntity>
  )
}

function renderMatchUpColumn(index: number, revealed: boolean) {
  const fight = currentFight
  if (fight === null) return null
  const matchUp = fight.matchUps[index]
  const attackerWon = matchUp.winner === 'attacker'
  const defenderWon = matchUp.winner === 'defender'
  const label = matchUp.winner === 'draw' ? 'DRAW' : attackerWon ? 'WIN' : 'LOSE'
  const reason = matchUp.reason === 'type' ? 'by type' : matchUp.reason === 'level' ? 'by level' : 'same type and level'
  return (
    <UiEntity
      key={index}
      uiTransform={{ flexDirection: 'column', alignItems: 'center', flexShrink: 0, margin: { left: index === 0 ? 0 : BATTLE_FIGHT_COLUMN_GAP_PX } }}
    >
      {renderFightCard(`d${index}`, fight.defenderTeam[index], revealed, defenderWon, attackerWon)}
      <UiEntity uiTransform={{ height: 64, flexShrink: 0, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        {revealed && <GameText text={label} color={label === 'LOSE' ? TEXT_RED : TEXT_BROWN} fontSize={BATTLE_RESULT_FONT_SIZE_PX} />}
        {revealed && <GameText text={reason} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX - 4} />}
      </UiEntity>
      {renderFightCard(`a${index}`, fight.attackerTeam[index], revealed, attackerWon, defenderWon)}
    </UiEntity>
  )
}

function renderFightCard(key: string, monster: FightMonster, revealed: boolean, won: boolean, lost: boolean) {
  return (
    <UiEntity
      key={key}
      uiTransform={{
        flexShrink: 0,
        borderWidth: BATTLE_CARD_FRAME_PX,
        borderColor: revealed && won ? MATCH_POPUP_BORDER_COLOR : NO_FRAME,
        borderRadius: 8
      }}
    >
      {revealed ? renderMonsterCard(monster.slot, BATTLE_FIGHT_CARD_WIDTH_PX, undefined, monster.level) : renderCardBack(key, BATTLE_FIGHT_CARD_WIDTH_PX)}
      {revealed && lost && (
        <UiEntity
          uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%' }}
          uiBackground={{ color: LOSER_SHADE }}
        />
      )}
    </UiEntity>
  )
}

function renderFightResult() {
  const fight = currentFight
  if (fight === null) return null
  const title = fight.winner === 'attacker' ? 'Victory!' : fight.winner === 'defender' ? 'Defeat' : 'Draw'
  const wins = fight.matchUps.filter((m) => m.winner === 'attacker').length
  const losses = fight.matchUps.filter((m) => m.winner === 'defender').length
  const levelSum = (team: FightMonster[]) => team.reduce((sum, m) => sum + m.level, 0)
  const detail =
    fight.decidedBy === 'matchUps'
      ? `${wins} - ${losses} in match-ups`
      : fight.decidedBy === 'levelSum'
        ? `Tied match-ups. Level sum ${levelSum(fight.attackerTeam)} vs ${levelSum(fight.defenderTeam)}`
        : 'Everything tied'
  return (
    <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', flexShrink: 0, margin: { top: 10 } }}>
      <GameText text={title} color={fight.winner === 'defender' ? TEXT_RED : TEXT_BROWN} fontSize={BATTLE_RESULT_FONT_SIZE_PX + 16} />
      <GameText text={detail} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} />
      {renderButton('Continue', leaveFight, true, 10)}
    </UiEntity>
  )
}
