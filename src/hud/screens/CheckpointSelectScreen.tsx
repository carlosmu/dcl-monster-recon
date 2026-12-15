import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import {
  CHECKPOINT_SELECT_COLS,
  SCREEN_SUBTITLE_FONT_SIZE_PX,
  SCREEN_TEXT_COLOR,
  SELECTOR_AVAILABLE_BORDER_COLOR,
  SELECTOR_BADGE_COLOR,
  SELECTOR_BADGE_FONT_SIZE_PX,
  SELECTOR_GRID_MARGIN_TOP_PX,
  SELECTOR_NEXT_BORDER_PX,
  SELECTOR_PROGRESS_HEIGHT_PX,
  getCheckpointSelectLockIconSizePx,
  getCheckpointSelectRowHeightPx
} from '../layout'
import { DEBUG_BORDER_GREEN, DEBUG_BORDER_WHITE, DEBUG_LAYOUT_BORDERS } from '../../debugFlags'
import { ATLAS_02_IMAGE, LOCK_ICON_UVS, getUvsForPrizeQuadrant } from '../atlas'
import {
  closeCheckpointSelect,
  collectedMonsters,
  getNextCheckpoint,
  isCheckpointUnlocked,
  selectorCollectionIndex,
  startCheckpoint,
  stepSelectorCollection
} from '../../game/gameFlow'
import { GameText, TEXT_BROWN } from '../GameText'
import { RESOLVED_COLLECTIONS, ResolvedCollection, levelInCollection } from '../../game/collections'
import { Window } from '../Window'

// The arrows either side of the collection: plain ones, like the fight hand's (FightHand.tsx).
const ARROW_WIDTH_PX = 76
const ARROW_FONT_SIZE_PX = 72

// Levels are 1-based checkpoints; checkpoint N's monster is global slot N - 1.
type LevelState = 'completed' | 'available' | 'locked'

function getLevelState(checkpoint: number): LevelState {
  if (collectedMonsters[checkpoint - 1]) return 'completed'
  return isCheckpointUnlocked(checkpoint) ? 'available' : 'locked'
}

// Level selector, one collection at a time: "<  Insects: 8/20 caught  >", the arrows going round
// them all, then its levels in a grid. A level is completed (its monster caught: the monster's portrait with the
// level number), available (unlocked, monster still missing: the number in a green frame, thicker
// for the next level to play) or locked (a padlock). Each collection's levels unlock in order, from
// its level 1.
export function CheckpointSelectScreen() {
  const collection = RESOLVED_COLLECTIONS[selectorCollectionIndex] ?? RESOLVED_COLLECTIONS[0]
  const total = collection.end - collection.start + 1
  let caught = 0
  for (let slot = collection.start; slot <= collection.end; slot++) if (collectedMonsters[slot]) caught++
  const rows = Math.ceil(total / CHECKPOINT_SELECT_COLS)
  return (
    <Window title="Choose your level" onClose={closeCheckpointSelect} minHeight="80%">
      <UiEntity uiTransform={{ width: '90%', height: SELECTOR_PROGRESS_HEIGHT_PX, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {renderArrow('<', -1)}
        <GameText text={`${collection.name}: ${caught}/${total} caught`} color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} />
        {renderArrow('>', 1)}
      </UiEntity>
      <UiEntity
        uiTransform={{
          width: '90%',
          height: 'auto',
          flexDirection: 'column',
          margin: { top: SELECTOR_GRID_MARGIN_TOP_PX },
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_WHITE
        }}
      >
        {Array.from({ length: rows }, (_, rowIndex) => (
          <UiEntity
            key={`${collection.id}-${rowIndex}`}
            uiTransform={{
              width: '100%',
              height: getCheckpointSelectRowHeightPx(),
              flexDirection: 'row',
              margin: { top: rowIndex === 0 ? 0 : 6 },
              borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
              borderColor: DEBUG_BORDER_GREEN
            }}
          >
            {Array.from({ length: CHECKPOINT_SELECT_COLS }, (_, colIndex) => {
              const indexInCollection = rowIndex * CHECKPOINT_SELECT_COLS + colIndex
              const checkpoint = collection.start + indexInCollection + 1
              return indexInCollection < total ? (
                renderLevelCell(collection, checkpoint)
              ) : (
                <UiEntity key={checkpoint} uiTransform={{ width: `${100 / CHECKPOINT_SELECT_COLS}%`, height: '100%' }} />
              )
            })}
          </UiEntity>
        ))}
      </UiEntity>
    </Window>
  )
}

function renderArrow(label: string, delta: number) {
  return (
    <UiEntity
      key={label}
      uiTransform={{ width: ARROW_WIDTH_PX, height: '100%', flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}
      onMouseDown={() => stepSelectorCollection(delta)}
    >
      <GameText text={label} color={TEXT_BROWN} fontSize={ARROW_FONT_SIZE_PX} />
    </UiEntity>
  )
}

// A plain render function rather than a component: component props here can't carry a `key`.
function renderLevelCell(collection: ResolvedCollection, checkpoint: number) {
  const state = getLevelState(checkpoint)
  const isNext = state === 'available' && checkpoint === getNextCheckpoint(collection)
  const lockSize = getCheckpointSelectLockIconSizePx()
  const portraitHeight = getCheckpointSelectRowHeightPx() * 0.9
  return (
    <UiEntity
      key={checkpoint}
      uiTransform={{
        width: `${100 / CHECKPOINT_SELECT_COLS}%`,
        minWidth: `${100 / CHECKPOINT_SELECT_COLS}%`,
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: isNext ? SELECTOR_NEXT_BORDER_PX : 2,
        borderColor: state === 'available' ? SELECTOR_AVAILABLE_BORDER_COLOR : SCREEN_TEXT_COLOR,
        borderRadius: 10,
        margin: 3
      }}
      onMouseDown={state === 'locked' ? undefined : () => startCheckpoint(checkpoint)}
    >
      {state === 'completed' && (
        <UiEntity
          uiTransform={{ width: portraitHeight * (collection.prizeGridRows / collection.prizeGridCols), height: portraitHeight, flexShrink: 0 }}
          uiBackground={{
            textureMode: 'stretch',
            texture: { src: collection.prizeImage },
            uvs: getUvsForPrizeQuadrant(checkpoint - 1 - collection.start, collection.prizeGridCols, collection.prizeGridRows)
          }}
        />
      )}
      {state === 'completed' && (
        <UiEntity
          uiTransform={{ positionType: 'absolute', position: { bottom: 2, right: 2 }, padding: { left: 6, right: 6 }, borderRadius: 6 }}
          uiBackground={{ color: SELECTOR_BADGE_COLOR }}
        >
          <GameText text={String(levelInCollection(checkpoint - 1)).padStart(2, '0')} fontSize={SELECTOR_BADGE_FONT_SIZE_PX} />
        </UiEntity>
      )}
      {state === 'available' && (
        <GameText text={String(levelInCollection(checkpoint - 1)).padStart(2, '0')} color={TEXT_BROWN} fontSize={35} />
      )}
      {state === 'locked' && (
        <UiEntity
          uiTransform={{ width: lockSize, height: lockSize }}
          uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: LOCK_ICON_UVS }}
        />
      )}
    </UiEntity>
  )
}
