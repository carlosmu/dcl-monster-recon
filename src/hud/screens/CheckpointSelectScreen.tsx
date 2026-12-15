import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import { ACCENT_COLOR, CTA_BORDER_COLOR, CTA_BORDER_PX, CTA_COLOR, getCanvasMainWidthPx, getFramePaddingPx } from '../layout'
import {
  ATLAS_02_IMAGE,
  ATLAS_03_IMAGE,
  LOCKED_PRIZE_TINT,
  LOCK_ICON_UVS,
  SELECTOR_ARROW_LEFT_UVS,
  SELECTOR_ARROW_RIGHT_UVS,
  SELECTOR_CHECK_UVS,
  SELECTOR_PLAY_UVS,
  WEEKLY_REWARDS_CHAMPION_ICON_UVS,
  WEEKLY_REWARDS_EARLY_ICON_UVS,
  getUvsForPrizeQuadrant
} from '../atlas'
import { CODEX_LINE, COLLECTION_STYLES, PORTRAIT_ASPECT } from '../codex/codexStyle'
import {
  closeCheckpointSelect,
  collectedMonsters,
  getNextCheckpoint,
  isCheckpointUnlocked,
  selectCheckpoint,
  selectorCheckpoint,
  selectorCollectionIndex,
  startCheckpoint,
  stepSelectorCollection
} from '../../game/gameFlow'
import { GameText, TEXT_BROWN, TEXT_IVORY, textIvory } from '../GameText'
import { RESOLVED_COLLECTIONS, ResolvedCollection, getFeaturedCollection, getPublishedCollectionCount, levelInCollection } from '../../game/collections'
import { getMonsterCaptures } from '../../game/monsters'
import { MAX_POWER, monsterPower } from '../../shared/combat'
import { Window, getTitlePlankOverlapPx, renderTitlePlank } from '../Window'
import { t, collectionName } from '../../i18n'

const COLS = 5

// The wooden cards and pale boxes, shared with My Defense (BattleScreen.tsx).
export const WOOD = Color4.fromHexString('#4A2810')
export const WOOD_EDGE = Color4.fromHexString('#8A5424')
export const PARCHMENT = Color4.fromHexString('#F0D3A0')
export const CELL_BACKGROUND = Color4.fromHexString('#fff6e080')
const CELL_LOCKED_BACKGROUND = Color4.fromHexString('#2c180b66')
const SIDE_CARD_SHADE = Color4.fromHexString('#2c180b80')

// On mobile everything has to fit the 486px of height inside the frame.
function getSizes() {
  return isMobile()
    ? { gap: 5, row: 98, card: 290, sideCard: 132, name: 26, sideName: 18, arrow: 44, stats: 32, statsFont: 20, cell: 61, cellGap: 5, number: 26, badge: 24, play: 62, playWidth: 390, playFont: 28, hintFont: 16 }
    : { gap: 14, row: 152, card: 340, sideCard: 150, name: 32, sideName: 22, arrow: 52, stats: 44, statsFont: 25, cell: 96, cellGap: 8, number: 30, badge: 30, play: 88, playWidth: 460, playFont: 38, hintFont: 21 }
}
type Sizes = ReturnType<typeof getSizes>

// Level selector, one collection at a time: its card in the middle with the ones before and after it
// dimmed at its sides, how far the player is in it, its levels, and the play button for the level
// picked (tapping a level only picks it). It opens on the next level to play.
export function CheckpointSelectScreen() {
  const sizes = getSizes()
  const collection = RESOLVED_COLLECTIONS[selectorCollectionIndex] ?? RESOLVED_COLLECTIONS[0]
  const selected = selectorCheckpoint ?? getNextCheckpoint(collection)
  const rows = Math.ceil(collection.size / COLS)
  return (
    <Window onClose={closeCheckpointSelect} minHeight="80%">
      {renderTitlePlank(t('levels.title'), COLLECTION_STYLES[getFeaturedCollection().id]?.emblemUvs, undefined, undefined, ATLAS_02_IMAGE)}
      {renderCollections(collection, sizes)}
      {renderStats(collection, sizes)}
      {Array.from({ length: rows }, (_, row) => (
        <UiEntity
          key={`${collection.id}-${row}`}
          uiTransform={{ width: '100%', height: sizes.cell, flexShrink: 0, flexDirection: 'row', margin: { top: row === 0 ? sizes.gap : sizes.cellGap } }}
        >
          {Array.from({ length: Math.min(COLS, collection.size - row * COLS) }, (_, col) =>
            renderLevel(collection, collection.start + row * COLS + col + 1, col, selected, sizes)
          )}
        </UiEntity>
      ))}
      {renderPlayButton(selected, sizes)}
    </Window>
  )
}

