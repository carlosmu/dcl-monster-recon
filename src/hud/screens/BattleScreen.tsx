import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  BATTLE_BUTTON_FONT_SIZE_PX,
  BATTLE_CARD_FRAME_PX,
  BATTLE_CARD_GAP_PX,
  BATTLE_LABEL_WIDTH_PX,
  BATTLE_PICK_CARD_WIDTH_PX,
  BATTLE_PICK_COLS,
  BATTLE_ROW_GAP_PX,
  BATTLE_TEAM_CARD_WIDTH_PX,
  BATTLE_TEXT_FONT_SIZE_PX,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_BORDER_PX,
  MATCH_POPUP_RADIUS_PX,
  SCREEN_SUBTITLE_FONT_SIZE_PX,
  SCREEN_TEXT_COLOR,
  BATTLE_RANK_BAR_WIDTH_PX,
  TIMER_BAR_HEIGHT_PX,
  TIMER_BAR_TRACK_COLOR
} from '../layout'
import { closeBattle } from '../../game/gameFlow'
import { formatStars, renderFightView, renderHistoryView, renderRivalsView } from './BattleFight'
import { battleStats, battleView, getUnseenDefenseCount, openHistory, openRivals } from '../../game/battle'
import { getNextRank, getRankName } from '../../shared/stars'
import {
  TeamKind,
  cancelEditTeam,
  draft,
  editingKind,
  getAttackBlocker,
  getCaughtSlots,
  getOtherTeamOf,
  isSavingTeam,
  isTeamComplete,
  teamNotice,
  pickMonster,
  saveDraft,
  savedTeams,
  selectedPosition,
  startEditTeam,
  tapTeamPosition,
  teamMessage
} from '../../game/teams'
import { getCollectionForSlot } from '../../game/collections'
import { replayTutorial } from '../../game/tutorial'
import { renderMonsterCard } from '../MonsterCard'
import { GameText, TEXT_BROWN, TEXT_RED } from '../GameText'
import { Window } from '../Window'

const NO_FRAME = Color4.create(0, 0, 0, 0)
// Light: a monster in the other team can still be picked (it moves), the mark only says where it is.
const IN_OTHER_TEAM_SHADE = Color4.create(0, 0, 0, 0.35)
// Text colour, not uiTransform opacity, so it dims the same on mobile.
const DISABLED_TEXT = Color4.create(1, 1, 1, 0.4)

const TEAM_INFO: Record<TeamKind, { title: string; blurb: string }> = {
  defense: { title: 'Defence', blurb: 'Guards you while\nyou are away.' },
  attack: { title: 'Attack', blurb: 'Your team to\nchallenge rivals.' }
}

// Battle screen, for now the two teams (GDD): a defence team, which guards the player while they're
// away, and an attack team, both three monsters (one of each type) in fight order. Edit opens a
// team: tap a monster to add it (it takes the place of the one of its type), tap it again to take it
// out, tap two of the team's positions to swap them, then Save. The server checks and saves.
// The same window also holds the rival selector and the fight (RivalsView, FightView).
export function BattleScreen() {
  // The rival selector is opened from a fight table: a short window pinned to the top, so the
  // table and the world stay visible below it.
  // So does the fight: the hand of cards (FightHand) goes below it.
  if (battleView === 'rivals' || battleView === 'fight') {
    return (
      <UiEntity uiTransform={{ width: '100%', height: '100%', flexDirection: 'column', justifyContent: 'flex-start' }}>
        <Window title={battleView === 'rivals' ? 'Find a rival' : 'Battle'} onClose={closeBattle} minHeight="10%">
          {battleView === 'rivals' ? renderRivalsView() : renderFightView()}
        </Window>
      </UiEntity>
    )
  }
  return (
    <Window title="Battle" onClose={closeBattle} minHeight="80%">
      {battleView === 'teams' && renderTeamsView()}
      {battleView === 'history' && renderHistoryView()}
    </Window>
  )
}

function renderTeamsView() {
  const canChallenge = isTeamComplete('attack') && editingKind === null
  return (
    <UiEntity key="teams" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      {renderRankPanel()}
      {renderTeamRow('defense')}
      {renderTeamRow('attack')}
      {editingKind !== null && renderPicker()}
      {teamNotice !== '' && editingKind === null && (
        <GameText text={teamNotice} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 10 } }} />
      )}
      {teamMessage !== '' && (
        <GameText text={teamMessage} color={TEXT_RED} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 10 } }} />
      )}
      {editingKind === null && (
        <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', margin: { top: BATTLE_ROW_GAP_PX } }}>
          <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0 }}>
            {renderButton('Find a rival', openRivals, canChallenge)}
            <UiEntity uiTransform={{ width: 16, flexShrink: 0 }} />
            {renderButton(getUnseenDefenseCount() > 0 ? `History (${getUnseenDefenseCount()} new)` : 'History', openHistory, true)}
            <UiEntity uiTransform={{ width: 16, flexShrink: 0 }} />
            {renderButton('How to battle', replayTutorial, true)}
          </UiEntity>
          {!canChallenge && (
            <GameText text="Set your attack team to challenge rivals." color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 6 } }} />
          )}
        </UiEntity>
      )}
    </UiEntity>
  )
}

