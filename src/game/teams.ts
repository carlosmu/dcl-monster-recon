import { getPlayer } from '@dcl/sdk/players'
import { room } from '../shared/messages'
import { guard } from '../errorTrap'
import { TOTAL_CHECKPOINTS, getMonsterType } from './collections'
import { collectedMonsters } from './gameFlow'
import { getMonsterCaptures, getMonsterLevel } from './monsters'
import type { MonsterType } from '../shared/combat'

// The defence team on the client (design/data-v2.md, section 3): what the server has saved, and
// the draft being edited on the Battle screen. The server validates and saves; this only keeps the
// draft and sends it. There's no attack team: attacks pick a card per round (battle.ts).

export type TeamKind = 'defense'
const TEAM_SIZE = 3
const EMPTY = -1
export const ALL_TYPES: MonsterType[] = ['Strength', 'Instinct', 'Focus']

// The saved defence, 3 slots in fight order ([] = not set; EMPTY = a hole left by a monster that
// moved to the old attack team).
export const savedTeams: Record<TeamKind, number[]> = { defense: [] }
// The team being edited (null = none), its draft (EMPTY where no monster yet), and the last
// message to show (server rejection or local check).
export let editingKind: TeamKind | null = null
export let draft: number[] = [EMPTY, EMPTY, EMPTY]
export let teamMessage = ''
// The type whose monsters the picker shows.
export let pickerType: MonsterType = 'Strength'
let saving = false

export function isTeamComplete(kind: TeamKind): boolean {
  return savedTeams[kind].length === TEAM_SIZE && !savedTeams[kind].includes(EMPTY)
}

export function setupTeams() {
  room.onMessage('teamsUpdate', (data) => guard('teamsUpdate', () => {
    savedTeams.defense = [...data.defense]
    teamMessage = data.error
    if (saving && data.error === '') editingKind = null
    saving = false
  }))
  room.send('requestTeams', {})
}

export function getCaughtSlots(): number[] {
  const slots: number[] = []
  for (let slot = 0; slot < TOTAL_CHECKPOINTS; slot++) if (collectedMonsters[slot]) slots.push(slot)
  return slots
}

// The picker's monsters: the caught ones of its type, strongest first (level, then captures).
export function getPickerSlots(): number[] {
  return getCaughtSlots()
    .filter((slot) => getMonsterType(slot) === pickerType)
    .sort((a, b) => getMonsterLevel(b) - getMonsterLevel(a) || getMonsterCaptures(b) - getMonsterCaptures(a))
}

export function setPickerType(type: MonsterType) {
  pickerType = type
}

export function isTypeInDraft(type: MonsterType): boolean {
  return draft.some((slot) => slot !== EMPTY && getMonsterType(slot) === type)
}

// Moves the picker on to the first type the draft still needs; stays put when it has all three.
function showNextMissingType() {
  pickerType = ALL_TYPES.find((type) => !isTypeInDraft(type)) ?? pickerType
}

// Battle unlocks with one caught monster of each type: enough for a defence team.
export function hasOneOfEachType(): boolean {
  const types = new Set(getCaughtSlots().map(getMonsterType))
  return ALL_TYPES.every((type) => types.has(type))
}

// The strongest caught monster that outlevels the saved defence's one of its type (its slot), or null
// when none does or there's no full defence yet. The Defense button and window point it out.
export function getDefenseUpgrade(): number | null {
  if (!isTeamComplete('defense')) return null
  const upgrades = getCaughtSlots().filter((slot) => {
    const current = savedTeams.defense.find((s) => getMonsterType(s) === getMonsterType(slot))
    return current !== undefined && getMonsterLevel(slot) > getMonsterLevel(current)
  })
  return upgrades.length === 0 ? null : upgrades.reduce((best, slot) => (getMonsterLevel(slot) > getMonsterLevel(best) ? slot : best))
}

export function startEditTeam(kind: TeamKind) {
  editingKind = kind
  draft = savedTeams[kind].length === TEAM_SIZE ? [...savedTeams[kind]] : [EMPTY, EMPTY, EMPTY]
  teamMessage = ''
  pickerType = ALL_TYPES[0]
  showNextMissingType()
}

export function cancelEditTeam() {
  editingKind = null
  teamMessage = ''
}

// Tapping a monster: out of the draft if it's already in; otherwise it takes the place of the
// draft's monster of the same type, or the first empty position - so the team never holds two of a
// type. The picker then moves on to the next type missing.
export function pickMonster(slot: number) {
  if (editingKind === null) return
  teamMessage = ''
  const current = draft.indexOf(slot)
  if (current !== EMPTY) {
    draft[current] = EMPTY
    return
  }
  const type = getMonsterType(slot)
  const sameType = draft.findIndex((s) => s !== EMPTY && getMonsterType(s) === type)
  const position = sameType !== EMPTY ? sameType : draft.indexOf(EMPTY)
  if (position !== EMPTY) draft[position] = slot
  showNextMissingType()
}

// Swaps a position with the next one: the rounds those two monsters fight in.
export function swapWithNext(position: number) {
  if (editingKind === null) return
  const swapped = draft[position]
  draft[position] = draft[position + 1]
  draft[position + 1] = swapped
}

// Tapping a position shows its monster's type in the picker, to change it.
export function tapTeamPosition(position: number) {
  if (draft[position] !== EMPTY) pickerType = getMonsterType(draft[position])
}

export function saveDraft() {
  if (editingKind === null || saving) return
  if (draft.includes(EMPTY)) {
    teamMessage = 'Pick one Strength, one Instinct and one Focus.'
    return
  }
  saving = true
  room.send('saveTeam', { playerName: getPlayer()?.name ?? 'Unknown', kind: editingKind, slots: [...draft] })
}

export function isSavingTeam(): boolean {
  return saving
}