export function renderIcon(src: string, uvs: number[], size: number) {
  return <UiEntity uiTransform={{ width: size, height: size, flexShrink: 0 }} uiBackground={{ textureMode: 'stretch', texture: { src }, uvs }} />
}

// "<  [previous]  [ the one shown ]  [next]  >". They go round once there are three; with fewer, the
// same one would show at both sides, so the first has nothing before it and the last a "Coming soon" card.
function renderCollections(collection: ResolvedCollection, sizes: Sizes) {
  const count = getPublishedCollectionCount()
  const neighbour = (delta: -1 | 1): ResolvedCollection | undefined => {
    const index = selectorCollectionIndex + delta
    return count >= 3 ? RESOLVED_COLLECTIONS[(index + count) % count] : index < count ? RESOLVED_COLLECTIONS[index] : undefined
  }
  const previous = neighbour(-1)
  const next = neighbour(1)
  return (
    <UiEntity
      key="collections"
      uiTransform={{ width: '100%', height: sizes.row, flexShrink: 0, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', margin: { top: getTitlePlankOverlapPx() } }}
    >
      {renderCollectionArrow(-1, previous !== undefined, sizes)}
      {renderSideCard(-1, previous, sizes)}
      {renderCollectionCard(collection, false, sizes)}
      {next !== undefined ? renderSideCard(1, next, sizes) : renderComingSoonCard(sizes)}
      {renderCollectionArrow(1, next !== undefined, sizes)}
    </UiEntity>
  )
}

function renderCollectionArrow(direction: -1 | 1, show: boolean, sizes: Sizes) {
  return (
    <UiEntity
      key={`arrow-${direction}`}
      uiTransform={{ width: sizes.arrow, height: getSideCardHeight(sizes), flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}
      onMouseDown={show ? () => stepSelectorCollection(direction) : undefined}
    >
      {show && renderIcon(ATLAS_03_IMAGE, direction < 0 ? SELECTOR_ARROW_LEFT_UVS : SELECTOR_ARROW_RIGHT_UVS, sizes.arrow)}
    </UiEntity>
  )
}

function getSideCardHeight(sizes: Sizes): number {
  return sizes.row * 0.74
}

// A neighbouring collection, under a shade; tapping it goes to it. No collection: an empty space.
function renderSideCard(direction: -1 | 1, collection: ResolvedCollection | undefined, sizes: Sizes) {
  return (
    <UiEntity
      key={`side-${direction}`}
      uiTransform={{ width: sizes.sideCard, height: getSideCardHeight(sizes), flexShrink: 0 }}
      onMouseDown={collection && (() => stepSelectorCollection(direction))}
    >
      {collection && renderCollectionCard(collection, true, sizes)}
    </UiEntity>
  )
}

// After the last collection: a side card with a "?" for its monsters, which can't be tapped.
function renderComingSoonCard(sizes: Sizes) {
  const width = sizes.sideCard
  const height = getSideCardHeight(sizes)
  const plaqueHeight = sizes.sideName * 1.3
  return (
    <UiEntity
      key="coming-soon"
      uiTransform={{ width, height, flexShrink: 0, borderRadius: 10, borderWidth: 3, borderColor: WOOD_EDGE }}
      uiBackground={{ color: WOOD }}
    >
      <UiEntity
        key="unknown"
        uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: width - 6, height: height - 6 - plaqueHeight, alignItems: 'center', justifyContent: 'center' }}
      >
        <GameText text="?" color={textIvory(0.6)} fontSize={height * 0.5} />
      </UiEntity>
      <UiEntity
        key="plaque"
        uiTransform={{
          positionType: 'absolute',
          position: { bottom: 3, left: width * 0.04 },
          width: width * 0.92 - 6,
          height: plaqueHeight,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 6,
          borderWidth: 2,
          borderColor: WOOD_EDGE
        }}
        uiBackground={{ color: PARCHMENT }}
      >
        <GameText text={t('levels.comingSoon')} color={TEXT_BROWN} fontSize={sizes.sideName} />
      </UiEntity>
      <UiEntity
        key="shade"
        uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width, height, borderRadius: 10 }}
        uiBackground={{ color: SIDE_CARD_SHADE }}
      />
    </UiEntity>
  )
}

