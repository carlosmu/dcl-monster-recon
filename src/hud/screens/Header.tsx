import ReactEcs, { UiEntity, type UiBackgroundProps } from '@dcl/sdk/react-ecs'
import { DEBUG_BORDER_RED, DEBUG_LAYOUT_BORDERS, DEBUG_SCORE_OVERRIDE } from '../../debugFlags'
import {
  ACCENT_COLOR,
  BOARD_PROGRESS_FONT_SIZE,
  BOARD_PROGRESS_PIP_EMPTY_BORDER_COLOR,
  BOARD_PROGRESS_PIP_EMPTY_BORDER_PX,
  BOARD_PROGRESS_PIP_EMPTY_COLOR,
  BOARD_PROGRESS_PIP_GAP_PX,
  BOARD_PROGRESS_PIP_SIZE_PX,
  HEADER_LEFT_BOX_PADDING_PX,
  HEADER_LEFT_BOX_WIDTH_PX,
  HUD_BOARDS_PLATE_WIDTH_PX,
  HUD_BATTLE_SECTION_WIDTH_PX,
  HUD_COLLECTION_SECTION_WIDTH_PX,
  HUD_DIVIDER_COLOR,
  HUD_DIVIDER_HEIGHT_PX,
  HUD_DIVIDER_WIDTH_PX,
  HUD_MEMORY_SECTION_WIDTH_PX,
  FIGHT_HUD_WIDTH_PX,
  HUD_MUSIC_BUTTON_BAR_GAP_PX,
  HUD_MUSIC_BUTTON_GAP_PX,
  HUD_MUSIC_BUTTON_SIZE_PX,
  HUD_MUSIC_ICON_SIZE_PX,
  HUD_SECTION_ICON_GAP_PX,
  HUD_SECTION_TITLE_FONT_SIZE_PX,
  HUD_TIMER_ICON_SIZE_PX,
  GAME_TEXT_LINE_HEIGHT_EM,
  HUD_PANEL_BACKGROUND,
  HUD_PANEL_BORDER_COLOR,
  HUD_PANEL_BORDER_PX,
  HUD_PANEL_BORDERS,
  CANVAS_MAIN_PADDING_PX,
  HUD_PANEL_CORNERS,
  HUD_PLATE_HEIGHT_PX,
  STAT_FONT_SIZE_PX,
  STAT_ICON_SIZE_PX,
  TIMER_BAR_FILL_COLOR,
  TIMER_BAR_HEIGHT_PX,
  TIMER_BAR_WIDTH_PX,
  TIMER_BAR_LOW_COLOR,
  TIMER_BAR_TRACK_COLOR,
  TIMER_LOW_TIME_THRESHOLD
} from '../layout'
import {
  ATLAS_02_IMAGE,
  ATLAS_03_IMAGE,
  BACK_IMAGE,
  BOARD_PROGRESS_PIP_UVS,
  MEMORY_ICON_UVS,
  MUSIC_OFF_UVS,
  MUSIC_ON_UVS,
  SFX_OFF_UVS,
  SFX_ON_UVS,
  TIMER_ICON_UVS,
  SWORDS_ICON_UVS
} from '../atlas'
import { GameText, TEXT_IVORY } from '../GameText'
import { GAME_DURATION, getNextCheckpoint, previousScreen, screen, timeRemaining, toggleMusic, toggleSfx, won } from '../../game/gameFlow'
import { musicMuted, sfxMuted } from '../../game/audio'
import { ResolvedCollection, getFeaturedCollection, levelInCollection } from '../../game/collections'
import { getPausedBlinkColor, getShownScore, getTimerColor, getTimerScale, isBoardReached, showingBoardProgress } from '../anim'
import { getHudVisibility } from '../visibility'
import { battleStats, battleView, currentFight } from '../../game/battle'
import { FightHud } from './FightHud'
import { LanguageButton, LanguageList } from './LanguageButton'
import { COLLECTION_STYLES } from '../codex/codexStyle'
import { t, collectionName } from '../../i18n'

