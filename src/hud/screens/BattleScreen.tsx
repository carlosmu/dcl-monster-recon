import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import {
  ACCENT_COLOR,
  BATTLE_BUTTON_FONT_SIZE_PX,
  CTA_BORDER_COLOR,
  CTA_BORDER_PX,
  CTA_COLOR,
  GAME_TEXT_CHAR_WIDTH_EM,
  GAME_TEXT_LINE_HEIGHT_EM,
  HUD_PANEL_BACKGROUND,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_BORDER_PX,
  MATCH_POPUP_RADIUS_PX,
  getFramePaddingPx,
  getFullScreenContentHeightPx,
  getPlankContentTopPx
} from '../layout'
import { ATLAS_02_IMAGE, ATLAS_03_IMAGE, BACK_IMAGE, NAV_DEFENSE_ICON_UVS, SCORE_ICON_UVS, SELECTOR_ARROW_LEFT_UVS, SELECTOR_ARROW_RIGHT_UVS, WEEKLY_REWARDS_CHECKBOX_ON_UVS } from '../atlas'
import { TypeIcon } from '../codex/TypeIcon'
import { CODEX_LINE, CODEX_PLAY_DISABLED, CODEX_PROGRESS_TRACK, CODEX_TEXT_SOFT, CODEX_THUMB_BACKGROUND, PORTRAIT_ASPECT, TYPE_COLORS } from '../codex/codexStyle'
import { closeBattle } from '../../game/gameFlow'
import { CELL_BACKGROUND, PARCHMENT, WOOD, WOOD_EDGE, renderIcon } from './CheckpointSelectScreen'
import { renderHistoryView } from './BattleFight'
import { FightResultPanel } from './FightResultPanel'
import { FightClash } from './FightClash'
import { battleStats, battleView, getUnseenDefenseCount, isFightResultShown, openHistory } from '../../game/battle'
import { getNextRank, getRankName } from '../../shared/stars'
import {
  ALL_TYPES,
  cancelEditTeam,
  draft,
  editingKind,
  getDefenseUpgrade,
  getPickerSlots,
  isSavingTeam,
  isTeamComplete,
  isTypeInDraft,
  pickMonster,
  pickerType,
  saveDraft,
  savedTeams,
  setPickerType,
  startEditTeam,
  swapWithNext,
  tapTeamPosition,
  teamMessage
} from '../../game/teams'
import { getMonsterCaptures, getMonsterLevel, getMonsterType } from '../../game/monsters'
import { type MonsterType, monsterPower } from '../../shared/combat'
import { replayTutorial } from '../../game/tutorial'
import { renderMonsterCard } from '../MonsterCard'
import { GameText, TEXT_IVORY, textIvory, TEXT_BROWN, TEXT_RED } from '../GameText'
import { Window, getWindowWidthPx, renderTitlePlank } from '../Window'
import { isFullScreenWindowOpen } from '../visibility'
import { t, messageText, monsterName, rankName, starsText, typeName } from '../../i18n'

// The overview (rank, team, buttons), and the tutorial. On mobile the tutorial has to fit the 486px of height
// inside the frame; the overview is full screen, in two columns (renderFullScreenTeams).
export function getSizes() {
  if (isFullScreenWindowOpen()) {
    return { gap: 12, rank: 0, rankTile: 84, rankFont: 30, textFont: 20, bar: 14, record: 100, recordFont: 38, header: 34, headerFont: 25, cardGap: 12, card: Math.min(getFullScreenContentHeightPx() - 70, 540), portrait: 264, typeIcon: 30, nameFont: 28, statsFont: 22, button: 84, buttonFont: 27, editFont: 34 }
  }
  return isMobile()
    ? { gap: 8, rank: 76, rankTile: 56, rankFont: 25, textFont: 17, bar: 10, record: 64, recordFont: 28, header: 28, headerFont: 20, cardGap: 10, card: 216, portrait: 118, typeIcon: 24, nameFont: 20, statsFont: 18, button: 54, buttonFont: 22, editFont: 28 }
    : { gap: 16, rank: 112, rankTile: 84, rankFont: 34, textFont: 22, bar: 14, record: 78, recordFont: 38, header: 36, headerFont: 26, cardGap: 14, card: 336, portrait: 208, typeIcon: 32, nameFont: 26, statsFont: 23, button: 76, buttonFont: 25, editFont: 36 }
}
export type Sizes = ReturnType<typeof getSizes>
export const WON_COLOR = Color4.fromHexString('#2F6B33') // a finished challenge's green

