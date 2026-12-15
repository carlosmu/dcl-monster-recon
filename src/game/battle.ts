import { getPlayer } from '@dcl/sdk/players'
import { room } from '../shared/messages'
import { getFightTableIndex } from './fightTables'
import { guard } from '../errorTrap'
import { collectedMonsters, collectionCounts, elapsedTime } from './gameFlow'
import { playDrawSound, playFightWonSound, playLoserFallSound, playPrizeSound, playRoundLostSound, playRoundWonSound, playTimeoutSound } from './audio'
import { BATTLE_FLIP_DURATION, CLASH_HIT_S, CLASH_RUSH_S, TABLE_CLASH_DURATION_S } from '../hud/layout'
import { type Difficulty, type FightMonster, type MonsterType, TRAINING_RIVAL, monsterLevel } from '../shared/combat'
import { TOTAL_CHECKPOINTS, getMonsterType } from './collections'
import { RANKS, getRankIndex } from '../shared/stars'
import { isAtFightTable } from './fightTables'
import { prefetchLeaderboardFaces } from '../leaderboardProfileCache'
import { triggerCelebrationCamera, triggerDefeatEmote, triggerDrawEmote } from '../celebration'
import { t } from '../i18n'
import type { StringKey } from '../i18n/en'

// Async PvP on the client: the Battle screen's views (teams, rival selector, fight), the rivals the
// server sent, and the fight being shown. The server resolves every fight; this only asks and shows.

export type BattleView = 'teams' | 'rivals' | 'fight' | 'history'

export interface Rival {
  address: string
  playerName: string
  stars: number
  weeklyPosition: number // in their rank's weekly battle ranking, 0 = not in it
  attackedToday: boolean
  practice: boolean // the training rival (shared/combat.ts TRAINING_RIVAL)
  difficulty: Difficulty | '' // for the player's best monsters; '' while they lack a type
}

// A fight always seen from the player's side, whether they attacked or defended: "attacker" is the
// player (bottom row of the fight view) and "defender" the rival (top row); winners are flipped to
// match when the player was the defender.
export interface ShownFight {
  at: number
  playerAttacked: boolean
  rivalAddress: string
  attackerName: string
  defenderName: string
  attackerTeam: FightMonster[]
  defenderTeam: FightMonster[]
  matchUps: { winner: string; reason: string }[]
  winner: string
  decidedBy: string // 'forfeit': the attacker left after a round (the server's FightRecord)
  // The player's star change from this fight.
  playerStars: number
  // The player's monsters (slots) that lost 1 power in it.
  powerLost: number[]
}

interface MessageFight {
  at: number
  attackerAddress: string
  attackerName: string
  attackerTeam: MessageMonster[]
  defenderAddress: string
  defenderName: string
  defenderTeam: MessageMonster[]
  matchUps: { winner: string; reason: string }[]
  winner: string
  decidedBy: string
  attackerStars: number
  defenderStars: number
  powerLost: number[]
}

const FLIPPED_SIDE: Record<string, string> = { attacker: 'defender', defender: 'attacker' }

type MessageMonster = { slot: number; type: string; level: number; captures: number }

function toFightMonster(m: MessageMonster): FightMonster {
  return { slot: m.slot, type: m.type as MonsterType, level: m.level, captures: m.captures }
}

function toShownFight(data: MessageFight): ShownFight {
  const myAddress = getPlayer()?.userId?.toLowerCase() ?? ''
  const playerAttacked = data.attackerAddress.toLowerCase() === myAddress
  const side = (winner: string) => (playerAttacked ? winner : FLIPPED_SIDE[winner] ?? winner)
  return {
    at: data.at,
    playerAttacked,
    rivalAddress: playerAttacked ? data.defenderAddress : data.attackerAddress,
    attackerName: playerAttacked ? data.attackerName : data.defenderName,
    defenderName: playerAttacked ? data.defenderName : data.attackerName,
    attackerTeam: (playerAttacked ? data.attackerTeam : data.defenderTeam).map(toFightMonster),
    defenderTeam: (playerAttacked ? data.defenderTeam : data.attackerTeam).map(toFightMonster),
    matchUps: data.matchUps.map((m) => ({ winner: side(m.winner), reason: m.reason })),
    winner: side(data.winner),
    decidedBy: data.decidedBy,
    playerStars: playerAttacked ? data.attackerStars : data.defenderStars,
    powerLost: playerAttacked ? [...data.powerLost] : []
  }
}