// Top HUD bar, centred at the top of the column: one dark brown, cream-edged panel (the corner panel's look) behind
// its sections, side by side.
// Exploring: Memory (weekly score) | Battle (stars) | the collection (level to play next), split by
// thin gold lines.
// On a board (or with a board paused behind a window): Memory | timer | boards 1-2-3.
// During a fight the bar gives way to the fight HUD (FightHud): both players and their cards.
// The language, effects and music buttons sit to the left of whichever is up.
export function Header() {
  const onBoard = isOnBoard()
  const fighting = isFighting()
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: HUD_PLATE_HEIGHT_PX,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
        borderColor: DEBUG_BORDER_RED
      }}
    >
      {/* The plates; the sound toggles hang off its left edge so the plates stay centred. When the
      bar is hidden (visibility.ts) the row keeps its height, so the column below doesn't jump. */}
      {fighting && <FightHud>{renderBarButtons()}</FightHud>}
      {!fighting && getHudVisibility().hudBar && (
        <UiEntity
          uiTransform={{
            height: HUD_PLATE_HEIGHT_PX,
            // Flush with the screen's top edge: shifted up over canvas_main's top padding without
            // changing the layout below it.
            positionType: 'relative',
            position: { top: -CANVAS_MAIN_PADDING_PX },
            flexDirection: 'row',
            alignItems: 'center',
            borderWidth: HUD_PANEL_BORDERS,
            borderColor: HUD_PANEL_BORDER_COLOR,
            borderRadius: HUD_PANEL_CORNERS
          }}
          uiBackground={{ color: HUD_PANEL_BACKGROUND }}
        >
          {renderBarButtons()}
          <MemorySection />
          <Divider />
          {onBoard ? <TimerPlate /> : <BattleSection />}
          {(!onBoard || showingBoardProgress()) && <Divider />}
          {onBoard ? showingBoardProgress() && <BoardsPlate /> : <CollectionSection />}
        </UiEntity>
      )}
      {/* No bar (the rival selector): the buttons alone, where they are in a fight. */}
      {!getHudVisibility().hudBar && getHudVisibility().barButtons && (
        <UiEntity uiTransform={{ width: FIGHT_HUD_WIDTH_PX, height: HUD_PLATE_HEIGHT_PX, positionType: 'relative', position: { top: -CANVAS_MAIN_PADDING_PX } }}>
          {renderBarButtons()}
        </UiEntity>
      )}
    </UiEntity>
  )
}

function isOnBoard(): boolean {
  return screen === 'board' || previousScreen === 'board'
}

function isFighting(): boolean {
  return screen === 'battle' && battleView === 'fight' && currentFight !== null
}

const LANGUAGE_PLACE = 2 // the third button from the bar

// Placed from the left edge of the bar they're drawn in.
function renderBarButtons() {
  return [
    <LanguageButton key="language" place={LANGUAGE_PLACE} />,
    <SoundButton key="sfx" place={1} uvs={sfxMuted ? SFX_OFF_UVS : SFX_ON_UVS} onPress={toggleSfx} />,
    <SoundButton key="music" place={0} uvs={musicMuted ? MUSIC_OFF_UVS : MUSIC_ON_UVS} onPress={toggleMusic} />
  ]
}

// The language button's open list, while the button is up. Its own piece so MemoryMatchUi draws it over the windows.
export function HudLanguageList() {
  if (!getHudVisibility().barButtons) return null
  // In a fight and the rival selector the buttons' parent has no border to push them in, so they sit one further out.
  if (isFighting() || !getHudVisibility().hudBar) return <LanguageList place={LANGUAGE_PLACE} barWidthPx={FIGHT_HUD_WIDTH_PX + 2 * HUD_PANEL_BORDER_PX} />
  // The bar's sections, as Header draws them.
  const widths = isOnBoard()
    ? [HUD_MEMORY_SECTION_WIDTH_PX, HEADER_LEFT_BOX_WIDTH_PX, ...(showingBoardProgress() ? [HUD_BOARDS_PLATE_WIDTH_PX] : [])]
    : [HUD_MEMORY_SECTION_WIDTH_PX, HUD_BATTLE_SECTION_WIDTH_PX, HUD_COLLECTION_SECTION_WIDTH_PX]
  const barWidthPx = widths.reduce((sum, width) => sum + width, 0) + (widths.length - 1) * HUD_DIVIDER_WIDTH_PX + 2 * HUD_PANEL_BORDER_PX
  return <LanguageList place={LANGUAGE_PLACE} barWidthPx={barWidthPx} />
}

// One section of the bar, over the shared plank (no background of its own).
function Plate(props: { width: number; children?: ReactEcs.JSX.ReactNode }) {
  return (
    <UiEntity
      uiTransform={{
        width: props.width,
        height: HUD_PLATE_HEIGHT_PX,
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: { left: HEADER_LEFT_BOX_PADDING_PX, right: HEADER_LEFT_BOX_PADDING_PX }
      }}
    >
      {props.children}
    </UiEntity>
  )
}

// Thin gold line between two sections of the bar.
function Divider() {
  return <UiEntity uiTransform={{ width: HUD_DIVIDER_WIDTH_PX, height: HUD_DIVIDER_HEIGHT_PX, flexShrink: 0 }} uiBackground={{ color: HUD_DIVIDER_COLOR }} />
}

