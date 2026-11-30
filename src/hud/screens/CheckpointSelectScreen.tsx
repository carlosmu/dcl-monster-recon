import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  CHECKPOINT_SELECT_COLS,
  SCREEN_SUBTITLE_FONT_SIZE_PX,
  SCREEN_TEXT_COLOR,
  SELECTOR_ARROW_FONT_SIZE_PX,
  SELECTOR_ARROW_SIZE_PX,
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
import { ATLAS_02_IMAGE, LOCK_ICON_UVS, SELECTOR_ARROW_UVS, getUvsForPrizeQuadrant } from '../atlas'
import {
  closeCheckpointSelect,
  collectedMonsters,
  highestUnlockedCheckpoint,
  selectorCollectionIndex,
  startCheckpoint,
  stepSelectorCollection
} from '../../game/gameFlow'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE, GERM_ONE_IMAGE_BROWN } from '../../bitmapFont'
import { RESOLVED_COLLECTIONS, ResolvedCollection } from '../../game/collections'
import { Window } from '../Window'

// Levels are 1-based checkpoints; checkpoint N's monster is global slot N - 1.
type LevelState = 'completed' | 'available' | 'locked'

function getLevelState(checkpoint: number): LevelState {
  if (collectedMonsters[checkpoint - 1]) return 'completed'
  return checkpoint <= highestUnlockedCheckpoint ? 'available' : 'locked'
}

// Level selector, one collection at a time: "<  8/20 caught  >" under the collection's name, then
// its levels in a grid. A level is completed (its monster caught: the monster's portrait with the
// level number), available (unlocked, monster still missing: the number in a green frame, thicker
// for the next level to play) or locked (a padlock). Levels still unlock in order.
export function CheckpointSelectScreen() {
  const collection = RESOLVED_COLLECTIONS[selectorCollectionIndex] ?? RESOLVED_COLLECTIONS[0]
  const total = collection.end - collection.start + 1
  let caught = 0
  for (let slot = collection.start; slot <= collection.end; slot++) if (collectedMonsters[slot]) caught++
  const rows = Math.ceil(total / CHECKPOINT_SELECT_COLS)
  return (
    <Window title={collection.name} onClose={closeCheckpointSelect} minHeight="80%">
      <UiEntity uiTransform={{ width: '90%', height: SELECTOR_PROGRESS_HEIGHT_PX, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CollectionArrow direction={-1} />
        <BitmapText text={`${caught}/${total} caught`} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} />
        <CollectionArrow direction={1} />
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

// Steps to the previous/next collection. Absent (an empty box of the same size, so the progress
// line stays centred) when there is no collection that way.
// PLACEHOLDER ART: "<" / ">" on atlas_02's plain purple disc; the bitmap font has no arrow glyphs.
function CollectionArrow(props: { direction: -1 | 1 }) {
  const target = selectorCollectionIndex + props.direction
  const exists = target >= 0 && target < RESOLVED_COLLECTIONS.length
  if (!exists) return <UiEntity uiTransform={{ width: SELECTOR_ARROW_SIZE_PX, height: SELECTOR_ARROW_SIZE_PX, flexShrink: 0 }} />
  return (
    <UiEntity
      uiTransform={{ width: SELECTOR_ARROW_SIZE_PX, height: SELECTOR_ARROW_SIZE_PX, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}
      uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: SELECTOR_ARROW_UVS }}
      onMouseDown={() => stepSelectorCollection(props.direction)}
    >
      <Label
        value={props.direction < 0 ? '<' : '>'}
        fontSize={SELECTOR_ARROW_FONT_SIZE_PX}
        color={Color4.White()}
        textAlign="middle-center"
        uiTransform={{ width: '100%', height: '100%' }}
      />
    </UiEntity>
  )
}

// A plain render function rather than a component: component props here can't carry a `key`.
function renderLevelCell(collection: ResolvedCollection, checkpoint: number) {
  const state = getLevelState(checkpoint)
  const isNext = state === 'available' && checkpoint === highestUnlockedCheckpoint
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
          <BitmapText text={String(checkpoint).padStart(2, '0')} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={SELECTOR_BADGE_FONT_SIZE_PX} />
        </UiEntity>
      )}
      {state === 'available' && (
        <BitmapText text={String(checkpoint).padStart(2, '0')} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE_BROWN} fontSize={35} />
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