export let battleView: BattleView = 'teams'
export let rivals: Rival[] = []
export let rivalsLoaded = false
export let currentFight: ShownFight | null = null
// When each match-up starts turning over (elapsedTime; missing = not played yet) and when the
// result shows (null = not yet). A replay schedules them all at once (showFight); a live fight
// adds one per round as the server answers.
let matchUpRevealAt: number[] = []
let resultAt: number | null = null
// When each live round's clash started (elapsedTime; the server's answer). Replays have none.
let clashAt: number[] = []
// A fight being played round by round: the player picks a card each round from the hand
// (getHandCard) against the rival's, shown one round at a time (getRivalCard; rivalTeam is empty in a replay).
// pendingRound while a pick (playedSlot) waits for its answer.
let liveFight = false
let pendingRound = false
let playedSlot: number | null = null
let rivalTeam: FightMonster[] = []
// The player left the fight: the server closes it (cancelFight). If its last round was already on its
// way, the fightResult that comes is not shown.
let abandonedFight = false
// The "Leave the fight?" question is open (FightExit.tsx).
let leaveAsked = false
// The type picked with the hand's type buttons (null = the first one left) and which of the
// player's monsters of that type the big card shows (the arrows step it).
let handType: MonsterType | null = null
let handIndex = 0
// The last refused attack's reason, shown on the rival selector.
export let battleMessage = ''
// The player's battle stats (the rank comes from stars, shared/stars.ts).
export const battleStats = { stars: 0, wins: 0, losses: 0, draws: 0 }

// The weekly battle ranking on the Rankings window's Battle tab: which rank's table is shown (index
// into RANKS) and what the server sent for it.
export let rankingRankIndex = 0
export let battleRanking: {
  rank: string
  entries: { address: string; playerName: string; starsGained: number }[]
  myPosition: number
  myStarsGained: number
} | null = null
let attacking = false
// The player's past fights, newest first, and the view a fight returns to when closed.
export let battleHistory: ShownFight[] = []
export let historyLoaded = false
let fightReturnView: 'rivals' | 'history' = 'rivals'
// When the player last opened their history: defences after it are new (the Battle button's badge).
// historyNewSince keeps the previous value while the history is open, to mark those rows "NEW".
let battleSeenAt = 0
let historyNewSince = 0
// The page of the history on screen; kept while a fight in it is replayed.
export let historyPage = 0

// Reveal pacing: the trios show face down for FIGHT_REVEAL_DELAY seconds, then one match-up turns
// over every FIGHT_REVEAL_STEP seconds; the result shows one step after the last.
const FIGHT_REVEAL_DELAY = 1
const FIGHT_REVEAL_STEP = 1.5
// When the first two match-ups leave the fight open, the last one waits this much longer ("Final
// match-up!"). Each card trembles for FIGHT_ANTICIPATION seconds before it turns over.
const FIGHT_FINAL_EXTRA_DELAY = 1.2
// In a live fight, a round's cards turn over once its clash over the table is done
// (TABLE_CLASH_DURATION_S after the server answers; they tremble first).
const FIGHT_ANTICIPATION = 0.6

