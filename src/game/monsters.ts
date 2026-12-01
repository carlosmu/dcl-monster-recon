import { RESOLVED_COLLECTIONS, getCollectionForSlot, type ResolvedRarity } from './collections'
import { collectionCounts } from './gameFlow'

// Per-monster data for the Codex (and later the team setup and the fight view). A monster is a
// global slot: checkpoint N's monster is slot N - 1.

export type MonsterType = 'Strength' | 'Instinct' | 'Focus'

// Types cycle through each collection's monsters in this order (GDD: "fixed type, cycling through
// each collection's monsters"): its 1st monster is Strength, 2nd Instinct, 3rd Focus, 4th Strength...
const TYPE_CYCLE: MonsterType[] = ['Strength', 'Instinct', 'Focus']

export function getMonsterType(slot: number): MonsterType {
  return TYPE_CYCLE[(slot - getCollectionForSlot(slot).start) % TYPE_CYCLE.length]
}

// PROVISIONAL until the level formula is set (week 3, after playtest 1): the level is the number of
// times the monster was caught - 1 on the first catch, +1 per repeat, 0 while not caught.
export function getMonsterLevel(slot: number): number {
  return collectionCounts[slot] ?? 0
}

export function getMonsterRarity(slot: number): ResolvedRarity {
  const collection = getCollectionForSlot(slot)
  return collection.rarities.find((r) => slot >= r.start && slot <= r.end) ?? collection.rarities[0]
}

// One line per monster, in slot order (index 0 = checkpoint 1), matching MONSTER_NAMES.
export const MONSTER_DESCRIPTIONS = [
  'Bursts out of the camp crates at night, red with rage and ripe for a fight.',
  'Burrows under the paths and bites ankles. Its leafy top gives it away.',
  'Every layer hides a worse curse. Scouts cry long before it gets close.',
  'Its breath clears a whole tent. The fangs came with the incident.',
  'Rolls downhill at full speed, foaming at the leaves.',
  'Rotten, slow and impossible to stop. It just keeps coming back.',
  'Hollow inside and full of anger. The angrier it gets, the redder it turns.',
  'Sleeps all day under the dirt and hates being dug up.',
  'Plots in the shade of the tents. Its grin is never good news.',
  'Never blinks. Everything it touches turns deep purple.',
  "Pops when it's angry, and it's always angry.",
  "Grows overnight wherever the light doesn't reach.",
  'Grabs scouts by the boots with roots that grew far too long.',
  'A tiny forest of pure rage that stomps through the garden.',
  'Hides among the garden leaves and waits for someone to bend down.',
  'Sees in three directions at once and burns whoever gets too close.',
  "Small, red and hotter than a campfire. Don't touch it bare-handed.",
  'Armoured in spiky leaves, with a single eye that misses nothing.',
  'A brain-shaped head covered in eyes. It always knows where you are.',
  'The oldest monster in the camp. Its carved grin glows in the dark.'
]

// Rows the Codex lays a collection out in: Common, Rare, then Exotic and Epic side by side.
// Assumes every collection declares exactly [Common, Rare, Exotic, Epic] in order.
export function getCodexRows(collectionIndex: number): ResolvedRarity[][] {
  const collection = RESOLVED_COLLECTIONS[collectionIndex] ?? RESOLVED_COLLECTIONS[0]
  const [common, rare, exotic, epic] = collection.rarities
  return [[common], [rare], [exotic, epic]]
}
