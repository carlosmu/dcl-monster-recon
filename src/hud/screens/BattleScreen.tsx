import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import {
  ACCENT_COLOR,
  BATTLE_BUTTON_FONT_SIZE_PX,
  BATTLE_ROW_GAP_PX,
  BATTLE_TEXT_FONT_SIZE_PX,
  CTA_BORDER_COLOR,
  CTA_COLOR,
  GAME_TEXT_LINE_HEIGHT_EM,
  HUD_PANEL_BACKGROUND,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_BORDER_PX,
  MATCH_POPUP_RADIUS_PX,
  SCREEN_SUBTITLE_FONT_SIZE_PX,
  BATTLE_RANK_BAR_WIDTH_PX,
  TIMER_BAR_HEIGHT_PX,
  TIMER_BAR_TRACK_COLOR
} from '../layout'
import { ATLAS_02_IMAGE, WEEKLY_REWARDS_CHECKBOX_ON_UVS } from '../atlas'
import { TypeIcon } from '../codex/TypeIcon'
import { CODEX_LINE, CODEX_PLAY_DISABLED, CODEX_THUMB_BACKGROUND } from '../codex/codexStyle'
import { closeBattle } from '../../game/gameFlow'
import { formatStars, renderHistoryView, renderRivalsView } from './BattleFight'
import { FightResultPanel } from './FightResultPanel'
import { FightClash } from './FightClash'
import { battleStats, battleView, getUnseenDefenseCount, isFightResultShown, openHistory } from '../../game/battle'
import { getNextRank, getRankName } from '../../shared/stars'
import {
  ALL_TYPES,
  TeamKind,
  cancelEditTeam,
  draft,
  editingKind,
  getPickerSlots,
  isSavingTeam,
  isTeamComplete,
  isTypeInDraft,
  pickMonster,
  pickerType,
  saveDraft,
  savedTeams,
  selectedPosition,
  setPickerType,
  startEditTeam,
  tapTeamPosition,
  teamMessage
} from '../../game/teams'
import { getMonsterCaptures, getMonsterLevel, getMonsterType } from '../../game/monsters'
import { type MonsterType, monsterPower } from '../../shared/combat'
import { replayTutorial } from '../../game/tutorial'
import { renderMonsterCard } from '../MonsterCard'
import { GameText, TEXT_IVORY, textIvory, TEXT_BROWN, TEXT_RED } from '../GameText'
import { Window } from '../Window'

// The defence team and its picker, in mobile's px, where they fill the window; desktop draws them
// DESKTOP_SCALE times bigger. The picker fits PICK_ROWS rows whatever the number of monsters.
const DESKTOP_SCALE = 1.2
const CONTENT_WIDTH_PX = 640
const ROW_GAP_PX = 8
const TEAM_IMAGE_WIDTH_PX = 72
const PICK_IMAGE_WIDTH_PX = 60
const PICK_COLS = 7
const PICK_ROWS = 2
const TYPE_TAB_HEIGHT_PX = 34
const TILE_GAP_PX = 6
const TILE_BORDER_PX = 2
const TILE_FONT_SIZE_PX = 17
const TILE_LIT_BACKGROUND = Color4.create(ACCENT_COLOR.r, ACCENT_COLOR.g, ACCENT_COLOR.b, 0.45)
function px(size: number): number {
  return isMobile() ? size : size * DESKTOP_SCALE
}

// Text colour, not uiTransform opacity, so it dims the same on mobile.
const DISABLED_TEXT = textIvory(0.4)

// renderButton's colours: the popups' dark one, amber like Collect to confirm, brick red to back out.
interface ButtonColors {
  background: Color4
  border: Color4
  text: Color4
}
const DARK_BUTTON: ButtonColors = { background: MATCH_POPUP_BACKGROUND, border: MATCH_POPUP_BORDER_COLOR, text: TEXT_IVORY }
const CONFIRM_BUTTON: ButtonColors = { background: CTA_COLOR, border: CTA_BORDER_COLOR, text: TEXT_BROWN }
const CONFIRM_BUTTON_DISABLED: ButtonColors = { background: CODEX_PLAY_DISABLED, border: CODEX_PLAY_DISABLED, text: DISABLED_TEXT }
const CANCEL_BUTTON: ButtonColors = { background: Color4.fromHexString('#9C2F22'), border: Color4.fromHexString('#D9745F'), text: TEXT_IVORY }

const TEAM_INFO: Record<TeamKind, { title: string; blurb: string }> = {
  defense: { title: 'Defense', blurb: 'Guards you while\nyou are away.' }
}