export function setupBattle() {
  room.onMessage('rivalsUpdate', (data) => guard('rivalsUpdate', () => {
    rivals = data.rivals.map((r) => ({ ...r, difficulty: r.difficulty as Rival['difficulty'] }))
    rivalsLoaded = true
    // Nobody at the player's own rank: all of them rather than an empty list.
    if (ownRankFilter && getShownRivals().length === 0) setRivalsRankFilter(-1)
    ownRankFilter = false
    rivalsPage = Math.min(rivalsPage, Math.max(0, getRivalsPageCount() - 1))
    prefetchLeaderboardFaces(rivals.map((r) => r.address))
  }))
  room.onMessage('fightStarted', (data) => guard('fightStarted', () => {
    attacking = false
    if (data.error !== '') {
      battleMessage = data.error
      return
    }
    startLiveFight(data.defenderAddress, data.defenderName, data.defenderTeam.map(toFightMonster))
  }))
  room.onMessage('roundResult', (data) => guard('roundResult', () => {
    pendingRound = false
    const fight = currentFight
    if (data.error !== '') {
      battleMessage = data.error
      return
    }
    if (!liveFight || fight === null || data.round !== fight.matchUps.length) return
    fight.attackerTeam.push(toFightMonster(data.attacker))
    fight.defenderTeam.push(toFightMonster(data.defender))
    fight.matchUps.push({ winner: data.winner, reason: data.reason })
    // The round is played out first (the clash: over the table and in FightClash); the HUD turns it over after.
    clashAt[data.round] = elapsedTime
    matchUpRevealAt[data.round] = elapsedTime + TABLE_CLASH_DURATION_S
  }))
  room.onMessage('fightResult', (data) => guard('fightResult', () => {
    attacking = false
    if (abandonedFight) {
      abandonedFight = false
      return
    }
    if (data.error !== '') {
      battleMessage = data.error
      return
    }
    const fight = toShownFight(data)
    if (liveFight) {
      // Same match-ups as the rounds already shown; this adds the result and the star change.
      liveFight = false
      currentFight = fight
      resultAt = (matchUpRevealAt[2] ?? elapsedTime) + FIGHT_REVEAL_STEP
    } else showFight(fight, 'rivals')
  }))
  room.onMessage('battleStatsUpdate', (data) => guard('battleStatsUpdate', () => {
    battleStats.stars = data.stars
    battleStats.wins = data.wins
    battleStats.losses = data.losses
    battleStats.draws = data.draws
    // Also sent when someone attacks the player while they're here: refresh the history so the new
    // defence shows on the Battle button right away.
    room.send('requestBattleHistory', {})
  }))
  room.send('requestBattleStats', {})
  room.onMessage('battleRankingUpdate', (data) => guard('battleRankingUpdate', () => {
    // Only the table still on screen (a late answer for a rank stepped past is dropped).
    if (data.rank !== RANKS[rankingRankIndex].name) return
    battleRanking = {
      rank: data.rank,
      entries: data.entries.map((e) => ({ ...e })),
      myPosition: data.myPosition,
      myStarsGained: data.myStarsGained
    }
  }))
  room.onMessage('battleHistoryUpdate', (data) => guard('battleHistoryUpdate', () => {
    // The defences not seen before first, then the rest; newest first in both.
    battleHistory = data.fights.map(toShownFight).sort((a, b) => Number(isNewDefense(b)) - Number(isNewDefense(a)) || b.at - a.at)
    battleSeenAt = Math.max(battleSeenAt, data.seenAt)
    historyLoaded = true
    if (battleView === 'history') prefetchLeaderboardFaces(battleHistory.map((fight) => fight.rivalAddress))
  }))
  room.send('requestBattleHistory', {})
}

// Opens the battle ranking on the player's own rank.
export function openBattleRanking() {
  showRankingRank(getRankIndex(battleStats.stars))
}

export function showRankingRank(index: number) {
  rankingRankIndex = index
  battleRanking = null
  room.send('requestBattleRanking', { rank: RANKS[index].name })
}

export function resetBattleView() {
  battleView = 'teams'
  rivalsPage = 0
  battleMessage = ''
  currentFight = null
  fightLeaveOverride = null
}

// The rival selector (RivalsPanel.tsx) shows RIVALS_PER_PAGE rivals; the arrows page through the rest.
export const RIVALS_PER_PAGE = 3
// Kept when a fight ends and the selector reopens, so the player lands back on the same page.
export let rivalsPage = 0

// The rank filter's buttons: -1 = all rivals, else a RANKS index.
export let rivalsRankFilter = -1
// The filter is on the player's own rank because the selector just opened, not because they picked it.
let ownRankFilter = false

export function setRivalsRankFilter(index: number) {
  ownRankFilter = false
  rivalsRankFilter = index
  rivalsPage = 0
}

// The rivals the filter lets through.
export function getShownRivals(): Rival[] {
  return rivalsRankFilter === -1 ? rivals : rivals.filter((rival) => getRankIndex(rival.stars) === rivalsRankFilter)
}

export function getRivalsPageCount(): number {
  return Math.ceil(getShownRivals().length / RIVALS_PER_PAGE)
}

