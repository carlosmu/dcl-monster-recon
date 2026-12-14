import checkpointsData from '../checkpoints.json'
import type { MonsterType } from '../shared/combat'
import { featuredCollectionId, isCollectionPublished } from '../shared/seasons'

// A "collection" is one full monster set: its own memory-match card art, its own prize sprite
// sheet, and its own rarity breakdown. To add a future collection, append a new entry here (with
// its own images and rarity counts) and append its checkpoints to checkpoints.json — existing
// collections' slot ranges, images, and any persisted player progress keyed off them are untouched.
export interface RarityDef {
  label: string
  count: number
}

export interface CollectionConfig {
  id: string
  name: string // shown in the HUD's collection badge and the board title
  cardImage: string // memory-match card faces (square grid)
  cardGrid: number
  prizeImage: string // monster prize sprites
  // Same grid/coordinates as prizeImage, pre-rendered black at low opacity - used instead of
  // prizeImage + a runtime black tint for locked slots, since uiBackground.color tinting isn't
  // honored on mobile.
  prizeImageLocked: string
  prizeGridCols: number
  prizeGridRows: number
  rarities: RarityDef[] // Common, Rare, Exotic, Epic, in that order
}

export const COLLECTIONS: CollectionConfig[] = [
  {
    id: 'prizes_01',
    name: 'Vegetables',
    cardImage: 'assets/images/cards_01.png',
    cardGrid: 5,
    prizeImage: 'assets/images/prizes_01.png',
    prizeImageLocked: 'assets/images/prizes_01_not_collected.png',
    prizeGridCols: 5,
    prizeGridRows: 4,
    rarities: [
      { label: 'Common', count: 8 },
      { label: 'Rare', count: 6 },
      { label: 'Exotic', count: 4 },
      { label: 'Epic', count: 2 }
    ]
  },
  {
    id: 'prizes_02',
    name: 'Insects',
    cardImage: 'assets/images/cards_02.png',
    cardGrid: 5,
    prizeImage: 'assets/images/prizes_02.png',
    prizeImageLocked: 'assets/images/prizes_02_not_collected.png',
    prizeGridCols: 5,
    prizeGridRows: 4,
    rarities: [
      { label: 'Common', count: 8 },
      { label: 'Rare', count: 6 },
      { label: 'Exotic', count: 4 },
      { label: 'Epic', count: 2 }
    ]
  }
]

export interface ResolvedRarity extends RarityDef {
  collection: ResolvedCollection
  start: number // global 0-based checkpoint/slot index, inclusive
  end: number
  rowSize: number
}

export interface ResolvedCollection extends CollectionConfig {
  rarities: ResolvedRarity[]
  start: number // global 0-based checkpoint/slot index this collection starts at, inclusive
  end: number
}

// Assigns each collection (and each rarity within it) a contiguous slice of the global 0-based
// checkpoint/slot range, in COLLECTIONS order. A new collection appended at the end just continues
// the numbering — it never renumbers or collides with an earlier collection's slots.
export const RESOLVED_COLLECTIONS: ResolvedCollection[] = (() => {
  let offset = 0
  return COLLECTIONS.map((collection) => {
    const start = offset
    // rarities is filled in below, once `resolved` itself exists, so each rarity can reference it.
    const resolved: ResolvedCollection = { ...collection, rarities: [], start, end: start }
    resolved.rarities = collection.rarities.map((r) => {
      const rarityStart = offset
      offset += r.count
      return { ...r, collection: resolved, start: rarityStart, end: offset - 1, rowSize: r.count }
    })
    resolved.end = offset - 1
    return resolved
  })
})()

export function getCollectionForSlot(slot: number): ResolvedCollection {
  return RESOLVED_COLLECTIONS.find((c) => slot >= c.start && slot <= c.end) ?? RESOLVED_COLLECTIONS[0]
}

export function getCollectionForCheckpoint(checkpoint: number): ResolvedCollection {
  return getCollectionForSlot(checkpoint - 1)
}

// How many collections are out now (shared/seasons.ts): always the first ones of RESOLVED_COLLECTIONS.
export function getPublishedCollectionCount(): number {
  const now = Date.now()
  return RESOLVED_COLLECTIONS.filter((c) => isCollectionPublished(c.id, now)).length
}

// The season's featured collection, or the last one out before Season 1.
export function getFeaturedCollection(): ResolvedCollection {
  const id = featuredCollectionId(Date.now())
  return RESOLVED_COLLECTIONS.find((c) => c.id === id) ?? RESOLVED_COLLECTIONS[getPublishedCollectionCount() - 1] ?? RESOLVED_COLLECTIONS[0]
}

// A slot's number within its collection, 1-based: each collection's levels run from 1 (its 1st
// monster's level, and that monster's level in fights) to its size.
export function levelInCollection(slot: number): number {
  return slot - getCollectionForSlot(slot).start + 1
}

// A monster's fight type. Types cycle through each collection's monsters in this order (GDD: "fixed
// type, cycling through each collection's monsters"): its 1st monster is Strength, 2nd Instinct,
// 3rd Focus, 4th Strength...
const TYPE_CYCLE: MonsterType[] = ['Strength', 'Instinct', 'Focus']

export function getMonsterType(slot: number): MonsterType {
  return TYPE_CYCLE[(slot - getCollectionForSlot(slot).start) % TYPE_CYCLE.length]
}

export interface BoardConfig {
  cols: number
  rows: number
  duration: number
  flipTimeout: number
  scoreMultiplier: number
}

export interface CheckpointConfig {
  boards: BoardConfig[]
}

// One entry per checkpoint; checkpoint N's monster is global slot N - 1, resolved to a collection
// and local sprite index via getCollectionForCheckpoint()/getCollectionForSlot(). This length must
// equal the sum of every COLLECTIONS[].rarities[].count — when appending a new collection, also
// append that many checkpoints here (new collections are added at the end, never inserted).
export const CHECKPOINTS: CheckpointConfig[] = checkpointsData
export const TOTAL_CHECKPOINTS = CHECKPOINTS.length

// Monster names awarded at each checkpoint (index 0 = checkpoint 1) - used to build the "caught
// the X" notification copy below.
export const MONSTER_NAMES = [
  'Rogue Tomato',
  'Ferocious Carrot',
  'Cursed Onion',
  'Fanged Garlic',
  'Rabid Cabbage',
  'Zombie Zucchini',
  'Furious Bell Pepper',
  'Grouch Potato',
  'Diabolical Eggplant',
  'Watchful Beet',
  'Infernal Corn',
  'Shadowy Mushroom',
  'Tentacle Leek',
  'Broccoli Beast',
  'Lurking Chard',
  'Three-Eyed Ginger',
  'Demonic Chili',
  'Cyclops Artichoke',
  'Multi-Eyed Cauliflower',
  'Halloween Pumpkin',
  'Grumpy Pill Bug',
  'Blazing Woodlouse',
  'Striped Roly-Poly',
  'Golden Sowbug',
  'Spiny Isopod',
  'Raging Ant',
  'Sinister Mantis',
  'Wicked Ladybug',
  'Venomous Wasp',
  'Filthy Fly',
  'Darting Dragonfly',
  'Violet Pincer Beetle',
  'Leaping Grasshopper',
  'Fuzzy Caterpillar',
  'Bloated Tick',
  'Volcanic Rhino Beetle',
  'Phantom Moth',
  'All-Seeing Scarab',
  'Crimson Claw Beetle',
  'Hundred-Eyed Butterfly'
]
