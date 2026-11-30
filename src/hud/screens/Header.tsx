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
  HUD_BOARDS_PLATE_WIDTH_PX,
  HUD_BOARD_BUTTONS_GAP_PX,
  HUD_COLLECTION_BADGE_WIDTH_PX,
  HUD_COLLECTION_ICON_SIZE_PX,
  HUD_COLLECTION_NAME_FONT_SIZE_PX,
  HUD_LEVEL_FONT_SIZE_PX,
  HUD_LEVEL_PILL_HEIGHT_PX,
  HUD_LEVEL_PILL_WIDTH_PX,
  HUD_PLATE_HEIGHT_PX,
  HUD_PROGRESS_ICON_SIZE_PX,
  STAT_FONT_SIZE_PX,
  STAT_ICON_SIZE_PX
} from '../layout'
import {
  ATLAS_02_IMAGE,
  BACK_IMAGE,
  BOARD_PROGRESS_PIP_UVS,
  CLOSE_BUTTON_UVS,
  COLLECT_BUTTON_UVS,
  MUSIC_OFF_UVS,
  MUSIC_ON_UVS,
  SCORE_BACKGROUND_UVS,
  SCORE_ICON_UVS,
  TIMER_ICON_UVS,
  getUvsForPrizeQuadrant
} from '../atlas'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE } from '../../bitmapFont'
import { closeBoard, collectedMonsters, highestUnlockedCheckpoint, previousScreen, screen, timeRemaining, toggleMusic, totalScore } from '../../game/gameFlow'
import { musicMuted } from '../../game/audio'
import { ResolvedCollection, getCollectionForCheckpoint } from '../../game/collections'
import { getPausedBlinkColor, getTimerColor, isBoardReached, isBoardWindowVisible, showingBoardProgress } from '../anim'
import { getHudVisibility } from '../visibility'

// Top HUD bar, centred at the top of the column: wooden plates joined side by side (V2 mockup).
// Exploring: score | collection badge | collection progress.
// On a board (or with a board paused behind a window): score | timer | boards 1-2-3, plus the
// music and close buttons to the right of the bar while the board window is up.
// PLACEHOLDER ART: every plate stretches the score box (atlas_01 C1-F2) until the final sprites land.
export function Header() {
  const onBoard = screen === 'board' || previousScreen === 'board'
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
      {/* The plates; the board buttons hang off its right edge so the plates stay centred. When the
      bar is hidden (visibility.ts) the row keeps its height, so the column below doesn't jump. */}
      {getHudVisibility().hudBar && (
        <UiEntity uiTransform={{ height: HUD_PLATE_HEIGHT_PX, flexDirection: 'row', alignItems: 'center' }}>
          <ScorePlate />
          {onBoard ? <TimerPlate /> : <CollectionBadge />}
          {onBoard ? showingBoardProgress() && <BoardsPlate /> : <ProgressPlate />}
          {isBoardWindowVisible() && <BoardButtons />}
        </UiEntity>
      )}
    </UiEntity>
  )
}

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
      uiBackground={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: SCORE_BACKGROUND_UVS }}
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
        <BitmapText text={DEBUG_SCORE_OVERRIDE ? '99.999' : `${totalScore}`} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={STAT_FONT_SIZE_PX} color={Color4.White()} />
      </UiEntity>
    </Plate>
  )
}

function TimerPlate() {
  return (
    <Plate width={HEADER_LEFT_BOX_WIDTH_PX}>
      {screen === 'board' ? (
        <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexGrow: 1, height: '100%' }}>
          <UiEntity uiTransform={{ width: STAT_ICON_SIZE_PX, height: STAT_ICON_SIZE_PX, flexShrink: 0 }} uiBackground={{ textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: TIMER_ICON_UVS }} />
          <UiEntity uiTransform={{ flexGrow: 1, height: '100%', justifyContent: 'center', alignItems: 'center' }}>
            <BitmapText text={`${Math.ceil(timeRemaining)}s`} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={STAT_FONT_SIZE_PX} color={getTimerColor()} />
          </UiEntity>
        </UiEntity>
      ) : (
        <BitmapText
          text="Paused"
          font={GERM_ONE_FONT}
          image={GERM_ONE_IMAGE}
          fontSize={STAT_FONT_SIZE_PX}
          color={getPausedBlinkColor()}
          uiTransform={{ width: '100%', flexGrow: 1, height: '100%', justifyContent: 'center' }}
          align="right"
        />
      )}
    </Plate>
  )
}

// Board 1/2/3 of the current level: a pip is filled once its board is on screen (isBoardReached).
function BoardsPlate() {
  return (
    <Plate width={HUD_BOARDS_PLATE_WIDTH_PX}>
      <UiEntity uiTransform={{ width: '100%', height: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        {[0, 1, 2].map((boardIndex) => (
          <UiEntity
            key={boardIndex}
            uiTransform={{
              width: BOARD_PROGRESS_PIP_SIZE_PX,
              height: BOARD_PROGRESS_PIP_SIZE_PX,
              flexShrink: 0,
              margin: { left: boardIndex === 0 ? 0 : BOARD_PROGRESS_PIP_GAP_PX },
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
            <BitmapText text={`${boardIndex + 1}`} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={BOARD_PROGRESS_FONT_SIZE} />
          </UiEntity>
        ))}
      </UiEntity>
    </Plate>
  )
}

function BoardButtons() {
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: '100%', top: (HUD_PLATE_HEIGHT_PX - CLOSE_BUTTON_SIZE_PX) / 2 },
        margin: { left: HUD_BOARD_BUTTONS_GAP_PX },
        flexDirection: 'row'
      }}
    >
      <UiEntity
        uiTransform={{ width: CLOSE_BUTTON_SIZE_PX, height: CLOSE_BUTTON_SIZE_PX, flexShrink: 0 }}
        uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: musicMuted ? MUSIC_OFF_UVS : MUSIC_ON_UVS }}
        onMouseDown={() => toggleMusic()}
      />
      <UiEntity
        uiTransform={{ width: CLOSE_BUTTON_SIZE_PX, height: CLOSE_BUTTON_SIZE_PX, flexShrink: 0, margin: { left: HUD_BOARD_BUTTONS_GAP_PX } }}
        uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: CLOSE_BUTTON_UVS }}
        onMouseDown={() => closeBoard()}
      />
    </UiEntity>
  )
}

// The collection the player is on (that of their highest unlocked level).
function getCurrentCollection(): ResolvedCollection {
  return getCollectionForCheckpoint(highestUnlockedCheckpoint)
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
        <BitmapText text={collection.name} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={HUD_COLLECTION_NAME_FONT_SIZE_PX} />
        <UiEntity
          uiTransform={{ width: HUD_LEVEL_PILL_WIDTH_PX, height: HUD_LEVEL_PILL_HEIGHT_PX, margin: { top: 4 }, alignItems: 'center', justifyContent: 'center' }}
          uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: COLLECT_BUTTON_UVS }}
        >
          <BitmapText text={`Level ${highestUnlockedCheckpoint}`} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={HUD_LEVEL_FONT_SIZE_PX} />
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
          texture: { src: nextMissing === null ? collection.prizeImage : collection.prizeImageLocked },
          uvs: getUvsForPrizeQuadrant(iconSlot - collection.start, collection.prizeGridCols, collection.prizeGridRows)
        }}
      />
      <UiEntity uiTransform={{ flexGrow: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
        <BitmapText text={`${caught}/${total}`} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={STAT_FONT_SIZE_PX} />
      </UiEntity>
    </Plate>
  )
}
