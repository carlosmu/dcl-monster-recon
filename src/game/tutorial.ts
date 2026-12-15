import { engine } from '@dcl/sdk/ecs'
import { room } from '../shared/messages'
import { guard } from '../errorTrap'
import { isSplashActive } from '../splash'
import { type FightMonster, type FightTeam, TRAINING_RIVAL, monsterLevel, resolveFight } from '../shared/combat'
import { getMonsterType } from './collections'
import { showLocalFight } from './battle'
import { closeTutorialScreen, screen, showTutorialScreen, toastPhase } from './gameFlow'

// First-session experience: a welcome panel for new players, then a short combat tutorial with
// three loaned monsters (the first three of the first collection, one of each type, the first ones
// the player will catch) against the Training Scout, whose team is shown face up. The player only
// swaps the order of their three; the fight is resolved here and never sent to the server.

export type TutorialStep = 'welcome' | 'types' | 'order' | 'fight' | 'done'

export let tutorialStep: TutorialStep = 'welcome'
// The player's loaned trio in fight order, the position picked as the first half of a swap, and why
// the last try didn't win (shown on the order step).
export let tutorialOrder: number[] = []
export let tutorialSelectedPosition: number | null = null
export let tutorialMessage = ''
// The rival's trio in fight order: Instinct, Focus, Strength. Only Strength, Instinct, Focus against
// it wins all three match-ups (levels 1-3, so the type bonus always decides); every other order draws or loses.
export const TUTORIAL_RIVAL_ORDER = [TRAINING_RIVAL.defense[1], TRAINING_RIVAL.defense[2], TRAINING_RIVAL.defense[0]]
// The loaned trio's starting order: loses all three match-ups, so the player has to think.
const START_ORDER = [TRAINING_RIVAL.defense[2], TRAINING_RIVAL.defense[0], TRAINING_RIVAL.defense[1]]
export const TUTORIAL_CAPTURES = TRAINING_RIVAL.captures

// The server says whether to open the welcome panel; it opens once the splash is gone and nothing
// else is on screen.
let welcomePending = false
let openedFromBattle = false

export function setupTutorial() {
  room.onMessage('tutorialUpdate', (data) => guard('tutorialUpdate', () => {
    welcomePending = data.show
  }))
  room.send('requestTutorial', {})
  engine.addSystem(() => guard('tutorialWelcome', () => {
    if (welcomePending && !isSplashActive() && screen === 'hidden' && toastPhase === null) {
      welcomePending = false
      openTutorial('welcome', false)
    }
  }))
}

function openTutorial(step: TutorialStep, fromBattle: boolean) {
  openedFromBattle = fromBattle
  tutorialStep = step
  tutorialOrder = [...START_ORDER]
  tutorialSelectedPosition = null
  tutorialMessage = ''
  showTutorialScreen()
}

// Preview debug panel: open the welcome panel as a new player would see it.
export function debugShowWelcome() {
  openTutorial('welcome', false)
}

// "How to battle" on the Battle screen: straight to the lesson, back to Battle at the end.
export function replayTutorial() {
  openTutorial('types', true)
}

export function startTutorialLesson() {
  tutorialStep = 'types'
}

export function showTutorialOrder() {
  tutorialStep = 'order'
}

export function isTutorialFromBattle(): boolean {
  return openedFromBattle
}

export function closeTutorial() {
  closeTutorialScreen(openedFromBattle)
}

// Tapping two of the player's positions swaps them; tapping the same one again lets it go.
export function tapTutorialPosition(position: number) {
  if (tutorialSelectedPosition === null) {
    tutorialSelectedPosition = position
    return
  }
  if (tutorialSelectedPosition !== position) {
    const swapped = tutorialOrder[tutorialSelectedPosition]
    tutorialOrder[tutorialSelectedPosition] = tutorialOrder[position]
    tutorialOrder[position] = swapped
  }
  tutorialSelectedPosition = null
}

export function toTutorialMonster(slot: number): FightMonster {
  return { slot, type: getMonsterType(slot), level: monsterLevel(slot), captures: TUTORIAL_CAPTURES }
}

// Fights in the shared fight view. Continue goes to the end on a win, or back to the order to try
// again.
export function startTutorialFight() {
  tutorialSelectedPosition = null
  tutorialMessage = ''
  const playerTeam = tutorialOrder.map(toTutorialMonster) as FightTeam
  const rivalTeam = TUTORIAL_RIVAL_ORDER.map(toTutorialMonster) as FightTeam
  const outcome = resolveFight(playerTeam, rivalTeam)
  tutorialStep = 'fight'
  showLocalFight(
    {
      at: Date.now(),
      playerAttacked: true,
      rivalAddress: TRAINING_RIVAL.address,
      attackerName: 'You',
      defenderName: TRAINING_RIVAL.playerName,
      attackerTeam: playerTeam,
      defenderTeam: rivalTeam,
      matchUps: outcome.matchUps.map((m) => ({ winner: m.winner, reason: m.reason })),
      winner: outcome.winner,
      decidedBy: outcome.decidedBy,
      playerStars: 0
    },
    () => {
      if (outcome.winner === 'attacker') {
        tutorialStep = 'done'
      } else {
        tutorialStep = 'order'
        tutorialMessage = 'Almost! Put each monster under one it is strong against.'
      }
    }
  )
}
