import { getPlayer } from '@dcl/sdk/players'
import { room } from '../shared/messages'
import { guard } from '../errorTrap'
import { TOTAL_CHECKPOINTS, getMonsterType } from './collections'
import { collectedMonsters } from './gameFlow'
import type { MonsterType } from '../shared/combat'

// Defence and attack teams on the client (design/data-v2.md, section 3): what the server has saved,
// and the team being edited on the Battle screen. The server validates and saves; this only keeps
// the draft and sends it.

export type TeamKind = 'defense' | 'attack'
const TEAM_SIZE = 3
const EMPTY = -1
const ALL_TYPES: MonsterType[] = ['Strength', 'Instinct', 'Focus']

// Saved teams, 3 slots in fight order each ([] = not set).
export const savedTeams: Record<TeamKind, number[]> = { defense: [], attack: [] }
// The team being edited (null = none), its draft (EMPTY where no monster yet), the position picked
// as the first half of a swap, and the last message to show (server rejection or local check).
export let editingKind: TeamKind | null = null
export let draft: number[] = [EMPTY, EMPTY, EMPTY]
export let selectedPosition: number | null = null
export let teamMessage = ''
let saving = false

export function setupTeams() {
  room.onMessage('teamsUpdate', (data) => guard('teamsUpdate', () => {
    savedTeams.defense = [...data.defense]
    savedTeams.attack = [...data.attack]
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

// Battle unlocks with one caught monster of each type: enough for a defence team.
export function hasOneOfEachType(): boolean {
  const types = new Set(getCaughtSlots().map(getMonsterType))
  return ALL_TYPES.every((type) => types.has(type))
}

// The attack team comes after the defence (GDD), and can't share monsters with it, so it needs a
// caught monster of each type outside the defence. Returns why it can't be set yet, or null.
export function getAttackBlocker(): string | null {
  if (savedTeams.defense.length !== TEAM_SIZE) return 'Set your defence team first.'
  const free = new Set(getCaughtSlots().filter((slot) => !savedTeams.defense.includes(slot)).map(getMonsterType))
  return ALL_TYPES.every((type) => free.has(type)) ? null : 'Catch 2 monsters of each type.'
}

// The team a monster is saved in other than the one being edited, or null - such a monster can't be
// picked.
export function getOtherTeamOf(slot: number): TeamKind | null {
  if (editingKind === null) return null
  const other: TeamKind = editingKind === 'defense' ? 'attack' : 'defense'
  return savedTeams[other].includes(slot) ? other : null
}

export function startEditTeam(kind: TeamKind) {
  if (kind === 'attack' && getAttackBlocker() !== null) return
  editingKind = kind
  draft = savedTeams[kind].length === TEAM_SIZE ? [...savedTeams[kind]] : [EMPTY, EMPTY, EMPTY]
  selectedPosition = null
  teamMessage = ''
}

export function cancelEditTeam() {
  editingKind = null
  selectedPosition = null
  teamMessage = ''
}

// Tapping a monster: out of the draft if it's already in; otherwise it takes the place of the
// draft's monster of the same type, or the first empty position - so the team never holds two of a
// type.
export function pickMonster(slot: number) {
  if (editingKind === null || getOtherTeamOf(slot) !== null) return
  selectedPosition = null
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
}

// Tapping two positions swaps them (the fight order); tapping the same one again lets it go.
export function tapTeamPosition(position: number) {
  if (editingKind === null) return
  if (selectedPosition === null) {
    selectedPosition = position
  } else {
    if (selectedPosition !== position) {
      const swapped = draft[selectedPosition]
      draft[selectedPosition] = draft[position]
      draft[position] = swapped
    }
    selectedPosition = null
  }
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
