import {
  EasingFunction,
  Entity,
  Font,
  Material,
  MaterialTransparencyMode,
  MeshRenderer,
  TextShape,
  Transform,
  Tween,
  VisibilityComponent,
  engine
} from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector2, Vector3 } from '@dcl/sdk/math'
import { timers } from '@dcl-sdk/utils'
import { room } from '../shared/messages'
import { getCollectionForSlot, getMonsterType } from './collections'
import { fightLevel, monsterLevel } from '../shared/combat'
import { explainLevels } from './explainRound'
import { fightTables, setFightTableMarkerVisible } from './fightTables'
import { getLeaderboardFaceUrl, prefetchLeaderboardFaces } from '../leaderboardProfileCache'
import { CLASH_FALL_S, CLASH_HIT_S, CLASH_RESULT_S, CLASH_REVEAL_S, CLASH_RUSH_S, CLASH_SETTLE_S, HUD_PANEL_BACKGROUND, TABLE_CLASH_DURATION_S } from '../hud/layout'
import { t, playerLabel } from '../i18n'

// The 3D side of a fight, seen by everyone around the table and turned with it (no billboard):
// - up in the air, like a screen, the attacker's face and name on the left, VS, the defender's on the right.
// - lying on the table, read from its -Z side, a row with the attacker's three cards on the left and
//   the defender's on the right. A card sits face down until its round is over, then pops open on
//   the monster; the round's winner grows and the loser dims.
// - on the table too, behind the row, each round is played out (the clash): the attacker's card and
//   the defender's face-down one come up, the defender's turns over, they rush at each other and
//   crash: the winner slides to the middle and grows, the loser is knocked off the table, spinning
//   (on a draw both bounce back), WIN / LOSE floating over them and why under that
//   ("Strength +5: Lv13 beats Lv12", "Same type: Lv12 beats Lv5"...). Only then does the round
//   go to the row - and the player's own UI turns its cards over at the same moment
//   (battle.ts waits TABLE_CLASH_DURATION_S).
// At the end the result shows in the centre for a few seconds, then it all goes.
// Every text is a sign (createSign): written on both sides of a plate, so it reads right from anywhere.
// The server sends what's on each table (tableFight); this only draws it.
// PLACEHOLDER ART: plain coloured planes for the card backs until the card art lands.

// Heights and depths are in the table's frame; everything in each group is scaled by GROUP_SCALE.
const HUD_Y = 2.75 // the faces, names and VS
const CARDS_Y = 0.86 // just off the tabletop (0.84 in table.gltf, which spans about 2.5 x 1.5 m)
const ROW_Z = -0.4
const CLASH_Z = 0.3
const LYING = Quaternion.fromEulerDegrees(90, 0, 0) // face up: a group's up is the table's +Z, and its -Z is up
const GROUP_SCALE = 0.7
const CARD_WIDTH = 0.42
const CARD_HEIGHT = 0.52
const CARD_GAP = 0.08
const SIDE_GAP = 0.2 // from the centre to each side's nearest card
const FACE_SIZE = 0.5
const FACE_X = 2.27 // from the centre (VS)
const NAME_Y = -(FACE_SIZE / 2 + 0.23) // under the face
// The clash's texts and the result, floating over its cards.
const SIGNS_Y = 2
const CLASH_CARD_SCALE = 1.5 // x the row's card size
const CLASH_X = 0.55 // each card's centre, from the middle
const CLASH_HIT_X = (CARD_WIDTH * CLASH_CARD_SCALE) / 2 // where they meet, edge to edge
// The loser's way out after the crash: pushed back this far, thrown up by RISE and pulled down by DROP
// (it clears the table's edge, then falls to about the floor), turning this many times.
const CLASH_KNOCK_X = 3
const CLASH_RISE = 1.5
const CLASH_DROP = 2.5
const CLASH_SPINS = 3

// One round's clash timing (CLASH_*_S, TABLE_CLASH_DURATION_S) is in hud/layout.ts, shared with the UI's.
const CLASH_RUSH_MS = CLASH_RUSH_S * 1000