// Battle screen: the defence team, which guards the player while they're away, three monsters (one
// of each type) in fight order (attacks pick a card per round instead). Edit opens it, in place of the
// rank panel: tap a monster to add it (it takes the place of the one of its type), tap it again to take it out, tap
// two of the team's positions to swap them, then Save. The server checks and saves.
// The same window also holds the rival selector and the fight (RivalsView, FightView), but fights
// only start from a fight table's FIGHT button: opened from the corner (as "Defense") it's just the
// defence team, the rank and the history.
export function BattleScreen() {
  // The rival selector is opened from a fight table: a short window pinned to the bottom, so the
  // player's avatar stays in view above it.
  if (battleView === 'rivals') {
    return (
      <UiEntity uiTransform={{ width: '100%', height: '100%', flexDirection: 'column', justifyContent: 'flex-end' }}>
        <Window title="Find a rival" onClose={closeBattle} minHeight="10%">
          {renderRivalsView()}
        </Window>
      </UiEntity>
    )
  }
  // The fight has no window: its rounds play in the fight HUD at the top (FightHud), the hand of
  // cards (FightHand) is at the bottom, each round's clash (FightClash) and then the result show as
  // a panel in the middle.
  if (battleView === 'fight') {
    return isFightResultShown() ? <FightResultPanel /> : <FightClash />
  }
  return (
    <Window title="My Defense" onClose={closeBattle} minHeight="80%">
      {battleView === 'teams' && renderTeamsView()}
      {battleView === 'history' && renderHistoryView()}
    </Window>
  )
}

function renderTeamsView() {
  return (
    <UiEntity key="teams" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      {editingKind === null && renderRankPanel()}
      {renderTeamRow('defense')}
      {editingKind !== null && renderPicker()}
      {editingKind === null && teamMessage !== '' && (
        <GameText text={teamMessage} color={TEXT_RED} fontSize={BATTLE_TEXT_FONT_SIZE_PX} uiTransform={{ margin: { top: 10 } }} />
      )}
      {editingKind === null && (
        <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', margin: { top: BATTLE_ROW_GAP_PX } }}>
          <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0 }}>
            {renderButton(getUnseenDefenseCount() > 0 ? `History (${getUnseenDefenseCount()} new)` : 'History', openHistory, true)}
            <UiEntity uiTransform={{ width: 16, flexShrink: 0 }} />
            {renderButton('How to battle', replayTutorial, true)}
          </UiEntity>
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
  const incomplete = !editing && slots.length > 0 && !isTeamComplete(kind)
  return (
    <UiEntity key={kind} uiTransform={{ width: px(CONTENT_WIDTH_PX), flexDirection: 'row', alignItems: 'center', flexShrink: 0, margin: { bottom: px(ROW_GAP_PX) } }}>
      <UiEntity uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'column', alignItems: 'flex-start' }}>
        <GameText text={TEAM_INFO[kind].title} color={TEXT_BROWN} fontSize={px(22)} align="left" />
        <GameText
          text={editing ? 'One of each type,\nin fight order.' : incomplete ? 'Incomplete: save it\nagain with 3 monsters.' : TEAM_INFO[kind].blurb}
          color={incomplete ? TEXT_RED : TEXT_BROWN}
          fontSize={px(18)}
          align="left"
        />
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0 }}>
        {[0, 1, 2].map((position) => renderTeamPosition(position, slots[position] ?? -1, editing))}
      </UiEntity>
      <UiEntity uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'column', alignItems: 'flex-end' }}>
        {editing && renderButton('Save', saveDraft, !isSavingTeam(), 0, 0, isSavingTeam() ? CONFIRM_BUTTON_DISABLED : CONFIRM_BUTTON)}
        {editing && renderButton('Cancel', cancelEditTeam, true, 8, 0, CANCEL_BUTTON)}
        {!editing && renderButton(slots.length === 0 ? 'Set' : 'Edit', () => startEditTeam(kind), editingKind === null)}
      </UiEntity>
    </UiEntity>
  )
}

// One position in a team: its monster, or an empty box. While editing, tapping it is half a swap
// and the picked position is framed in gold.
function renderTeamPosition(position: number, slot: number, editing: boolean) {
  return renderTile(
    `position-${position}`,
    slot,
    TEAM_IMAGE_WIDTH_PX,
    TEAM_IMAGE_WIDTH_PX + 20,
    editing && selectedPosition === position,
    true,
    editing ? () => tapTeamPosition(position) : undefined
  )
}