// The arrows go round: past the last page comes the first.
export function stepRivalsPage(delta: number) {
  const count = getRivalsPageCount()
  if (count > 0) rivalsPage = (((rivalsPage + delta) % count) + count) % count
}

// The fight music plays on the rival selector and in a fight attacked from it (gameFlow.ts
// updateFightMusic); not in replays from the history or the tutorial's fight.
export function isFightMusicView(): boolean {
  return battleView === 'rivals' || (battleView === 'fight' && fightReturnView === 'rivals' && fightLeaveOverride === null)
}

// The selector as opened from a fight table: on the player's own rank. Coming back from a fight
// (leaveFight) keeps the filter as it was.
export function openRivalsAtOwnRank() {
  setRivalsRankFilter(getRankIndex(battleStats.stars))
  ownRankFilter = true
  openRivals()
}

export function openRivals() {
  battleView = 'rivals'
  battleMessage = ''
  rivalsLoaded = false
  room.send('requestRivals', {})
}

// Fights happen at a fight table (fightTables.ts): the buttons are disabled away from one, and
// this refuses too, in case the player walked off since.
export function attackRival(address: string) {
  if (attacking) return
  if (!isAtFightTable()) {
    battleMessage = FIGHT_TABLE_HINT
    return
  }
  attacking = true
  battleMessage = ''
  room.send('startFight', { playerName: getPlayer()?.name ?? 'Unknown', defender: address, table: getFightTableIndex() })
}

function startLiveFight(rivalAddress: string, rivalName: string, defence: FightMonster[]) {
  rivalTeam = defence
  playedSlot = null
  currentFight = {
    at: Date.now(),
    playerAttacked: true,
    rivalAddress,
    attackerName: getPlayer()?.name ?? t('common.you'),
    defenderName: rivalName,
    attackerTeam: [],
    defenderTeam: [],
    matchUps: [],
    winner: '',
    decidedBy: '',
    playerStars: 0,
    powerLost: []
  }
  matchUpRevealAt = []
  resultAt = null
  clashAt = []
  liveFight = true
  pendingRound = false
  abandonedFight = false
  leaveAsked = false
  pickStartedAt = null
  soundedFalls = 0
  soundedMatchUps = 0
  soundedResult = false
  celebrateResult = true
  fightReturnView = 'rivals'
  fightLeaveOverride = null
  battleView = 'fight'
  handType = null
  handIndex = 0
  prefetchFightFaces(rivalAddress)
}

// The fight HUD shows both players' faces.
function prefetchFightFaces(rivalAddress: string) {
  prefetchLeaderboardFaces([getPlayer()?.userId ?? '', rivalAddress])
}

// The hand stays on screen for the whole live fight, so the cards already played stay in view,
// except while a round's clash plays in the middle of the screen (no card can be played then).
export function isHandShown(): boolean {
  return liveFight && currentFight !== null && getClash() === null
}

// The live round whose clash is playing, and seconds into it; null when none is.
export function getClash(): { index: number; time: number } | null {
  const fight = currentFight
  if (fight === null || battleView !== 'fight') return null
  for (let index = 0; index < clashAt.length; index++) {
    const at = clashAt[index]
    if (at === undefined || fight.matchUps[index] === undefined) continue
    const time = elapsedTime - at
    if (time >= 0 && time < TABLE_CLASH_DURATION_S) return { index, time }
  }
  return null
}

// Seconds since the rival's card for round `index` of a live fight started turning face up: the first one
// is up from the start, each other one turns over with the cards of the round before it.
export function getRivalCardTime(index: number): number {
  return index === 0 ? Infinity : getMatchUpRevealTime(index - 1)
}

// The rival's monster for round `index` of a live fight, played or not; null while that round hasn't
// come yet, and in a replay.
export function getRivalCard(index: number): FightMonster | null {
  return getRivalCardTime(index) >= 0 ? (rivalTeam[index] ?? null) : null
}