const POP_MS = 250
const WIN_SCALE = 1.2
// Under the result's place, high enough not to cover the cards on the table.
const CLASH_LABEL_Y = -0.66
const CLASH_WHY_Y = CLASH_LABEL_Y - 0.36
const RESULT_HOLD_MS = 6000
const TEXT_SIZE = 2.2
const VS_TEXT_SIZE = 3
const LABEL_TEXT_SIZE = 2.6
const RESULT_TEXT_SIZE = 3.5
// A sign's plate: thick enough to hold the cards' plane, so one passing through it (the clash's loser,
// falling) doesn't flicker against it. The texts sit just off its two faces.
const PLATE_DEPTH = 0.04
const PLATE_TEXT_Z = PLATE_DEPTH / 2 + 0.01
const PLATE_LINE_EM = 1.3 // its height per line, and its margin at each end, in the text's size
const PLATE_MARGIN_EM = 0.35
const LOSER_GLOW = 0.3
const BACK_COLOR = Color4.create(0.25, 0.15, 0.08, 1)
const BACK_GLOW = Color3.create(0.6, 0.42, 0.12)
const GOLD = Color4.create(1, 0.78, 0.2, 1)
const RED = Color4.create(1, 0.3, 0.25, 1)
const FALLBACK_FACE_IMAGE = 'assets/images/fallback_profile_pic.png'

interface CardView {
  entity: Entity
  slot: number // -1 = face down
  winner: string // the round's winner once known
}

interface Round {
  index: number
  attacker: number
  defender: number
  winner: string // 'attacker' | 'defender' | 'draw'
}

// A text readable from both sides (see createSign).
interface Sign {
  plate: Entity
  texts: Entity[] // front and back
  fontSize: number
}

interface Side {
  address: string
  face: Entity
  appliedFaceUrl: string
  name: Sign
}

interface TableView {
  root: Entity
  attacker: Side
  defender: Side
  cards: CardView[] // the row: 0-2 attacker, 3-5 defender
  clash: Entity // the clash cards' group
  clashAttacker: Entity
  clashDefender: Entity
  clashAttackerLabel: Sign
  clashDefenderLabel: Sign
  clashWhy: Sign
  result: Sign
  knownRounds: number // rounds heard of (in the row, clashing or queued)
  queue: Round[] // rounds waiting for their clash
  clashing: boolean
  falling: Falling | null // the clash's loser on its way out
  resultText: string // '' until the fight is over
  over: boolean // the result is showing
  timers: number[]
}

interface Falling {
  entity: Entity
  direction: number // -1 the attacker's (off to the left), 1 the defender's
  time: number
}

const views = new Map<number, TableView>()

export function setupTableFightView() {
  room.onMessage('tableFight', (data) => {
    const index = data.table
    const table = fightTables[index]
    if (table === undefined) return
    if (data.result === 'cancel') return removeView(index, table)
    let view = views.get(index)
    // A new fight on a table still showing the last one's result.
    if (view !== undefined && (view.over || data.attacker.length < view.knownRounds)) {
      removeView(index, table)
      view = undefined
    }
    // Joined mid-fight (scene loaded, or walked in range): the rounds so far go straight to the row.
    const fresh = view === undefined
    if (view === undefined) {
      view = createView(table)
      views.set(index, view)
    }
    setSide(view.attacker, data.attackerAddress, data.attackerName)
    setSide(view.defender, data.defenderAddress, data.defenderName)
    for (let i = view.knownRounds; i < data.attacker.length; i++) {
      const round: Round = { index: i, attacker: data.attacker[i], defender: data.defender[i] ?? -1, winner: data.winners[i] ?? '' }
      if (fresh) showInRow(view, round)
      else view.queue.push(round)
    }
    view.knownRounds = data.attacker.length
    if (data.result !== '') view.resultText = data.result === 'draw' ? t('fight.draw') : t('fight.wins', { name: playerLabel(data.result === 'attacker' ? data.attackerName : data.defenderName) })
    setFightTableMarkerVisible(table, false)
    playNext(index, table, view)
  })
  room.send('requestTableFights', {})
  // The faces come from the profile cache as they load; a clash's loser falls.
  engine.addSystem((dt) => {
    for (const view of views.values()) {
      applyFace(view.attacker)
      applyFace(view.defender)
      if (view.falling !== null) fall(view, view.falling, dt)
    }
  })
}