// One stat section: its icon, then its title over its value (in the accent yellow), both left-aligned after the icon. Every section
// uses the same two font sizes, so titles and values line up across the bar; the icon is centred
// on the title + value column.
function StatSection(props: { width: number; icon: ReactEcs.JSX.ReactNode; title: string; value: string }) {
  return (
    <UiEntity uiTransform={{ width: props.width, height: HUD_PLATE_HEIGHT_PX, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
      {props.icon}
      <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', margin: { left: HUD_SECTION_ICON_GAP_PX } }}>
        <GameText text={props.title} fontSize={HUD_SECTION_TITLE_FONT_SIZE_PX} align="left" />
        <GameText text={props.value} fontSize={STAT_FONT_SIZE_PX} color={ACCENT_COLOR} align="left" />
      </UiEntity>
    </UiEntity>
  )
}

function SectionIcon(props: { size?: number; background: UiBackgroundProps }) {
  const size = props.size ?? STAT_ICON_SIZE_PX
  return <UiEntity uiTransform={{ width: size, height: size, flexShrink: 0 }} uiBackground={props.background} />
}

// This week's Memory score (the Memory leaderboard's), counted up as boards are won.
function MemorySection() {
  return (
    <StatSection
      width={HUD_MEMORY_SECTION_WIDTH_PX}
      icon={<SectionIcon background={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: MEMORY_ICON_UVS }} />}
      title={t('common.memory')}
      value={DEBUG_SCORE_OVERRIDE ? '99.999' : `${getShownScore()}`}
    />
  )
}

// The player's Battle stars (the ones their rank comes from).
function BattleSection() {
  return (
    <StatSection
      width={HUD_BATTLE_SECTION_WIDTH_PX}
      icon={<SectionIcon background={{ textureMode: 'stretch', texture: { src: ATLAS_03_IMAGE }, uvs: SWORDS_ICON_UVS }} />}
      title={t('common.battle')}
      value={`${battleStats.stars}`}
    />
  )
}

function TimerPlate() {
  return (
    <Plate width={HEADER_LEFT_BOX_WIDTH_PX}>
      {screen === 'board' ? (
        <UiEntity uiTransform={{ width: '100%', height: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
          <SectionIcon size={HUD_TIMER_ICON_SIZE_PX} background={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: TIMER_ICON_UVS }} />
          <UiEntity uiTransform={{ width: TIMER_BAR_WIDTH_PX, flexShrink: 0, flexDirection: 'column', alignItems: 'center', margin: { left: HUD_SECTION_ICON_GAP_PX } }}>
            {/* Only for the board's own clock: during the monster chase (won) timeRemaining counts the
            chase instead, which has a different length. */}
            {!won && <TimerBar />}
            {/* A box of fixed height, so the number's beat doesn't move the bar. */}
            <UiEntity uiTransform={{ height: STAT_FONT_SIZE_PX * GAME_TEXT_LINE_HEIGHT_EM, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
              <GameText text={`${Math.ceil(timeRemaining)}s`} fontSize={STAT_FONT_SIZE_PX * getTimerScale()} color={getTimerColor()} />
            </UiEntity>
          </UiEntity>
        </UiEntity>
      ) : (
        <GameText
          text={t('hud.paused')}
          fontSize={STAT_FONT_SIZE_PX}
          color={getPausedBlinkColor()}
          uiTransform={{ width: '100%', flexGrow: 1, height: '100%', justifyContent: 'center' }}
          align="right"
        />
      )}
    </Plate>
  )
}

// Time left on the board as a bar over the number, in line with the other sections' titles: full at the start, empty at "Time's up".
// Green, red in the last TIMER_LOW_TIME_THRESHOLD seconds.
function TimerBar() {
  const fraction = GAME_DURATION > 0 ? Math.max(0, Math.min(1, timeRemaining / GAME_DURATION)) : 0
  // Centred in a line as tall as a section title.
  const lineMargin = (HUD_SECTION_TITLE_FONT_SIZE_PX * GAME_TEXT_LINE_HEIGHT_EM - TIMER_BAR_HEIGHT_PX) / 2
  return (
    <UiEntity
      uiTransform={{ width: TIMER_BAR_WIDTH_PX, height: TIMER_BAR_HEIGHT_PX, flexShrink: 0, margin: { top: lineMargin, bottom: lineMargin }, borderRadius: TIMER_BAR_HEIGHT_PX / 2 }}
      uiBackground={{ color: TIMER_BAR_TRACK_COLOR }}
    >
      <UiEntity
        uiTransform={{ width: TIMER_BAR_WIDTH_PX * fraction, height: '100%', borderRadius: TIMER_BAR_HEIGHT_PX / 2 }}
        uiBackground={{ color: timeRemaining > TIMER_LOW_TIME_THRESHOLD ? TIMER_BAR_FILL_COLOR : TIMER_BAR_LOW_COLOR }}
      />
    </UiEntity>
  )
}

// Board 1/2/3 of the current level, under a "Board" label: a dark circle with a green edge per board, filled green
// once that board is on screen (isBoardReached).
function BoardsPlate() {
  return (
    <Plate width={HUD_BOARDS_PLATE_WIDTH_PX}>
      <UiEntity uiTransform={{ width: '100%', height: '100%', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <GameText text={t('hud.board')} fontSize={HUD_SECTION_TITLE_FONT_SIZE_PX} uiTransform={{ margin: { bottom: 2 } }} />
        <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        {[0, 1, 2].map((boardIndex) => (
          <UiEntity
            key={boardIndex}
            uiTransform={{
              width: BOARD_PROGRESS_PIP_SIZE_PX,
              height: BOARD_PROGRESS_PIP_SIZE_PX,
              flexShrink: 0,
              margin: { left: boardIndex === 0 ? 0 : BOARD_PROGRESS_PIP_GAP_PX },
              borderRadius: BOARD_PROGRESS_PIP_SIZE_PX / 2,
              borderWidth: isBoardReached(boardIndex) ? 0 : BOARD_PROGRESS_PIP_EMPTY_BORDER_PX,
              borderColor: BOARD_PROGRESS_PIP_EMPTY_BORDER_COLOR,
              alignItems: 'center',
              justifyContent: 'center'
            }}
            // Explicit transparent color rather than undefined for unreached pips: these keyed
            // entities are reused across renders, and omitting the prop could keep the old art.
            uiBackground={
              isBoardReached(boardIndex)
                ? { textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: BOARD_PROGRESS_PIP_UVS }
                : { color: BOARD_PROGRESS_PIP_EMPTY_COLOR }
            }
          >
            <GameText text={`${boardIndex + 1}`} fontSize={BOARD_PROGRESS_FONT_SIZE} />
          </UiEntity>
        ))}
        </UiEntity>
      </UiEntity>
    </Plate>
  )
}

// Music or sound effects on/off: a circle in the bar's look, 15% shorter than the bar and centred on it, at its
// left, whenever the bar is up. `place` counts from the bar outwards: music (all of it, toggleMusic), then effects.
function SoundButton(props: { key?: string; place: number; uvs: number[]; onPress: () => void }) {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        // Centred on the bar's height (the bar has no top border, so its inside starts at its top).
        position: { right: '100%', top: (HUD_PLATE_HEIGHT_PX - HUD_MUSIC_BUTTON_SIZE_PX) / 2 },
        margin: { right: HUD_PANEL_BORDER_PX + HUD_MUSIC_BUTTON_BAR_GAP_PX + props.place * (HUD_MUSIC_BUTTON_SIZE_PX + HUD_MUSIC_BUTTON_GAP_PX) },
        width: HUD_MUSIC_BUTTON_SIZE_PX,
        height: HUD_MUSIC_BUTTON_SIZE_PX,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: HUD_PANEL_BORDER_PX,
        borderColor: HUD_PANEL_BORDER_COLOR,
        borderRadius: HUD_MUSIC_BUTTON_SIZE_PX / 2
      }}
      uiBackground={{ color: HUD_PANEL_BACKGROUND }}
      onMouseDown={props.onPress}
    >
      <UiEntity
        uiTransform={{ width: HUD_MUSIC_ICON_SIZE_PX, height: HUD_MUSIC_ICON_SIZE_PX, flexShrink: 0 }}
        uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: props.uvs, color: TEXT_IVORY }}
      />
    </UiEntity>
  )
}

// The collection the header shows: the season's featured one.
function getCurrentCollection(): ResolvedCollection {
  return getFeaturedCollection()
}

// The collection: its emblem (the Codex ribbon's), its name as the season's, and "Lv N/total" -
// the level to play next out of the collection's levels.
function CollectionSection() {
  const collection = getCurrentCollection()
  const emblemUvs = COLLECTION_STYLES[collection.id]?.emblemUvs
  const total = collection.end - collection.start + 1
  return (
    <StatSection
      width={HUD_COLLECTION_SECTION_WIDTH_PX}
      icon={emblemUvs && <SectionIcon background={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: emblemUvs }} />}
      title={t('season.name', { collection: collectionName(collection) })}
      value={`${t('level.short', { level: levelInCollection(getNextCheckpoint(collection) - 1) })}/${total}`}
    />
  )
}
