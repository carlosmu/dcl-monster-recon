import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { DEBUG_BORDER_RED, DEBUG_LAYOUT_BORDERS, DEBUG_SCORE_OVERRIDE } from '../../debugFlags'
import {
  BOARD_PROGRESS_FONT_SIZE,
  BOARD_PROGRESS_PIP_EMPTY_COLOR,
  BOARD_PROGRESS_PIP_GAP_PX,
  BOARD_PROGRESS_PIP_SIZE_PX,
  CLOSE_BUTTON_SIZE_PX,
  HEADER_LEFT_BOX_PADDING_PX,
  HEADER_LEFT_BOX_WIDTH_PX,
  HUD_BOARDS_LABEL_FONT_SIZE_PX,
  HUD_BOARDS_PLATE_WIDTH_PX,
  HUD_MUSIC_BUTTON_GAP_PX,
  HUD_COLLECTION_BADGE_WIDTH_PX,
  HUD_COLLECTION_ICON_SIZE_PX,
  HUD_COLLECTION_NAME_FONT_SIZE_PX,
  HUD_LEVEL_FONT_SIZE_PX,
  HUD_LEVEL_PILL_HEIGHT_PX,
  HUD_LEVEL_PILL_WIDTH_PX,
  HUD_PLATE_HEIGHT_PX,
  HUD_PROGRESS_ICON_SIZE_PX,
  STAT_FONT_SIZE_PX,
  STAT_ICON_SIZE_PX,
  TIMER_BAR_FILL_COLOR,
  TIMER_BAR_GAP_PX,
  TIMER_BAR_HEIGHT_PX,
  TIMER_BAR_LOW_COLOR,
  TIMER_BAR_TRACK_COLOR,
  TIMER_LOW_TIME_THRESHOLD
} from '../layout'
import {
  ATLAS_02_IMAGE,
  BACK_IMAGE,
  BOARD_PROGRESS_PIP_UVS,
  COLLECT_BUTTON_UVS,
  HUD_BG_IMAGE,
  HUD_BG_SLICES,
  LOCKED_PRIZE_TINT,
  MUSIC_OFF_UVS,
  MUSIC_ON_UVS,
  SCORE_ICON_UVS,
  TIMER_ICON_UVS,
  getUvsForPrizeQuadrant
} from '../atlas'
import { GameText } from '../GameText'
import { GAME_DURATION, collectedMonsters, getNextCheckpoint, previousScreen, screen, timeRemaining, toggleMusic, won } from '../../game/gameFlow'
import { musicMuted } from '../../game/audio'
import { ResolvedCollection, getFeaturedCollection, levelInCollection } from '../../game/collections'
import { getPausedBlinkColor, getShownScore, getTimerColor, getTimerScale, isBoardReached, showingBoardProgress } from '../anim'
import { getHudVisibility } from '../visibility'
import { battleView, currentFight } from '../../game/battle'
import { FightHud } from './FightHud'

// Top HUD bar, centred at the top of the column: one wooden plank (hud_bg.png, nine-sliced) behind
// its sections, side by side.
// Exploring: score | collection badge | collection progress.
// On a board (or with a board paused behind a window): score | timer | boards 1-2-3.
// The music toggle sits to the left of the bar in both modes.
// During a fight the bar gives way to the fight HUD (FightHud): both players and their cards.
export function Header() {
  const onBoard = screen === 'board' || previousScreen === 'board'
  const fighting = screen === 'battle' && battleView === 'fight' && currentFight !== null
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
      {/* The plates; the music toggle hangs off its left edge so the plates stay centred. When the
      bar is hidden (visibility.ts) the row keeps its height, so the column below doesn't jump. */}
      {fighting && <FightHud />}
      {!fighting && getHudVisibility().hudBar && (
        <UiEntity
          uiTransform={{ height: HUD_PLATE_HEIGHT_PX, flexDirection: 'row', alignItems: 'center' }}
          uiBackground={{ textureMode: 'nine-slices', texture: { src: HUD_BG_IMAGE }, textureSlices: HUD_BG_SLICES }}
        >
          <MusicButton />
          <ScorePlate />
          {onBoard ? <TimerPlate /> : <CollectionBadge />}
          {onBoard ? showingBoardProgress() && <BoardsPlate /> : <ProgressPlate />}
        </UiEntity>
      )}
    </UiEntity>
  )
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