function createView(table: Entity): TableView {
  const root = engine.addEntity()
  Transform.create(root, { parent: table })

  const hud = createGroup(root, HUD_Y, 0)
  const row = createGroup(root, CARDS_Y, ROW_Z, LYING)
  const clash = createGroup(root, CARDS_Y, CLASH_Z, LYING)
  const signs = createGroup(root, SIGNS_Y, 0)
  const cards: CardView[] = []
  for (let i = 0; i < 6; i++) {
    // Like the HUD: the attacker's first card is the outermost, the defender's the innermost.
    const x = i < 3 ? -(SIDE_GAP + CARD_WIDTH / 2 + (2 - i) * (CARD_WIDTH + CARD_GAP)) : SIDE_GAP + CARD_WIDTH / 2 + (i - 3) * (CARD_WIDTH + CARD_GAP)
    const entity = createPlane(row, x, 0, CARD_WIDTH, CARD_HEIGHT)
    setBack(entity)
    cards.push({ entity, slot: -1, winner: '' })
  }
  setSign(createSign(hud, 0, 0, VS_TEXT_SIZE), 'VS', Color4.White())
  return {
    root,
    attacker: createSide(hud, -FACE_X),
    defender: createSide(hud, FACE_X),
    cards,
    clash,
    clashAttacker: createClashCard(clash, -CLASH_X),
    clashDefender: createClashCard(clash, CLASH_X),
    clashAttackerLabel: createSign(signs, -CLASH_X, CLASH_LABEL_Y, LABEL_TEXT_SIZE),
    clashDefenderLabel: createSign(signs, CLASH_X, CLASH_LABEL_Y, LABEL_TEXT_SIZE),
    clashWhy: createSign(signs, 0, CLASH_WHY_Y, TEXT_SIZE),
    result: createSign(signs, 0, 0, RESULT_TEXT_SIZE),
    knownRounds: 0,
    queue: [],
    clashing: false,
    falling: null,
    resultText: '',
    over: false,
    timers: []
  }
}

function createGroup(root: Entity, y: number, z: number, rotation: Quaternion = Quaternion.Identity()): Entity {
  const group = engine.addEntity()
  Transform.create(group, { parent: root, position: Vector3.create(0, y, z), rotation, scale: Vector3.create(GROUP_SCALE, GROUP_SCALE, GROUP_SCALE) })
  return group
}

// A card for one round's clash: hidden, face down and with no width until it pops up. Each round
// gets new ones (renewClashCards): reused, the renderer still showed the last round's monster for a
// moment when the card came back.
function createClashCard(clash: Entity, x: number): Entity {
  const entity = createPlane(clash, x, 0, 0, CARD_HEIGHT * CLASH_CARD_SCALE)
  VisibilityComponent.create(entity, { visible: false })
  setBack(entity)
  return entity
}

function renewClashCards(view: TableView) {
  view.falling = null
  engine.removeEntity(view.clashAttacker)
  engine.removeEntity(view.clashDefender)
  view.clashAttacker = createClashCard(view.clash, -CLASH_X)
  view.clashDefender = createClashCard(view.clash, CLASH_X)
}

function createSide(parent: Entity, x: number): Side {
  const face = createPlane(parent, x, 0, FACE_SIZE, FACE_SIZE)
  VisibilityComponent.create(face, { visible: false })
  return { address: '', face, appliedFaceUrl: '', name: createSign(parent, x, NAME_Y, TEXT_SIZE) }
}