// The round being picked, as it would go with the monster in the middle of the hand (or the one just
// played, until the server answers); null while a clash plays or with no round left.
export function getRoundPreview(): { index: number; attacker: FightMonster; defender: FightMonster } | null {
  const fight = currentFight
  if (!isHandShown() || fight === null) return null
  const index = fight.matchUps.length
  const defender = getRivalCard(index)
  const slot = pendingRound ? playedSlot : (getHandCard()?.slot ?? null)
  if (index >= 3 || defender === null || slot === null) return null
  return { index, attacker: { slot, type: getMonsterType(slot), level: monsterLevel(slot), captures: collectionCounts[slot] }, defender }
}

// The hand takes a card while a live fight waits for the player's next one: after the last round
// has turned over and before the server has answered a pick.
export function isPickingCard(): boolean {
  const fight = currentFight
  if (!liveFight || pendingRound || fight === null || fight.matchUps.length >= 3) return false
  const last = fight.matchUps.length - 1
  return last < 0 || getMatchUpRevealTime(last) >= BATTLE_FLIP_DURATION
}

// The player has this long to pick each round's card; then the one the hand shows is played.
const PICK_TIME_LIMIT_S = 30
let pickStartedAt: number | null = null

// The share of the pick's time left (1 to 0), or null when no pick is due.
export function getPickTimeFraction(): number | null {
  if (pickStartedAt === null || !isPickingCard()) return null
  return Math.max(0, 1 - (elapsedTime - pickStartedAt) / PICK_TIME_LIMIT_S)
}

// Runs the pick's clock. Called every frame from the game loop.
export function updatePickTimer() {
  if (!isPickingCard()) {
    pickStartedAt = null
    return
  }
  if (pickStartedAt === null) pickStartedAt = elapsedTime
  if (elapsedTime - pickStartedAt < PICK_TIME_LIMIT_S) return
  const card = getHandCard()
  if (card !== null) playCard(card.slot)
}

const HAND_TYPES: MonsterType[] = ['Strength', 'Instinct', 'Focus']

// The types the player can still play this fight (not played yet, with a caught monster).
export function getHandTypes(): MonsterType[] {
  const fight = currentFight
  if (fight === null) return []
  return HAND_TYPES.filter((type) => !fight.attackerTeam.some((monster) => monster.type === type) && getCaughtOfType(type).length > 0)
}

// The type the hand shows: the one picked, or the first one left.
export function getSelectedHandType(): MonsterType | null {
  const types = getHandTypes()
  return handType !== null && types.includes(handType) ? handType : types[0] ?? null
}

export function selectHandType(type: MonsterType) {
  handType = type
  handIndex = 0
}

// Caught monsters of a type, highest level first.
function getCaughtOfType(type: MonsterType): number[] {
  const slots: number[] = []
  for (let slot = TOTAL_CHECKPOINTS - 1; slot >= 0; slot--) if (collectedMonsters[slot] && getMonsterType(slot) === type) slots.push(slot)
  return slots
}

// The hand's big card: the monster it shows, its captures, and where it is among the player's
// monsters of the selected type.
export function getHandCard(): { slot: number; type: MonsterType; captures: number; index: number; count: number } | null {
  const type = getSelectedHandType()
  if (type === null) return null
  const slots = getCaughtOfType(type)
  const index = ((handIndex % slots.length) + slots.length) % slots.length
  const slot = slots[index]
  return { slot, type, captures: collectionCounts[slot], index, count: slots.length }
}

// The card `delta` places from the picked one (negative = to its left), for the hand's carousel.
export function getHandNeighbor(delta: number): { slot: number; captures: number } | null {
  const type = getSelectedHandType()
  if (type === null) return null
  const slots = getCaughtOfType(type)
  const index = (((handIndex + delta) % slots.length) + slots.length) % slots.length
  const slot = slots[index]
  return { slot, captures: collectionCounts[slot] }
}

// The arrows wrap around, so either one reaches every monster of the type.
export function stepHandCard(delta: number) {
  const type = getSelectedHandType()
  const count = type === null ? 0 : getCaughtOfType(type).length
  if (count > 0) handIndex = (((handIndex + delta) % count) + count) % count
}

export function playCard(slot: number) {
  if (!isPickingCard()) return
  pendingRound = true
  playedSlot = slot
  battleMessage = ''
  handType = null
  handIndex = 0
  room.send('playRound', { slot })
}

// Leaving a live fight: a defeat once a round was played, else the server just cancels it.
export function abandonLiveFight() {
  if (!liveFight) return
  liveFight = false
  pendingRound = false
  abandonedFight = true
  room.send('cancelFight', {})
}