// What to pick from while editing: a tab per type (checked once the team has one) over the player's
// caught monsters of that type, strongest first. In the draft: gold.
function renderPicker() {
  const slots = getPickerSlots()
  const cols = Math.max(PICK_COLS, Math.ceil(slots.length / PICK_ROWS)) // more monsters: smaller tiles
  const cellWidth = CONTENT_WIDTH_PX / cols - TILE_GAP_PX
  const imageWidth = Math.min(PICK_IMAGE_WIDTH_PX, cellWidth - 8)
  return (
    <UiEntity key="picker" uiTransform={{ width: px(CONTENT_WIDTH_PX), flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
      <UiEntity key="types" uiTransform={{ width: '100%', height: px(TYPE_TAB_HEIGHT_PX), flexShrink: 0, flexDirection: 'row', justifyContent: 'space-between', margin: { bottom: px(6) } }}>
        {ALL_TYPES.map(renderTypeTab)}
      </UiEntity>
      <UiEntity
        key="monsters"
        uiTransform={{ width: '100%', height: px(PICK_ROWS * (getTileHeight(PICK_IMAGE_WIDTH_PX) + TILE_GAP_PX)), flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}
      >
        {Array.from({ length: Math.ceil(slots.length / cols) }, (_, row) => (
          <UiEntity key={row} uiTransform={{ flexDirection: 'row', flexShrink: 0, margin: { bottom: px(TILE_GAP_PX) } }}>
            {slots.slice(row * cols, (row + 1) * cols).map((slot) => renderTile(`pick-${slot}`, slot, imageWidth, cellWidth, draft.includes(slot), false, () => pickMonster(slot)))}
          </UiEntity>
        ))}
      </UiEntity>
      <GameText
        text={teamMessage !== '' ? teamMessage : 'Tap a monster to add it. Tap two team slots to swap them.'}
        color={teamMessage !== '' ? TEXT_RED : TEXT_BROWN}
        fontSize={px(18)}
      />
    </UiEntity>
  )
}

function renderTypeTab(type: MonsterType) {
  const selected = pickerType === type
  return (
    <UiEntity
      key={type}
      uiTransform={{
        width: '32.5%',
        height: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: px(8),
        borderWidth: 2,
        borderColor: selected ? ACCENT_COLOR : HUD_PANEL_BACKGROUND
      }}
      uiBackground={{ color: HUD_PANEL_BACKGROUND }}
      onMouseDown={() => setPickerType(type)}
    >
      <TypeIcon type={type} sizePx={px(22)} />
      <GameText text={type} fontSize={px(20)} color={selected ? ACCENT_COLOR : TEXT_IVORY} uiTransform={{ margin: { left: px(8) } }} />
      {isTypeInDraft(type) && (
        <UiEntity
          uiTransform={{ width: px(22), height: px(22), flexShrink: 0, margin: { left: px(8) } }}
          uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_CHECKBOX_ON_UVS }}
        />
      )}
    </UiEntity>
  )
}

// A monster's tile: its picture and, under it so nothing covers it, its level and power. No monster
// (slot -1): "?". Lit: gold. Only the tile takes the tap, so one tap never counts twice.
function renderTile(key: string, slot: number, imageWidth: number, width: number, lit: boolean, showType: boolean, onPress?: () => void) {
  return (
    <UiEntity
      key={key}
      uiTransform={{
        width: px(width),
        height: px(getTileHeight(imageWidth)),
        flexShrink: 0,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: slot >= 0 ? 'flex-start' : 'center',
        margin: { left: px(TILE_GAP_PX / 2), right: px(TILE_GAP_PX / 2) },
        borderRadius: px(8),
        borderWidth: TILE_BORDER_PX,
        borderColor: lit ? ACCENT_COLOR : CODEX_LINE
      }}
      uiBackground={{ color: lit ? TILE_LIT_BACKGROUND : CODEX_THUMB_BACKGROUND }}
      onMouseDown={onPress}
    >
      {slot >= 0 && renderMonsterCard(slot, px(imageWidth), undefined, undefined, 1, false, false)}
      {slot >= 0 && <GameText text={`Lv ${getMonsterLevel(slot)}  x${monsterPower(getMonsterCaptures(slot))}`} color={TEXT_BROWN} fontSize={px(TILE_FONT_SIZE_PX)} />}
      {slot >= 0 && showType && (
        <UiEntity uiTransform={{ positionType: 'absolute', position: { top: px(3), left: px(3) } }}>
          <TypeIcon type={getMonsterType(slot)} sizePx={px(22)} />
        </UiEntity>
      )}
      {slot < 0 && <GameText text="?" color={TEXT_BROWN} fontSize={px(36)} />}
    </UiEntity>
  )
}

// The picture is 4:5 in every collection's sheet; then the line under it.
function getTileHeight(imageWidth: number): number {
  return imageWidth * 1.25 + TILE_FONT_SIZE_PX * GAME_TEXT_LINE_HEIGHT_EM + 4
}

// A text button, in the popups' claim-bite style unless given other colours. Disabled: dimmed and ignores taps.
export function renderButton(label: string, onPress: () => void, enabled: boolean, marginTop: number = 0, marginLeft: number = 0, colors: ButtonColors = DARK_BUTTON) {
  return (
    <UiEntity
      key={label}
      uiTransform={{
        flexShrink: 0,
        margin: { top: marginTop, left: marginLeft },
        padding: { left: 18, right: 18, top: 6, bottom: 6 },
        borderRadius: MATCH_POPUP_RADIUS_PX,
        borderWidth: MATCH_POPUP_BORDER_PX,
        borderColor: colors.border
      }}
      uiBackground={{ color: colors.background }}
      onMouseDown={enabled ? onPress : undefined}
    >
      <GameText text={label} fontSize={BATTLE_BUTTON_FONT_SIZE_PX} color={enabled ? colors.text : DISABLED_TEXT} />
    </UiEntity>
  )
}