// A wooden card with the collection's first monsters (three, two on a side card) standing behind a
// plaque with its name.
function renderCollectionCard(collection: ResolvedCollection, side: boolean, sizes: Sizes) {
  const width = side ? sizes.sideCard : sizes.card
  const height = side ? getSideCardHeight(sizes) : sizes.row * 0.88
  const fontSize = side ? sizes.sideName : sizes.name
  const plaqueHeight = fontSize * 1.3
  const monsterHeight = side ? height * 0.78 : sizes.row * 0.82
  const monsterWidth = monsterHeight * PORTRAIT_ASPECT
  // Slots from the collection's start and where each stands; the last one is drawn in front.
  const monsters = side ? [{ index: 0, x: -0.46 }, { index: 1, x: 0.46 }] : [{ index: 0, x: -0.96 }, { index: 2, x: 0.96 }, { index: 1, x: 0 }]
  const radius = side ? 10 : 14
  return (
    <UiEntity
      key={`card-${collection.id}`}
      uiTransform={{ width, height, flexShrink: 0, borderRadius: radius, borderWidth: side ? 3 : 4, borderColor: side ? WOOD_EDGE : ACCENT_COLOR }}
      uiBackground={{ color: WOOD }}
    >
      {monsters.map(({ index, x }) => (
        <UiEntity
          key={`monster-${index}`}
          uiTransform={{
            positionType: 'absolute',
            position: { bottom: plaqueHeight * 0.75, left: width / 2 + x * monsterWidth - monsterWidth / 2 },
            width: monsterWidth,
            height: monsterHeight
          }}
          uiBackground={{ textureMode: 'stretch', texture: { src: collection.prizeImage }, uvs: getUvsForPrizeQuadrant(index, collection.prizeGridCols, collection.prizeGridRows) }}
        />
      ))}
      <UiEntity
        key="plaque"
        uiTransform={{
          positionType: 'absolute',
          position: { bottom: side ? 3 : 5, left: width * 0.08 },
          width: width * 0.84,
          height: plaqueHeight,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 6,
          borderWidth: 2,
          borderColor: WOOD_EDGE
        }}
        uiBackground={{ color: PARCHMENT }}
      >
        <GameText text={collectionName(collection)} color={TEXT_BROWN} fontSize={fontSize} />
      </UiEntity>
      {side && (
        <UiEntity
          key="shade"
          uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width, height, borderRadius: radius }}
          uiBackground={{ color: SIDE_CARD_SHADE }}
        />
      )}
    </UiEntity>
  )
}

// "Monsters caught 8/20 | Total power 23/200": what's left to catch, and to replay for.
function renderStats(collection: ResolvedCollection, sizes: Sizes) {
  let caught = 0
  let power = 0
  for (let slot = collection.start; slot <= collection.end; slot++) {
    if (collectedMonsters[slot]) caught++
    power += monsterPower(getMonsterCaptures(slot))
  }
  return (
    <UiEntity
      key="stats"
      uiTransform={{ width: '100%', height: sizes.stats, flexShrink: 0, flexDirection: 'row', alignItems: 'center', margin: { top: sizes.gap }, borderRadius: 10, borderWidth: 2, borderColor: CODEX_LINE }}
      uiBackground={{ color: CELL_BACKGROUND }}
    >
      {renderStat(t('levels.caught'), `${caught}/${collection.size}`, WEEKLY_REWARDS_CHAMPION_ICON_UVS, sizes)}
      <UiEntity key="divider" uiTransform={{ width: 2, height: '60%', flexShrink: 0 }} uiBackground={{ color: CODEX_LINE }} />
      {renderStat(t('levels.totalPower'), `${power}/${collection.size * MAX_POWER}`, WEEKLY_REWARDS_EARLY_ICON_UVS, sizes)}
    </UiEntity>
  )
}