// Whether the fight on screen can be left: a live one until its last card is played (it's decided then,
// and its result comes right after), a replay until its result shows (which has its own Continue).
export function canLeaveFight(): boolean {
  if (battleView !== 'fight' || currentFight === null) return false
  if (liveFight) return currentFight.matchUps.length + (pendingRound ? 1 : 0) < 3
  return fightReturnView === 'history' && !isFightResultShown()
}

// The exit button: a live fight asks first, a replay just closes.
export function askLeaveFight() {
  if (liveFight) leaveAsked = true
  else leaveFight()
}

export function isLeaveAsked(): boolean {
  return leaveAsked && liveFight && canLeaveFight()
}

export function answerLeaveFight(leave: boolean) {
  leaveAsked = false
  if (!leave) return
  abandonLiveFight()
  leaveFight()
}

// Leaving now counts as a defeat (the server's cancelFight): a round was played, and it isn't a
// practice fight.
export function doesLeavingCountAsDefeat(): boolean {
  const fight = currentFight
  if (fight === null || fight.rivalAddress === TRAINING_RIVAL.address) return false
  return fight.matchUps.length > 0 || pendingRound
}

export const FIGHT_TABLE_HINT: StringKey = 'rivals.walkToTable'

export function isAttacking(): boolean {
  return attacking
}

// Seconds since match-up `index` started turning over (negative = still face down), and since the
// final result showed (negative = not yet). The fight view animates off these.
export function getMatchUpRevealTime(index: number): number {
  const at = matchUpRevealAt[index]
  return at === undefined ? -Infinity : elapsedTime - at
}

export function getFightResultTime(): number {
  return resultAt === null ? -Infinity : elapsedTime - resultAt
}

// True when the first two match-ups leave the result open (not won twice by the same side), so the
// last one decides it or can still tie it.
export function isFinalMatchUpDecisive(): boolean {
  const fight = currentFight
  if (fight === null || fight.decidedBy === 'forfeit') return false
  const firstTwo = fight.matchUps.slice(0, 2)
  const wins = firstTwo.filter((m) => m.winner === 'attacker').length
  const losses = firstTwo.filter((m) => m.winner === 'defender').length
  return Math.abs(wins - losses) < 2
}

// An unexpected win: the player won with a lower total level than the rival's team.
export function isUpsetWin(fight: ShownFight): boolean {
  const levelSum = (team: FightMonster[]) => team.reduce((sum, m) => sum + m.level, 0)
  return fight.winner === 'attacker' && fight.decidedBy !== 'forfeit' && levelSum(fight.attackerTeam) < levelSum(fight.defenderTeam)
}

// 0..1 while a face-down match-up is about to turn over (the cards tremble harder), else 0.
export function getMatchUpAnticipation(index: number): number {
  const revealTime = getMatchUpRevealTime(index)
  return revealTime < 0 && revealTime >= -FIGHT_ANTICIPATION ? 1 + revealTime / FIGHT_ANTICIPATION : 0
}

// "Final match-up!" shows from when the second match-up has turned over until the last one does.
export function isAwaitingFinalMatchUp(): boolean {
  return isFinalMatchUpDecisive() && getMatchUpRevealTime(1) >= 0 && getMatchUpRevealTime(2) < 0
}

export function isFightResultShown(): boolean {
  return getFightResultTime() >= 0
}

// Sounds for the fight on screen, once each: in a live round's clash, the loser's fall from the crash on
// (draw: none); a match-up's when its cards finish turning over (won:
// the points sound, lost: a ghostly falling whistle, draw: two equal notes), then the result's (victory: the "You Win"
// jingle, or the prize sound for an upset, defeat: the time's-up sound, draw: the same two notes). Called every frame from the game loop.
// A live fight's result also gets the memory match's board-end moment (celebration.ts): a win, the
// orbiting camera with an emote (disco for an upset, hands in the air otherwise); a loss, the cry
// emote; a draw, the shrug emote. Not for replays or the tutorial's fight (celebrateResult false).
let soundedFalls = 0
let soundedMatchUps = 0
let soundedResult = false
let celebrateResult = false