function setSide(side: Side, address: string, name: string) {
  if (address !== side.address) {
    side.address = address
    prefetchLeaderboardFaces([address])
  }
  setSign(side.name, name, Color4.White())
}

// The player's face, or the fallback picture (no profile yet, or a practice rival).
function applyFace(side: Side) {
  const url = side.address === '' ? '' : (getLeaderboardFaceUrl(side.address) ?? FALLBACK_FACE_IMAGE)
  if (url === side.appliedFaceUrl) return
  side.appliedFaceUrl = url
  VisibilityComponent.getMutable(side.face).visible = url !== ''
  if (url !== '') Material.setBasicMaterial(side.face, { texture: Material.Texture.Common({ src: url }) })
}

function removeView(index: number, table: Entity) {
  const view = views.get(index)
  if (view === undefined) return
  for (const id of view.timers) timers.clearTimeout(id)
  engine.removeEntityWithChildren(view.root)
  views.delete(index)
  setFightTableMarkerVisible(table, true)
}

function after(view: TableView, seconds: number, run: () => void) {
  view.timers.push(timers.setTimeout(run, seconds * 1000))
}

// Plays the next queued round's clash, or, with none left and the fight over, its result.
function playNext(index: number, table: Entity, view: TableView) {
  if (view.clashing || view.over) return
  const round = view.queue.shift()
  if (round === undefined) {
    if (view.resultText === '') return
    view.over = true
    setSign(view.result, view.resultText, GOLD)
    after(view, RESULT_HOLD_MS / 1000, () => removeView(index, table))
    return
  }
  view.clashing = true
  setSign(view.result, '', GOLD)
  setSign(view.clashAttackerLabel, '', GOLD)
  setSign(view.clashDefenderLabel, '', GOLD)
  setMonster(view.clashAttacker, round.attacker)
  VisibilityComponent.getMutable(view.clashAttacker).visible = true
  VisibilityComponent.getMutable(view.clashDefender).visible = true
  popTo(view.clashAttacker, CLASH_CARD_SCALE, true)
  popTo(view.clashDefender, CLASH_CARD_SCALE, true)
  after(view, CLASH_REVEAL_S, () => {
    if (round.defender !== -1) setMonster(view.clashDefender, round.defender)
    popTo(view.clashDefender, CLASH_CARD_SCALE, true)
  })
  after(view, CLASH_HIT_S, () => {
    rush(view.clashAttacker, -CLASH_X, -CLASH_HIT_X, EasingFunction.EF_EASEINQUAD)
    rush(view.clashDefender, CLASH_X, CLASH_HIT_X, EasingFunction.EF_EASEINQUAD)
  })
  // The crash: the winner on to the middle, the loser off (both back on a draw).
  after(view, CLASH_HIT_S + CLASH_RUSH_MS / 1000, () => {
    if (round.winner === 'draw') {
      rush(view.clashAttacker, -CLASH_HIT_X, -CLASH_X, EasingFunction.EF_EASEOUTQUAD)
      rush(view.clashDefender, CLASH_HIT_X, CLASH_X, EasingFunction.EF_EASEOUTQUAD)
      return
    }
    const attackerWon = round.winner === 'attacker'
    const [winner, loser] = attackerWon ? [view.clashAttacker, view.clashDefender] : [view.clashDefender, view.clashAttacker]
    const direction = attackerWon ? 1 : -1 // the loser's side
    rush(winner, -direction * CLASH_HIT_X, 0, EasingFunction.EF_EASEOUTQUAD, CLASH_SETTLE_S * 1000)
    Tween.deleteFrom(loser)
    view.falling = { entity: loser, direction, time: 0 }
  })
  after(view, CLASH_RESULT_S, () => {
    showClashSide(view.clashAttacker, view.clashAttackerLabel, round.attacker, round.winner, 'attacker')
    showClashSide(view.clashDefender, view.clashDefenderLabel, round.defender, round.winner, 'defender')
    setSign(view.clashWhy, explain(round), GOLD)
  })
  after(view, TABLE_CLASH_DURATION_S, () => {
    renewClashCards(view)
    setSign(view.clashAttackerLabel, '', GOLD)
    setSign(view.clashDefenderLabel, '', GOLD)
    setSign(view.clashWhy, '', GOLD)
    showInRow(view, round)
    view.clashing = false
    playNext(index, table, view)
  })
}