// The player's rank and stars, a bar toward the next rank, and their fight record.
function renderRankPanel() {
  const { stars, wins, losses, draws } = battleStats
  const next = getNextRank(stars)
  return (
    <UiEntity
      uiTransform={{ width: '90%', flexDirection: 'row', alignItems: 'center', flexShrink: 0, margin: { bottom: BATTLE_ROW_GAP_PX } }}
    >
      <UiEntity uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'column', alignItems: 'flex-start' }}>
        <GameText text={`${getRankName(stars)}  ${formatStars(stars)}`} color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} align="left" />
        <UiEntity
          uiTransform={{ width: BATTLE_RANK_BAR_WIDTH_PX, height: TIMER_BAR_HEIGHT_PX, flexShrink: 0, margin: { top: 4 }, borderRadius: TIMER_BAR_HEIGHT_PX / 2 }}
          uiBackground={{ color: TIMER_BAR_TRACK_COLOR }}
        >
          <UiEntity
            uiTransform={{ width: BATTLE_RANK_BAR_WIDTH_PX * (next === null ? 1 : next.fraction), height: '100%', borderRadius: TIMER_BAR_HEIGHT_PX / 2 }}
            uiBackground={{ color: MATCH_POPUP_BORDER_COLOR }}
          />
        </UiEntity>
        <GameText
          text={next === null ? 'Top rank' : `${formatStars(next.starsToGo)} to ${next.name}`}
          color={TEXT_BROWN}
          fontSize={BATTLE_TEXT_FONT_SIZE_PX}
          align="left"
          uiTransform={{ margin: { top: 4 } }}
        />
      </UiEntity>
      <GameText text={`Won ${wins}   Lost ${losses}   Draws ${draws}`} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} align="right" />
    </UiEntity>
  )
}

function renderTeamRow(kind: TeamKind) {
  const editing = editingKind === kind
  const slots = editing ? draft : savedTeams[kind]
  const blocker = kind === 'attack' ? getAttackBlocker() : null
  return (
    <UiEntity
      key={kind}
      uiTransform={{ width: '90%', flexDirection: 'row', alignItems: 'center', flexShrink: 0, margin: { bottom: BATTLE_ROW_GAP_PX } }}
    >
      <UiEntity uiTransform={{ width: BATTLE_LABEL_WIDTH_PX, flexShrink: 0, flexDirection: 'column', alignItems: 'flex-start' }}>
        <GameText text={TEAM_INFO[kind].title} color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} align="left" />
        <GameText
          text={!editing && slots.length > 0 && !isTeamComplete(kind) ? 'Incomplete: a monster\nmoved to the other team.' : TEAM_INFO[kind].blurb}
          color={!editing && slots.length > 0 && !isTeamComplete(kind) ? TEXT_RED : TEXT_BROWN}
          fontSize={BATTLE_TEXT_FONT_SIZE_PX}
          align="left"
        />
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0 }}>
        {[0, 1, 2].map((position) => renderTeamPosition(kind, position, slots[position] ?? -1, editing))}
      </UiEntity>
      <UiEntity uiTransform={{ flexGrow: 1, flexDirection: 'column', alignItems: 'flex-end' }}>
        {editing && renderButton('Save', saveDraft, !isSavingTeam())}
        {editing && renderButton('Cancel', cancelEditTeam, true, 8)}
        {!editing && blocker === null && renderButton(slots.length === 0 ? 'Set' : 'Edit', () => startEditTeam(kind), editingKind === null)}
        {!editing && blocker !== null && (
          <GameText text={blocker} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX} maxWidth={200} align="right" />
        )}
      </UiEntity>
    </UiEntity>
  )
}

