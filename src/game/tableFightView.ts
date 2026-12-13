import {
  Billboard,
  BillboardMode,
  EasingFunction,
  Entity,
  Font,
  Material,
  MaterialTransparencyMode,
  MeshRenderer,
  TextShape,
  Transform,
  Tween,
  engine
} from '@dcl/sdk/ecs'
import { Color3, Color4, Vector2, Vector3 } from '@dcl/sdk/math'
import { timers } from '@dcl-sdk/utils'
import { room } from '../shared/messages'
import { getCollectionForSlot } from './collections'
import { monsterLevel } from '../shared/combat'
import { fightTables, setFightTableMarkerVisible } from './fightTables'

// The 3D side of a fight, seen by everyone around the table: over it, facing the camera, the
// attacker's three cards on the left and the defender's on the right, names over each side. A card
// sits face down until its round is played, then pops open on the monster; the round's winner grows
// and the loser dims. At the end the result shows over the cards for a few seconds, then it all goes.
// The server sends what's on each table (tableFight); this only draws it.
// PLACEHOLDER ART: plain coloured planes for the card backs until the card art lands.

const GROUP_Y = 1.7
const CARD_WIDTH = 0.42
const CARD_HEIGHT = 0.52
const CARD_GAP = 0.08
const SIDE_GAP = 0.5 // from the centre to each side's first card
const NAME_Y = 0.52
const RESULT_Y = 0.95
const LEVEL_Y = -0.36
const POP_MS = 250
const WIN_SCALE = 1.2
const RESULT_HOLD_MS = 6000
const TEXT_SIZE = 2.2
const RESULT_TEXT_SIZE = 3.5
const BACK_COLOR = Color4.create(0.25, 0.15, 0.08, 1)
const BACK_GLOW = Color3.create(0.6, 0.42, 0.12)
const GOLD = Color4.create(1, 0.78, 0.2, 1)

interface CardView {
  entity: Entity
  level: Entity
  slot: number // -1 = face down
  winner: string // the round's winner once known
}

interface TableView {
  group: Entity
  attackerName: Entity
  defenderName: Entity
  result: Entity
  cards: CardView[] // 0-2 attacker, 3-5 defender
  hideTimer: number
}

const views = new Map<number, TableView>()

export function setupTableFightView() {
  room.onMessage('tableFight', (data) => {
    const table = fightTables[data.table]
    if (table === undefined) return
    const view = views.get(data.table) ?? createView(table)
    views.set(data.table, view)
    if (view.hideTimer !== -1) timers.clearTimeout(view.hideTimer)
    view.hideTimer = -1
    if (data.result === 'cancel') return removeView(data.table, table)
    setText(view.attackerName, data.attackerName, Color4.White())
    setText(view.defenderName, data.defenderName, Color4.White())
    for (let i = 0; i < 3; i++) {
      updateCard(view.cards[i], data.attacker[i] ?? -1, data.winners[i] ?? '', 'attacker')
      updateCard(view.cards[3 + i], data.defender[i] ?? -1, data.winners[i] ?? '', 'defender')
    }
    const result = data.result === '' ? '' : data.result === 'draw' ? 'Draw' : `${data.result === 'attacker' ? data.attackerName : data.defenderName} wins!`
    setText(view.result, result, GOLD)
    setFightTableMarkerVisible(table, false)
    if (data.result !== '') view.hideTimer = timers.setTimeout(() => removeView(data.table, table), RESULT_HOLD_MS)
  })
  room.send('requestTableFights', {})
}

function createView(table: Entity): TableView {
  const group = engine.addEntity()
  Transform.create(group, { parent: table, position: Vector3.create(0, GROUP_Y, 0) })
  Billboard.create(group, { billboardMode: BillboardMode.BM_Y })
  const cards: CardView[] = []
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1
    const x = side * (SIDE_GAP + CARD_WIDTH / 2 + (i % 3) * (CARD_WIDTH + CARD_GAP))
    const entity = engine.addEntity()
    Transform.create(entity, { parent: group, position: Vector3.create(x, 0, 0), scale: Vector3.create(CARD_WIDTH, CARD_HEIGHT, 1) })
    MeshRenderer.setPlane(entity)
    setBack(entity)
    const level = createText(group, x, LEVEL_Y, TEXT_SIZE)
    cards.push({ entity, level, slot: -1, winner: '' })
  }
  const nameX = SIDE_GAP + CARD_WIDTH * 1.5 + CARD_GAP
  return {
    group,
    attackerName: createText(group, -nameX, NAME_Y, TEXT_SIZE),
    defenderName: createText(group, nameX, NAME_Y, TEXT_SIZE),
    result: createText(group, 0, RESULT_Y, RESULT_TEXT_SIZE),
    cards,
    hideTimer: -1
  }
}

function removeView(index: number, table: Entity) {
  const view = views.get(index)
  if (view === undefined) return
  engine.removeEntityWithChildren(view.group)
  views.delete(index)
  setFightTableMarkerVisible(table, true)
}

function updateCard(card: CardView, slot: number, winner: string, side: 'attacker' | 'defender') {
  if (slot !== card.slot) {
    card.slot = slot
    if (slot === -1) setBack(card.entity)
    else setMonster(card.entity, slot)
    setText(card.level, slot === -1 ? '' : `Lv${monsterLevel(slot)}`, Color4.White())
    popTo(card.entity, 1, true)
  }
  if (slot === -1 || winner === card.winner) return
  card.winner = winner
  if (winner === side) popTo(card.entity, WIN_SCALE, false)
  else if (winner !== 'draw') setMonster(card.entity, slot, 0.3)
}

// Scales the card from nothing (a fresh reveal) or its current size to scale x its base size.
function popTo(entity: Entity, scale: number, fromZero: boolean) {
  const end = Vector3.create(CARD_WIDTH * scale, CARD_HEIGHT * scale, 1)
  const start = fromZero ? Vector3.create(0, CARD_HEIGHT, 1) : Transform.get(entity).scale
  Tween.createOrReplace(entity, { duration: POP_MS, easingFunction: EasingFunction.EF_EASEOUTBACK, mode: Tween.Mode.Scale({ start, end }) })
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

function createText(parent: Entity, x: number, y: number, fontSize: number): Entity {
  const entity = engine.addEntity()
  Transform.create(entity, { parent, position: Vector3.create(x, y, 0) })
  TextShape.create(entity, { text: '', font: Font.F_SANS_SERIF, fontSize, textColor: Color4.White(), outlineColor: Color4.Black(), outlineWidth: 0.2 })
  return entity
}

function setText(entity: Entity, text: string, color: Color4) {
  const shape = TextShape.getMutable(entity)
  shape.text = text
  shape.textColor = color
}