function showClashSide(card: Entity, label: Sign, slot: number, winner: string, side: 'attacker' | 'defender') {
  if (winner === 'draw') return setSign(label, t('fight.drawCaps'), Color4.White())
  if (winner === side) {
    popTo(card, CLASH_CARD_SCALE * WIN_SCALE, false)
    setSign(label, t('fight.win'), GOLD)
  } else {
    if (slot !== -1) setMonster(card, slot, LOSER_GLOW)
    setSign(label, t('fight.lose'), RED)
  }
}

// Why the round went that way. The table only hears the slots and the winner, so the rule is worked
// out again here (shared/combat.ts resolveMatchUp); captures aren't sent, so that case has no numbers.
function explain(round: Round): string {
  if (round.attacker === -1 || round.defender === -1) return ''
  const slots = round.winner === 'defender' ? [round.defender, round.attacker] : [round.attacker, round.defender]
  const [best, worst] = slots.map((slot) => ({ type: getMonsterType(slot), level: monsterLevel(slot) }))
  if (fightLevel(best, worst) !== fightLevel(worst, best)) return explainLevels(best, worst)
  return t(round.winner === 'draw' ? 'explain.tableDraw' : 'explain.tablePower', { level: fightLevel(best, worst) })
}

// The clash's loser knocked off the table, spinning, hidden once it's down. Its group lies face up, so -Z is up.
function fall(view: TableView, falling: Falling, dt: number) {
  falling.time += dt
  const t = Math.min(1, falling.time / CLASH_FALL_S)
  const transform = Transform.getMutable(falling.entity)
  transform.position = Vector3.create(falling.direction * (CLASH_HIT_X + CLASH_KNOCK_X * t), 0, CLASH_DROP * t * t - CLASH_RISE * t)
  transform.rotation = Quaternion.fromEulerDegrees(0, 0, -falling.direction * CLASH_SPINS * 360 * t)
  if (t < 1) return
  VisibilityComponent.createOrReplace(falling.entity, { visible: false })
  view.falling = null
}

// A round over: its two cards turn over in the row, the winner grown, the loser dimmed.
function showInRow(view: TableView, round: Round) {
  updateCard(view.cards[round.index], round.attacker, round.winner, 'attacker')
  updateCard(view.cards[3 + round.index], round.defender, round.winner, 'defender')
}

function updateCard(card: CardView, slot: number, winner: string, side: 'attacker' | 'defender') {
  if (slot !== card.slot) {
    card.slot = slot
    if (slot === -1) setBack(card.entity)
    else setMonster(card.entity, slot)
    popTo(card.entity, 1, true)
  }
  if (slot === -1 || winner === card.winner) return
  card.winner = winner
  if (winner === side) popTo(card.entity, WIN_SCALE, false)
  else if (winner !== 'draw') setMonster(card.entity, slot, LOSER_GLOW)
}

// Scales a card from nothing (a fresh reveal: it opens sideways) or its current size to scale x
// its base size (a row card's; the clash cards pass their bigger scale).
function popTo(entity: Entity, scale: number, fromZero: boolean) {
  const end = Vector3.create(CARD_WIDTH * scale, CARD_HEIGHT * scale, 1)
  const start = fromZero ? Vector3.create(0, CARD_HEIGHT * scale, 1) : Transform.get(entity).scale
  Tween.createOrReplace(entity, { duration: POP_MS, easingFunction: EasingFunction.EF_EASEOUTBACK, mode: Tween.Mode.Scale({ start, end }) })
}