function renderStat(label: string, value: string, iconUvs: number[], sizes: Sizes) {
  return (
    <UiEntity key={label} uiTransform={{ width: 0, flexGrow: 1, height: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
      {renderIcon(ATLAS_02_IMAGE, iconUvs, sizes.statsFont * 1.3)}
      <GameText text={label} color={TEXT_BROWN} fontSize={sizes.statsFont * 0.9} uiTransform={{ margin: { left: 8, right: 10 } }} />
      <GameText text={value} color={TEXT_BROWN} fontSize={sizes.statsFont * 1.15} />
    </UiEntity>
  )
}

// A level: its number, its monster (a silhouette until it's caught) and, at the corner, a check once
// it's caught or a padlock while it's locked. The one picked is amber, like the play button. Levels
// unlock in order, from the collection's first.
// A plain render function rather than a component: component props here can't carry a `key`.
function renderLevel(collection: ResolvedCollection, checkpoint: number, col: number, selected: number, sizes: Sizes) {
  const caught = collectedMonsters[checkpoint - 1]
  const locked = !caught && !isCheckpointUnlocked(checkpoint)
  const isSelected = checkpoint === selected
  const width = (getCanvasMainWidthPx() - 2 * getFramePaddingPx() - (COLS - 1) * sizes.cellGap) / COLS
  const portraitHeight = sizes.cell - 10
  return (
    <UiEntity
      key={checkpoint}
      uiTransform={{
        width,
        height: '100%',
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        margin: { left: col === 0 ? 0 : sizes.cellGap },
        padding: { left: 6 },
        borderRadius: 12,
        borderWidth: 3,
        borderColor: isSelected ? CTA_BORDER_COLOR : CODEX_LINE
      }}
      uiBackground={{ color: isSelected ? CTA_COLOR : locked ? CELL_LOCKED_BACKGROUND : CELL_BACKGROUND }}
      onMouseDown={locked ? undefined : () => selectCheckpoint(checkpoint)}
    >
      <GameText text={String(levelInCollection(checkpoint - 1)).padStart(2, '0')} color={locked ? TEXT_IVORY : TEXT_BROWN} fontSize={sizes.number} />
      <UiEntity
        key="portrait"
        uiTransform={{ width: portraitHeight * PORTRAIT_ASPECT, height: portraitHeight, flexShrink: 0, margin: { left: 6 } }}
        uiBackground={{
          textureMode: 'stretch',
          texture: { src: collection.prizeImage },
          color: caught ? undefined : LOCKED_PRIZE_TINT,
          uvs: getUvsForPrizeQuadrant(checkpoint - 1 - collection.start, collection.prizeGridCols, collection.prizeGridRows)
        }}
      />
      {(caught || locked) && (
        <UiEntity key="badge" uiTransform={{ positionType: 'absolute', position: { right: 3, bottom: 3 }, width: sizes.badge, height: sizes.badge }}>
          {caught ? renderIcon(ATLAS_03_IMAGE, SELECTOR_CHECK_UVS, sizes.badge) : renderIcon(ATLAS_02_IMAGE, LOCK_ICON_UVS, sizes.badge)}
        </UiEntity>
      )}
    </UiEntity>
  )
}

// Plays the level picked, and says what for.
function renderPlayButton(selected: number, sizes: Sizes) {
  const power = monsterPower(getMonsterCaptures(selected - 1))
  const hint = !collectedMonsters[selected - 1] ? t('levels.catchNew') : power < MAX_POWER ? t('levels.replayPower', { power, max: MAX_POWER }) : t('levels.replayPoints')
  return (
    <UiEntity
      key="play"
      uiTransform={{
        width: sizes.playWidth,
        height: sizes.play,
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        margin: { top: sizes.gap },
        borderRadius: sizes.play / 4,
        borderWidth: CTA_BORDER_PX,
        borderColor: CTA_BORDER_COLOR
      }}
      uiBackground={{ color: CTA_COLOR }}
      onMouseDown={() => startCheckpoint(selected)}
    >
      {renderIcon(ATLAS_03_IMAGE, SELECTOR_PLAY_UVS, sizes.playFont * 1.3)}
      <UiEntity key="text" uiTransform={{ flexDirection: 'column', alignItems: 'center' }}>
        <GameText text={t('level.play', { level: levelInCollection(selected - 1) })} color={TEXT_BROWN} fontSize={sizes.playFont} />
        <GameText text={hint} color={TEXT_BROWN} fontSize={sizes.hintFont} />
      </UiEntity>
    </UiEntity>
  )
}