export function updateFightSounds() {
  const fight = currentFight
  if (fight === null || battleView !== 'fight') return
  const clash = getClash()
  if (clash !== null && clash.index >= soundedFalls && clash.time >= CLASH_HIT_S + CLASH_RUSH_S) {
    if (fight.matchUps[clash.index].winner !== 'draw') playLoserFallSound()
    soundedFalls = clash.index + 1
  }
  while (soundedMatchUps < fight.matchUps.length && getMatchUpRevealTime(soundedMatchUps) >= BATTLE_FLIP_DURATION) {
    const winner = fight.matchUps[soundedMatchUps].winner
    if (winner === 'attacker') playRoundWonSound()
    else if (winner === 'defender') playRoundLostSound()
    else playDrawSound()
    soundedMatchUps++
  }
  if (!soundedResult && isFightResultShown()) {
    if (isUpsetWin(fight)) playPrizeSound()
    else if (fight.winner === 'attacker') playFightWonSound()
    else if (fight.winner === 'defender') playTimeoutSound()
    else playDrawSound()
    if (celebrateResult) {
      if (fight.winner === 'attacker') triggerCelebrationCamera(isUpsetWin(fight) ? 'disco' : 'handsair', 0, true)
      else if (fight.winner === 'defender') triggerDefeatEmote()
      else if (fight.winner === 'none') triggerDrawEmote()
    }
    soundedResult = true
  }
}

function showFight(fight: ShownFight, returnTo: 'rivals' | 'history') {
  currentFight = fight
  prefetchFightFaces(fight.rivalAddress)
  liveFight = false
  rivalTeam = []
  const extra = isFinalMatchUpDecisive() ? FIGHT_FINAL_EXTRA_DELAY : 0
  // Fewer than three when the attacker left it.
  const rounds = fight.matchUps.length
  matchUpRevealAt = fight.matchUps.map((_, index) => elapsedTime + FIGHT_REVEAL_DELAY + index * FIGHT_REVEAL_STEP + (index === 2 ? extra : 0))
  resultAt = elapsedTime + FIGHT_REVEAL_DELAY + rounds * FIGHT_REVEAL_STEP + extra
  clashAt = []
  soundedFalls = 0
  soundedMatchUps = 0
  soundedResult = false
  celebrateResult = false
  fightReturnView = returnTo
  fightLeaveOverride = null
  battleView = 'fight'
}

// A fight resolved on the client, never sent to the server (the combat tutorial): shown in the same
// fight view, and its Continue calls onLeave instead of going back to the rivals or the history.
let fightLeaveOverride: (() => void) | null = null

export function showLocalFight(fight: ShownFight, onLeave: () => void) {
  showFight(fight, 'rivals')
  fightLeaveOverride = onLeave
}

// Opening the history marks every fight in it as seen (the "NEW" marks stay while it's open).
export function openHistory() {
  battleView = 'history'
  historyPage = 0
  battleMessage = ''
  historyLoaded = false
  historyNewSince = battleSeenAt
  battleSeenAt = Date.now()
  room.send('markBattleSeen', {})
  room.send('requestBattleHistory', {})
}

// The arrows go round, like the rival selector's.
export function stepHistoryPage(delta: number, pages: number) {
  historyPage = (historyPage + delta + pages) % pages
}

// Defences the player hasn't seen yet: rivals who attacked while they were away.
export function getUnseenDefenseCount(): number {
  return battleHistory.filter((fight) => !fight.playerAttacked && fight.at > battleSeenAt).length
}

export function isNewDefense(fight: ShownFight): boolean {
  return !fight.playerAttacked && fight.at > historyNewSince
}

// Attacks back whoever attacked the player (subject to the daily limit like any attack).
export function revenge(fight: ShownFight) {
  attackRival(fight.rivalAddress)
}

// Plays a past fight again in the fight view; the stored result, never recomputed.
export function replayFight(fight: ShownFight) {
  showFight(fight, 'history')
}

// Closing a fight goes back where it came from: the rival selector (refreshed: that rival is now
// attacked today) or the history.
export function leaveFight() {
  currentFight = null
  const override = fightLeaveOverride
  fightLeaveOverride = null
  if (override !== null) {
    battleView = 'teams'
    override()
  } else if (fightReturnView === 'history') battleView = 'history'
  else openRivals()
}