// One position in a team: its monster, or an empty box. While editing, tapping it is half a swap
// and the picked position is framed in gold.
function renderTeamPosition(kind: TeamKind, position: number, slot: number, editing: boolean) {
  const lit = editing && selectedPosition === position
  const heightPx = BATTLE_TEAM_CARD_WIDTH_PX * cardHeightRatio(slot)
  return (
    <UiEntity
      key={`${kind}-${position}`}
      uiTransform={{
        width: BATTLE_TEAM_CARD_WIDTH_PX + 2 * BATTLE_CARD_FRAME_PX,
        height: heightPx + 2 * BATTLE_CARD_FRAME_PX,
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        margin: { right: BATTLE_CARD_GAP_PX },
        borderWidth: BATTLE_CARD_FRAME_PX,
        borderColor: lit ? MATCH_POPUP_BORDER_COLOR : NO_FRAME,
        borderRadius: 8
      }}
      onMouseDown={editing ? () => tapTeamPosition(position) : undefined}
    >
      {slot >= 0 ? (
        renderMonsterCard(slot, BATTLE_TEAM_CARD_WIDTH_PX, editing ? () => tapTeamPosition(position) : undefined)
      ) : (
        <UiEntity
          uiTransform={{
            width: BATTLE_TEAM_CARD_WIDTH_PX,
            height: heightPx,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 2,
            borderColor: SCREEN_TEXT_COLOR,
            borderRadius: 8
          }}
        >
          <GameText text="?" color={TEXT_BROWN} fontSize={40} />
        </UiEntity>
      )}
    </UiEntity>
  )
}

// The player's caught monsters, to pick from while editing. In the draft: framed in gold. In the
// other team: lightly shaded and marked; picking one moves it here on Save.
function renderPicker() {
  const caught = getCaughtSlots()
  const rows = Math.ceil(caught.length / BATTLE_PICK_COLS)
  return (
    <UiEntity uiTransform={{ width: '90%', flexDirection: 'column', alignItems: 'flex-start', flexShrink: 0 }}>
      <GameText
        text="Tap a monster to add it. Tap two team slots to swap their order."
        color={TEXT_BROWN}
        fontSize={BATTLE_TEXT_FONT_SIZE_PX}
        align="left"
        uiTransform={{ margin: { bottom: 6 } }}
      />
      {Array.from({ length: rows }, (_, rowIndex) => (
        <UiEntity key={rowIndex} uiTransform={{ flexDirection: 'row', flexShrink: 0 }}>
          {caught.slice(rowIndex * BATTLE_PICK_COLS, (rowIndex + 1) * BATTLE_PICK_COLS).map(renderPickCard)}
        </UiEntity>
      ))}
    </UiEntity>
  )
}

function renderPickCard(slot: number) {
  const inDraft = draft.includes(slot)
  const otherTeam = getOtherTeamOf(slot)
  const heightPx = BATTLE_PICK_CARD_WIDTH_PX * cardHeightRatio(slot)
  return (
    <UiEntity
      key={slot}
      uiTransform={{
        width: BATTLE_PICK_CARD_WIDTH_PX + 2 * BATTLE_CARD_FRAME_PX,
        height: heightPx + 2 * BATTLE_CARD_FRAME_PX,
        flexShrink: 0,
        borderWidth: BATTLE_CARD_FRAME_PX,
        borderColor: inDraft ? MATCH_POPUP_BORDER_COLOR : NO_FRAME,
        borderRadius: 8
      }}
    >
      {renderMonsterCard(slot, BATTLE_PICK_CARD_WIDTH_PX, () => pickMonster(slot))}
      {otherTeam !== null && (
        <UiEntity
          uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}
          uiBackground={{ color: IN_OTHER_TEAM_SHADE }}
        >
          <GameText text={otherTeam === 'defense' ? 'DEF' : 'ATK'} fontSize={20} />
        </UiEntity>
      )}
    </UiEntity>
  )
}

// A text button in the popups' claim-bite style. Disabled: dimmed and ignores taps.
export function renderButton(label: string, onPress: () => void, enabled: boolean, marginTop: number = 0, marginLeft: number = 0) {
  return (
    <UiEntity
      key={label}
      uiTransform={{
        flexShrink: 0,
        margin: { top: marginTop, left: marginLeft },
        padding: { left: 18, right: 18, top: 6, bottom: 6 },
        borderRadius: MATCH_POPUP_RADIUS_PX,
        borderWidth: MATCH_POPUP_BORDER_PX,
        borderColor: MATCH_POPUP_BORDER_COLOR
      }}
      uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
      onMouseDown={enabled ? onPress : undefined}
    >
      <GameText text={label} fontSize={BATTLE_BUTTON_FONT_SIZE_PX} color={enabled ? Color4.White() : DISABLED_TEXT} />
    </UiEntity>
  )
}

// A card's height over its width, from its collection's sprite cells (the first collection's for an
// empty position).
function cardHeightRatio(slot: number): number {
  const collection = getCollectionForSlot(Math.max(0, slot))
  return collection.prizeGridCols / collection.prizeGridRows
}