function ScorePlate() {
  return (
    <Plate width={HEADER_LEFT_BOX_WIDTH_PX}>
      <UiEntity uiTransform={{ width: STAT_ICON_SIZE_PX, height: STAT_ICON_SIZE_PX, flexShrink: 0 }} uiBackground={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: SCORE_ICON_UVS }} />
      <UiEntity uiTransform={{ flexGrow: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
        <GameText text={DEBUG_SCORE_OVERRIDE ? '99.999' : `${getShownScore()}`} fontSize={STAT_FONT_SIZE_PX} color={Color4.White()} />
      </UiEntity>
    </Plate>
  )
}

function TimerPlate() {
  return (
    <Plate width={HEADER_LEFT_BOX_WIDTH_PX}>
      {screen === 'board' ? (
        <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexGrow: 1, height: '100%' }}>
          <UiEntity uiTransform={{ width: '100%', height: STAT_ICON_SIZE_PX, flexDirection: 'row', alignItems: 'center' }}>
            <UiEntity uiTransform={{ width: STAT_ICON_SIZE_PX, height: STAT_ICON_SIZE_PX, flexShrink: 0 }} uiBackground={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: TIMER_ICON_UVS }} />
            <UiEntity uiTransform={{ flexGrow: 1, height: '100%', justifyContent: 'center', alignItems: 'center' }}>
              <GameText text={`${Math.ceil(timeRemaining)}s`} fontSize={STAT_FONT_SIZE_PX * getTimerScale()} color={getTimerColor()} />
            </UiEntity>
          </UiEntity>
          {/* Only for the board's own clock: during the monster chase (won) timeRemaining counts the
          chase instead, which has a different length. */}
          {!won && <TimerBar />}
        </UiEntity>
      ) : (
        <GameText
          text="Paused"
          fontSize={STAT_FONT_SIZE_PX}
          color={getPausedBlinkColor()}
          uiTransform={{ width: '100%', flexGrow: 1, height: '100%', justifyContent: 'center' }}
          align="right"
        />
      )}
    </Plate>
  )
}

// Time left on the board as a bar under the number: full at the start, empty at "Time's up".
// Green, red in the last TIMER_LOW_TIME_THRESHOLD seconds. Widths are px off the plate's inner width.
function TimerBar() {
  const trackWidth = HEADER_LEFT_BOX_WIDTH_PX - 2 * HEADER_LEFT_BOX_PADDING_PX
  const fraction = GAME_DURATION > 0 ? Math.max(0, Math.min(1, timeRemaining / GAME_DURATION)) : 0
  return (
    <UiEntity
      uiTransform={{ width: trackWidth, height: TIMER_BAR_HEIGHT_PX, flexShrink: 0, margin: { top: TIMER_BAR_GAP_PX }, borderRadius: TIMER_BAR_HEIGHT_PX / 2 }}
      uiBackground={{ color: TIMER_BAR_TRACK_COLOR }}
    >
      <UiEntity
        uiTransform={{ width: trackWidth * fraction, height: '100%', borderRadius: TIMER_BAR_HEIGHT_PX / 2 }}
        uiBackground={{ color: timeRemaining > TIMER_LOW_TIME_THRESHOLD ? TIMER_BAR_FILL_COLOR : TIMER_BAR_LOW_COLOR }}
      />
    </UiEntity>
  )
}