// The full-screen overview's right column: the rank and the buttons.
const SIDE_WIDTH_PX = 340
const SIDE_GAP_PX = 24

// The defence team being edited and its picker, drawn DESKTOP_SCALE times bigger on desktop and
// FULL_SCREEN_SCALE on mobile, where it's also wider, with more monsters a row. The picker fits PICK_ROWS rows whatever the number of monsters.
const DESKTOP_SCALE = 1.2
const FULL_SCREEN_SCALE = 1.25
const CONTENT_WIDTH_PX = 640
const FULL_SCREEN_CONTENT_WIDTH_PX = 860
const ROW_GAP_PX = 8
const TEAM_IMAGE_WIDTH_PX = 72
const PICK_IMAGE_WIDTH_PX = 60
const PICK_COLS = 7
const FULL_SCREEN_PICK_COLS = 9
const PICK_ROWS = 2
const TYPE_TAB_HEIGHT_PX = 34
const TILE_GAP_PX = 6
const SWAP_WIDTH_PX = 34
const SWAP_ARROW_PX = 28
const EDIT_BUTTON_WIDTH_PX = 120 // Save and Cancel, not scaled: renderButton's text isn't
const TILE_BORDER_PX = 2
const TILE_FONT_SIZE_PX = 17
const TILE_LIT_BACKGROUND = Color4.create(ACCENT_COLOR.r, ACCENT_COLOR.g, ACCENT_COLOR.b, 0.45)
function px(size: number): number {
  if (isFullScreenWindowOpen()) return size * FULL_SCREEN_SCALE
  return isMobile() ? size : size * DESKTOP_SCALE
}
function getContentWidthPx(): number {
  return isFullScreenWindowOpen() ? FULL_SCREEN_CONTENT_WIDTH_PX : CONTENT_WIDTH_PX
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

// Battle screen: the defence team, which guards the player while they're away, three monsters (one
// of each type) in fight order (attacks pick a card per round instead). Edit opens it, in place of the
// rank panel: tap a monster to add it (it takes the place of the one of its type), tap it again to take it out, the
// arrows between two positions swap their rounds, then Save. The server checks and saves.
// The fight shows here too; the rival selector is its own panel (RivalsPanel). Fights
// only start from a fight table's FIGHT button: opened from the corner (as "Defense") it's just the
// defence team, the rank and the history.
export function BattleScreen() {
  // The fight has no window: its rounds play in the fight HUD at the top (FightHud), the hand of
  // cards (FightHand) is at the bottom, each round's clash (FightClash) and then the result show as
  // a panel right of the player.
  if (battleView === 'fight') {
    return isFightResultShown() ? <FightResultPanel /> : <FightClash />
  }
  return (
    <Window onClose={closeBattle} minHeight={isFullScreenWindowOpen() ? '100%' : '80%'}>
      {renderTitlePlank(t(battleView === 'history' ? 'history.title' : 'defense.title'), NAV_DEFENSE_ICON_UVS)}
      <UiEntity key="top" uiTransform={{ width: '100%', height: getPlankContentTopPx(), flexShrink: 0 }} />
      {battleView === 'teams' && renderTeamsView()}
      {battleView === 'history' && renderHistoryView()}
    </Window>
  )
}

function renderTeamsView() {
  if (editingKind !== null) {
    return (
      <UiEntity key="edit" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
        {renderDraftRow()}
        {renderPicker()}
      </UiEntity>
    )
  }
  const sizes = getSizes()
  if (isFullScreenWindowOpen()) return renderFullScreenTeams(sizes)
  return (
    <UiEntity key="teams" uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
      {renderRankPanel(sizes)}
      {renderTeam(getWindowWidthPx() - 2 * getFramePaddingPx(), sizes)}
      {renderActions(sizes)}
    </UiEntity>
  )
}

// The defence team: its header, the three cards and what went wrong, if anything.
function renderTeam(widthPx: number, sizes: Sizes) {
  return (
    <UiEntity key="defense" uiTransform={{ width: widthPx, flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
      {renderTeamHeader(sizes)}
      <UiEntity key="team" uiTransform={{ width: '100%', height: sizes.card, flexShrink: 0, flexDirection: 'row', justifyContent: 'space-between' }}>
        {[0, 1, 2].map((position) => renderTeamCard(position, savedTeams.defense[position] ?? -1, (widthPx - 2 * sizes.cardGap) / 3, sizes))}
      </UiEntity>
      {teamMessage !== '' && <GameText text={messageText(teamMessage)} color={TEXT_RED} fontSize={sizes.textFont} uiTransform={{ margin: { top: 6 } }} />}
    </UiEntity>
  )
}

// On mobile, over the whole screen: the team, as tall as it allows, and on its right the rank over the
// buttons, where the thumb taps.
function renderFullScreenTeams(sizes: Sizes) {
  const unseen = getUnseenDefenseCount()
  const teamWidthPx = getWindowWidthPx() - 2 * getFramePaddingPx() - SIDE_WIDTH_PX - SIDE_GAP_PX
  const secondary = { width: '100%' as const, height: sizes.button * 0.8 }
  return (
    <UiEntity key="teams" uiTransform={{ width: '100%', flexShrink: 0, flexDirection: 'row', justifyContent: 'space-between' }}>
      {renderTeam(teamWidthPx, sizes)}
      {/* As tall as the team's header and cards. */}
      <UiEntity key="side" uiTransform={{ width: SIDE_WIDTH_PX, height: sizes.gap + sizes.header + 4 + sizes.card, flexShrink: 0, flexDirection: 'column', justifyContent: 'space-between', padding: { top: sizes.gap } }}>
        {renderRankColumn(sizes)}
        {renderAction('edit', getEditLabel(), () => startEditTeam('defense'), true, sizes, { width: '100%', height: sizes.button })}
        {renderAction('history', getHistoryLabel(unseen), openHistory, false, sizes, secondary)}
        {renderAction('tutorial', t('common.howToBattle'), replayTutorial, false, sizes, secondary)}
      </UiEntity>
    </UiEntity>
  )
}

// renderRankPanel as a column: the rank, the bar toward the next one and, under a line, the fight record.
function renderRankColumn(sizes: Sizes) {
  const { stars, wins, losses, draws } = battleStats
  return (
    <UiEntity
      key="rank"
      uiTransform={{ width: '100%', flexShrink: 0, flexDirection: 'column', alignItems: 'center', padding: 12, borderRadius: 12, borderWidth: 2, borderColor: CODEX_LINE }}
      uiBackground={{ color: CELL_BACKGROUND }}
    >
      <UiEntity key="top" uiTransform={{ width: '100%', flexShrink: 0, flexDirection: 'row', alignItems: 'center', margin: { bottom: 8 } }}>
        {renderRankTile(sizes)}
        <UiEntity uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'column', alignItems: 'flex-start', margin: { left: 12 } }}>
          <GameText text={rankName(getRankName(stars))} color={TEXT_BROWN} fontSize={sizes.rankFont} align="left" />
          <GameText text={starsText(stars)} color={TEXT_BROWN} fontSize={sizes.textFont} align="left" />
        </UiEntity>
      </UiEntity>
      {renderRankBar(sizes)}
      <UiEntity key="divider" uiTransform={{ width: '100%', height: 2, flexShrink: 0, margin: { top: 8, bottom: 6 } }} uiBackground={{ color: CODEX_LINE }} />
      <UiEntity key="record" uiTransform={{ width: '100%', height: sizes.recordFont * GAME_TEXT_LINE_HEIGHT_EM + sizes.textFont * GAME_TEXT_LINE_HEIGHT_EM, flexShrink: 0, flexDirection: 'row', justifyContent: 'space-between' }}>
        {renderRecord(t('defense.won'), wins, WON_COLOR, sizes)}
        {renderRecord(t('defense.lost'), losses, TEXT_RED, sizes)}
        {renderRecord(t('defense.draws'), draws, TEXT_BROWN, sizes)}
      </UiEntity>
    </UiEntity>
  )
}

function renderRankTile(sizes: Sizes) {
  return (
    <UiEntity
      key="icon"
      uiTransform={{ width: sizes.rankTile, height: sizes.rankTile, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 10 }}
      uiBackground={{ color: HUD_PANEL_BACKGROUND }}
    >
      {renderIcon(BACK_IMAGE, SCORE_ICON_UVS, sizes.rankTile * 0.85)}
    </UiEntity>
  )
}

// How far the next rank is: the bar and, under it, the stars to go.
function renderRankBar(sizes: Sizes) {
  const next = getNextRank(battleStats.stars)
  const fraction = next === null ? 1 : next.fraction
  return (
    <UiEntity key="bar" uiTransform={{ width: '100%', flexShrink: 0, flexDirection: 'column' }}>
      <UiEntity uiTransform={{ width: '100%', height: sizes.bar, flexShrink: 0, borderRadius: sizes.bar / 2 }} uiBackground={{ color: CODEX_PROGRESS_TRACK }}>
        {fraction > 0 && <UiEntity uiTransform={{ width: `${100 * fraction}%`, height: '100%', borderRadius: sizes.bar / 2 }} uiBackground={{ color: ACCENT_COLOR }} />}
      </UiEntity>
      <GameText text={next === null ? t('defense.topRank') : t('defense.toRank', { stars: starsText(next.starsToGo), rank: rankName(next.name) })} color={CODEX_TEXT_SOFT} fontSize={sizes.textFont} align="left" />
    </UiEntity>
  )
}

// The player's rank and stars over a bar toward the next rank, and their fight record.
function renderRankPanel(sizes: Sizes) {
  const { stars, wins, losses, draws } = battleStats
  return (
    <UiEntity
      key="rank"
      uiTransform={{ width: '100%', height: sizes.rank, flexShrink: 0, flexDirection: 'row', alignItems: 'center', padding: { left: 10, right: 10 }, borderRadius: 12, borderWidth: 2, borderColor: CODEX_LINE }}
      uiBackground={{ color: CELL_BACKGROUND }}
    >
      {renderRankTile(sizes)}
      <UiEntity key="progress" uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'column', margin: { left: 14, right: 14 } }}>
        <UiEntity uiTransform={{ width: '100%', flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <GameText text={rankName(getRankName(stars))} color={TEXT_BROWN} fontSize={sizes.rankFont} align="left" />
          <GameText text={starsText(stars)} color={TEXT_BROWN} fontSize={sizes.textFont} align="right" />
        </UiEntity>
        {renderRankBar(sizes)}
      </UiEntity>
      <UiEntity key="divider" uiTransform={{ width: 2, height: '70%', flexShrink: 0 }} uiBackground={{ color: CODEX_LINE }} />
      {renderRecord(t('defense.won'), wins, WON_COLOR, sizes)}
      {renderRecord(t('defense.lost'), losses, TEXT_RED, sizes)}
      {renderRecord(t('defense.draws'), draws, TEXT_BROWN, sizes)}
    </UiEntity>
  )
}

function renderRecord(label: string, count: number, color: Color4, sizes: Sizes) {
  return (
    <UiEntity key={label} uiTransform={{ width: sizes.record, height: '100%', flexShrink: 0, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <GameText text={`${count}`} color={color} fontSize={sizes.recordFont} />
      <GameText text={label} color={CODEX_TEXT_SOFT} fontSize={sizes.textFont} />
    </UiEntity>
  )
}

// "Defense team ------ Guards you while you are away", like the challenges' sections; or what to fix: the
// team is incomplete, or a caught monster is stronger than the team's one of its type.
function renderTeamHeader(sizes: Sizes) {
  const incomplete = savedTeams.defense.length > 0 && !isTeamComplete('defense')
  const upgrade = getDefenseUpgrade()
  const warning = incomplete
    ? t('defense.incomplete')
    : upgrade !== null
      ? t('defense.stronger', { monster: monsterName(upgrade), level: getMonsterLevel(upgrade) })
      : null
  return (
    <UiEntity key="header" uiTransform={{ width: '100%', height: sizes.header, flexShrink: 0, flexDirection: 'row', alignItems: 'center', margin: { top: sizes.gap, bottom: 4 } }}>
      <GameText text={t('defense.team')} color={TEXT_BROWN} fontSize={sizes.headerFont} align="left" />
      <UiEntity uiTransform={{ width: 0, flexGrow: 1, height: 2, margin: { left: 10, right: 10 } }} uiBackground={{ color: CODEX_LINE }} />
      <GameText
        text={warning ?? t('defense.guards')}
        color={warning !== null ? TEXT_RED : CODEX_TEXT_SOFT}
        fontSize={sizes.textFont}
        align="right"
      />
    </UiEntity>
  )
}

// One of the team's monsters: its round, level and power.
function renderTeamCard(position: number, slot: number, width: number, sizes: Sizes) {
  const stats = slot < 0 ? '' : t('defense.stats', { level: getMonsterLevel(slot), power: monsterPower(getMonsterCaptures(slot)) })
  return renderWoodCard(`card-${position}`, slot, width, t('common.round', { round: position + 1 }), stats, sizes)
}

// A monster on a wooden card like the level selector's, edged in its type's colour: its type and a note
// in the corner, portrait, name plaque and a line under it. No monster (slot -1): "?". captures: as in
// renderMonsterCard, for the tutorial's loaned monsters.
export function renderWoodCard(key: string, slot: number, width: number, note: string, footer: string, sizes: Sizes, captures?: number) {
  const empty = slot < 0
  const name = monsterName(slot)
  const nameFont = Math.min(sizes.nameFont, (width - 28) / (name.length * GAME_TEXT_CHAR_WIDTH_EM)) // the longest names shrink to fit
  return (
    <UiEntity
      key={key}
      uiTransform={{
        width,
        height: '100%',
        flexShrink: 0,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: empty ? 'center' : 'space-between',
        padding: 6,
        borderRadius: 14,
        borderWidth: 4,
        borderColor: empty ? WOOD_EDGE : TYPE_COLORS[getMonsterType(slot)]
      }}
      uiBackground={{ color: WOOD }}
    >
      {empty && <GameText text="?" color={textIvory(0.6)} fontSize={sizes.portrait / 2} />}
      {!empty && (
        <UiEntity key="type" uiTransform={{ width: '100%', flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
          <TypeIcon type={getMonsterType(slot)} sizePx={sizes.typeIcon} />
          <GameText text={typeName(getMonsterType(slot))} fontSize={sizes.statsFont} align="left" uiTransform={{ margin: { left: 6 } }} />
          <UiEntity uiTransform={{ width: 0, flexGrow: 1 }} />
          <GameText text={note} color={ACCENT_COLOR} fontSize={sizes.statsFont} align="right" />
        </UiEntity>
      )}
      {!empty && renderMonsterCard(slot, sizes.portrait * PORTRAIT_ASPECT, undefined, captures, 1, false, false)}
      {!empty && (
        <UiEntity
          key="plaque"
          uiTransform={{ width: '100%', height: sizes.nameFont * 1.3, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 6, borderWidth: 2, borderColor: WOOD_EDGE }}
          uiBackground={{ color: PARCHMENT }}
        >
          <GameText text={name} color={TEXT_BROWN} fontSize={nameFont} />
        </UiEntity>
      )}
      {!empty && <GameText text={footer} fontSize={sizes.statsFont} />}
    </UiEntity>
  )
}

function getHistoryLabel(unseen: number): string {
  return unseen > 0 ? t('defense.historyNew', { count: unseen }) : t('defense.history')
}

function getEditLabel(): string {
  return t(savedTeams.defense.length === 0 ? 'defense.setTeam' : 'defense.editTeam')
}

// Editing the team is the window's main action, in Collect's amber, between two wooden buttons.
function renderActions(sizes: Sizes) {
  const unseen = getUnseenDefenseCount()
  return (
    <UiEntity key="actions" uiTransform={{ width: '100%', height: sizes.button, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', margin: { top: sizes.gap } }}>
      {renderAction('history', getHistoryLabel(unseen), openHistory, false, sizes)}
      {renderAction('edit', getEditLabel(), () => startEditTeam('defense'), true, sizes)}
      {renderAction('tutorial', t('common.howToBattle'), replayTutorial, false, sizes)}
    </UiEntity>
  )
}

// box: its size, when it isn't one of a row's.
export function renderAction(key: string, label: string, onPress: () => void, main: boolean, sizes: Sizes, box?: { width: '100%'; height: number }) {
  return (
    <UiEntity
      key={key}
      uiTransform={{
        width: box?.width ?? (main ? '40%' : '28.5%'),
        height: box?.height ?? (main ? '100%' : '80%'),
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: sizes.button / 4,
        borderWidth: main ? CTA_BORDER_PX : 3,
        borderColor: main ? CTA_BORDER_COLOR : WOOD_EDGE
      }}
      uiBackground={{ color: main ? CTA_COLOR : WOOD }}
      onMouseDown={onPress}
    >
      <GameText text={label} color={main ? TEXT_BROWN : TEXT_IVORY} fontSize={main ? sizes.editFont : sizes.buttonFont} />
    </UiEntity>
  )
}

// The draft while editing: its three positions with a swap button between them, Save and Cancel.
function renderDraftRow() {
  const tileHeight = px(getTileHeight(TEAM_IMAGE_WIDTH_PX))
  return (
    <UiEntity key="draft" uiTransform={{ width: px(getContentWidthPx()), flexDirection: 'row', alignItems: 'center', flexShrink: 0, margin: { bottom: px(ROW_GAP_PX) } }}>
      <UiEntity uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'column', alignItems: 'flex-start' }}>
        <GameText text={t('defense.edit')} color={TEXT_BROWN} fontSize={px(22)} align="left" />
        <GameText text={t('defense.swapHint')} color={TEXT_BROWN} fontSize={px(18)} align="left" />
      </UiEntity>
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'flex-end', flexShrink: 0 }}>
        {renderTeamPosition(0)}
        {renderSwap(0, tileHeight, swapWithNext)}
        {renderTeamPosition(1)}
        {renderSwap(1, tileHeight, swapWithNext)}
        {renderTeamPosition(2)}
      </UiEntity>
      <UiEntity uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'column', alignItems: 'flex-end' }}>
        {renderButton(t('defense.save'), saveDraft, !isSavingTeam(), 0, 0, isSavingTeam() ? CONFIRM_BUTTON_DISABLED : CONFIRM_BUTTON, EDIT_BUTTON_WIDTH_PX)}
        {renderButton(t('defense.cancel'), cancelEditTeam, true, 8, 0, CANCEL_BUTTON, EDIT_BUTTON_WIDTH_PX)}
      </UiEntity>
    </UiEntity>
  )
}

// One position in the draft: the round it fights in over its monster, or an empty box. Tapping it
// shows its type in the picker; the one whose type is shown is framed in gold.
function renderTeamPosition(position: number) {
  const slot = draft[position] ?? -1
  const lit = slot >= 0 && getMonsterType(slot) === pickerType
  return (
    <UiEntity key={`round-${position}`} uiTransform={{ flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
      <GameText text={t('common.round', { round: position + 1 })} color={TEXT_BROWN} fontSize={px(18)} />
      {renderTile(`position-${position}`, slot, TEAM_IMAGE_WIDTH_PX, TEAM_IMAGE_WIDTH_PX + 20, lit, true, () => tapTeamPosition(position))}
    </UiEntity>
  )
}

// Between two positions, as tall as them: a right arrow over a left one, to swap the two. The tutorial's too.
export function getSwapWidthPx(): number {
  return px(SWAP_WIDTH_PX)
}

export function renderSwap(position: number, heightPx: number, onSwap: (position: number) => void) {
  return (
    <UiEntity
      key={`swap-${position}`}
      uiTransform={{ width: getSwapWidthPx(), height: heightPx, flexShrink: 0, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}
      onMouseDown={() => onSwap(position)}
    >
      {renderIcon(ATLAS_03_IMAGE, SELECTOR_ARROW_RIGHT_UVS, px(SWAP_ARROW_PX))}
      {renderIcon(ATLAS_03_IMAGE, SELECTOR_ARROW_LEFT_UVS, px(SWAP_ARROW_PX))}
    </UiEntity>
  )
}

// What to pick from while editing: a tab per type (checked once the team has one) over the player's
// caught monsters of that type, strongest first. In the draft: gold.
function renderPicker() {
  const slots = getPickerSlots()
  const cols = Math.max(isFullScreenWindowOpen() ? FULL_SCREEN_PICK_COLS : PICK_COLS, Math.ceil(slots.length / PICK_ROWS)) // more monsters: smaller tiles
  const cellWidth = getContentWidthPx() / cols - TILE_GAP_PX
  const imageWidth = Math.min(PICK_IMAGE_WIDTH_PX, cellWidth - 8)
  return (
    <UiEntity key="picker" uiTransform={{ width: px(getContentWidthPx()), flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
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
        text={teamMessage !== '' ? messageText(teamMessage) : t('defense.pickHint')}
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
      <GameText text={typeName(type)} fontSize={px(20)} color={selected ? ACCENT_COLOR : TEXT_IVORY} uiTransform={{ margin: { left: px(8) } }} />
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
      {slot >= 0 && <GameText text={`${t('level.short', { level: getMonsterLevel(slot) })}  x${monsterPower(getMonsterCaptures(slot))}`} color={TEXT_BROWN} fontSize={px(TILE_FONT_SIZE_PX)} />}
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

// A text button, in the popups' claim-bite style unless given other colours, as wide as
// its text unless given a width. Disabled: dimmed and ignores taps.
function renderButton(label: string, onPress: () => void, enabled: boolean, marginTop: number = 0, marginLeft: number = 0, colors: ButtonColors = DARK_BUTTON, width?: number) {
  return (
    <UiEntity
      key={label}
      uiTransform={{
        width,
        justifyContent: 'center',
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
