import { RESOLVED_COLLECTIONS, getCollectionForSlot, type ResolvedRarity } from './collections'
import { collectionCounts } from './gameFlow'
import { monsterLevel } from '../shared/combat'

// The type lives in collections.ts, which the server can import too (it validates teams by type).
export { getMonsterType } from './collections'

// Per-monster data for the Codex (and later the team setup and the fight view). A monster is a
// global slot: checkpoint N's monster is slot N - 1.

// A monster's level is its number (shared/combat.ts monsterLevel); its captures, how many times the
// player caught it.
export function getMonsterLevel(slot: number): number {
  return monsterLevel(slot)
}

export function getMonsterCaptures(slot: number): number {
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
  'The oldest monster in the camp. Its carved grin glows in the dark.',
  'Curls into a ball and sulks under every log in camp.',
  'Hot-tempered and armoured, it rolls straight through campfires.',
  'Its stripes make scouts dizzy right before it bites.',
  'Glows yellow in the dark tents and nibbles on the snacks.',
  'Covered in spikes. Nobody has ever managed to pick it up.',
  'Carries ten times its weight, mostly stolen sandwiches.',
  "Prays before every fight. It's never a good sign.",
  'Looks lucky. It is not.',
  'Guards the berry bushes and stings first, asks later.',
  'Lands on every plate and every face. Impossible to swat.',
  'Zips over the lake faster than any scout can row.',
  'Its giant pincers can snap a tent pole clean in half.',
  'One jump and it is already on the other side of camp.',
  'Fuzzy, pink and not nearly as harmless as it looks.',
  "Latches onto hikers' socks and grows rounder every day.",
  'Its horn smoulders like lava. The grass burns where it walks.',
  'Drawn to the lanterns at night. The light dims when it passes.',
  'An ancient beetle with a single eye that sees through lies.',
  'Its claws glow red hot. Every pinch leaves a mark.',
  'Every eye on its wings watches a different scout at once.'
]

// Rows the Codex lays a collection out in: Common, Rare, then Exotic and Epic side by side.
// Assumes every collection declares exactly [Common, Rare, Exotic, Epic] in order.
export function getCodexRows(collectionIndex: number): ResolvedRarity[][] {
  const collection = RESOLVED_COLLECTIONS[collectionIndex] ?? RESOLVED_COLLECTIONS[0]
  const [common, rare, exotic, epic] = collection.rarities
  return [[common], [rare], [exotic, epic]]
}