// Board 1/2/3 of the current level, under a "Board" label: a dark circle per board, filled green
// once that board is on screen (isBoardReached).
function BoardsPlate() {
  return (
    <Plate width={HUD_BOARDS_PLATE_WIDTH_PX}>
      <UiEntity uiTransform={{ width: '100%', height: '100%', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <GameText text="Board" fontSize={HUD_BOARDS_LABEL_FONT_SIZE_PX} uiTransform={{ margin: { bottom: 2 } }} />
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

// Music on/off, at the left of the bar, whenever the bar is up: it silences the ambient music as
// well as the board music (toggleMusic), so it isn't tied to the board any more.
function MusicButton() {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { right: '100%', top: (HUD_PLATE_HEIGHT_PX - CLOSE_BUTTON_SIZE_PX) / 2 },
        margin: { right: HUD_MUSIC_BUTTON_GAP_PX },
        width: CLOSE_BUTTON_SIZE_PX,
        height: CLOSE_BUTTON_SIZE_PX
      }}
      uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: musicMuted ? MUSIC_OFF_UVS : MUSIC_ON_UVS }}
      onMouseDown={() => toggleMusic()}
    />
  )
}

// The collection the header shows: the season's featured one.
function getCurrentCollection(): ResolvedCollection {
  return getFeaturedCollection()
}

// Collection badge: its icon, its name, and a green "Level N" pill for the level to play next.
// PLACEHOLDER: the icon is the collection's first monster until there's a collection emblem.
function CollectionBadge() {
  const collection = getCurrentCollection()
  return (
    <Plate width={HUD_COLLECTION_BADGE_WIDTH_PX}>
      <UiEntity
        uiTransform={{ width: HUD_COLLECTION_ICON_SIZE_PX, height: HUD_COLLECTION_ICON_SIZE_PX * (collection.prizeGridCols / collection.prizeGridRows), flexShrink: 0 }}
        uiBackground={{ textureMode: 'stretch', texture: { src: collection.prizeImage }, uvs: getUvsForPrizeQuadrant(0, collection.prizeGridCols, collection.prizeGridRows) }}
      />
      <UiEntity uiTransform={{ flexGrow: 1, height: '100%', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <GameText text={collection.name} fontSize={HUD_COLLECTION_NAME_FONT_SIZE_PX} />
        <UiEntity
          uiTransform={{ width: HUD_LEVEL_PILL_WIDTH_PX, height: HUD_LEVEL_PILL_HEIGHT_PX, margin: { top: 4 }, alignItems: 'center', justifyContent: 'center' }}
          uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: COLLECT_BUTTON_UVS }}
        >
          <GameText text={`Level ${levelInCollection(getNextCheckpoint(collection) - 1)}`} fontSize={HUD_LEVEL_FONT_SIZE_PX} />
        </UiEntity>
      </UiEntity>
    </Plate>
  )
}

// Monsters caught in the current collection, out of its total. The icon is the next monster still
// missing, as a silhouette (the Codex's "not collected" art); once the set is complete, its last one.
function ProgressPlate() {
  const collection = getCurrentCollection()
  let caught = 0
  let nextMissing: number | null = null
  for (let slot = collection.start; slot <= collection.end; slot++) {
    if (collectedMonsters[slot]) caught++
    else if (nextMissing === null) nextMissing = slot
  }
  const total = collection.end - collection.start + 1
  const iconSlot = nextMissing ?? collection.end
  return (
    <Plate width={HEADER_LEFT_BOX_WIDTH_PX}>
      <UiEntity
        uiTransform={{ width: HUD_PROGRESS_ICON_SIZE_PX, height: HUD_PROGRESS_ICON_SIZE_PX * (collection.prizeGridCols / collection.prizeGridRows), flexShrink: 0 }}
        uiBackground={{
          textureMode: 'stretch',
          texture: { src: collection.prizeImage },
          color: nextMissing === null ? undefined : LOCKED_PRIZE_TINT,
          uvs: getUvsForPrizeQuadrant(iconSlot - collection.start, collection.prizeGridCols, collection.prizeGridRows)
        }}
      />
      <UiEntity uiTransform={{ flexGrow: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
        <GameText text={`${caught}/${total}`} fontSize={STAT_FONT_SIZE_PX} />
      </UiEntity>
    </Plate>
  )
}