function rush(entity: Entity, fromX: number, toX: number, easingFunction: EasingFunction, durationMs: number = CLASH_RUSH_MS) {
  Tween.createOrReplace(entity, {
    duration: durationMs,
    easingFunction,
    mode: Tween.Mode.Move({ start: Vector3.create(fromX, 0, 0), end: Vector3.create(toX, 0, 0) })
  })
}

function createPlane(parent: Entity, x: number, y: number, width: number, height: number): Entity {
  const entity = engine.addEntity()
  Transform.create(entity, { parent, position: Vector3.create(x, y, 0), scale: Vector3.create(width, height, 1) })
  MeshRenderer.setPlane(entity)
  return entity
}

function setBack(entity: Entity) {
  Material.setPbrMaterial(entity, { albedoColor: BACK_COLOR, emissiveColor: BACK_GLOW, emissiveIntensity: 0.6 })
}

// The monster's cell of its collection's sprite sheet, as in prizeChase (V=0 is the texture's
// bottom, so the row is flipped). glow below 1 dims it (a lost round).
function setMonster(entity: Entity, slot: number, glow: number = 1) {
  const collection = getCollectionForSlot(slot)
  const index = slot - collection.start
  const cols = collection.prizeGridCols
  const rows = collection.prizeGridRows
  const texture = Material.Texture.Common({
    src: collection.prizeImage,
    offset: Vector2.create((index % cols) / cols, (rows - Math.floor(index / cols) - 1) / rows),
    tiling: Vector2.create(1 / cols, 1 / rows)
  })
  Material.setPbrMaterial(entity, {
    texture,
    transparencyMode: MaterialTransparencyMode.MTM_ALPHA_TEST,
    alphaTest: 0.5,
    emissiveTexture: texture,
    emissiveColor: Color3.White(),
    emissiveIntensity: glow
  })
}

// A text on both sides of a coloured plate, the back one turned 180 degrees: the fight faces one way, but
// players stand all around the table. Hidden while it has no text.
function createSign(parent: Entity, x: number, y: number, fontSize: number): Sign {
  const plate = engine.addEntity()
  Transform.create(plate, { parent, position: Vector3.create(x, y, 0) })
  MeshRenderer.setBox(plate)
  Material.setBasicMaterial(plate, { diffuseColor: HUD_PANEL_BACKGROUND, castShadows: false })
  VisibilityComponent.create(plate, { visible: false })
  // A text reads right from its -Z side.
  const texts = [-1, 1].map((side) => {
    const entity = engine.addEntity()
    Transform.create(entity, {
      parent,
      position: Vector3.create(x, y, side * PLATE_TEXT_Z),
      rotation: Quaternion.fromEulerDegrees(0, side === 1 ? 180 : 0, 0)
    })
    TextShape.create(entity, { text: '', font: Font.F_SANS_SERIF, fontSize, textColor: Color4.White(), outlineColor: Color4.Black(), outlineWidth: 0.2 })
    return entity
  })
  return { plate, texts, fontSize }
}

function setSign(sign: Sign, text: string, color: Color4) {
  for (const entity of sign.texts) {
    const shape = TextShape.getMutable(entity)
    shape.text = text
    shape.textColor = color
  }
  const em = sign.fontSize / 10 // metres: a TextShape's size 10 is 1 m
  const lines = text.split('\n')
  const widthEm = Math.max(...lines.map(measureEm)) + 2 * PLATE_MARGIN_EM
  Transform.getMutable(sign.plate).scale = Vector3.create(widthEm * em, lines.length * PLATE_LINE_EM * em, PLATE_DEPTH)
  VisibilityComponent.getMutable(sign.plate).visible = text !== ''
}

// About how wide a line is in the sans-serif font, in ems: the scene can't measure text.
function measureEm(line: string): number {
  let width = 0
  for (const char of line) width += /[ .,:;!'|()\[\]iljtfrI-]/.test(char) ? 0.32 : /[A-Zmw+]/.test(char) ? 0.74 : 0.57
  return width
}
