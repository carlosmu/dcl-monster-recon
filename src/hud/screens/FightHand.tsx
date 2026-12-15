import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import {
  ACCENT_COLOR,
  CTA_BORDER_COLOR,
  CTA_BORDER_PX,
  CTA_COLOR,
  CANVAS_MAIN_PADDING_PX,
  HUD_PANEL_BACKGROUND,
  TIMER_BAR_FILL_COLOR,
  TIMER_BAR_LOW_COLOR,
  TIMER_BAR_TRACK_COLOR,
  getCanvasMainWidthPx
} from '../layout'
import { ATLAS_04_IMAGE, FIGHT_HAND_FADE_UVS, FIGHT_HAND_GLOW_UVS } from '../atlas'
import { currentFight, getHandCard, getHandNeighbor, getHandTypes, getPickTimeFraction, isPickingCard, playCard, selectHandType, stepHandCard } from '../../game/battle'
import { type MonsterType, monsterPower } from '../../shared/combat'
import { getMonsterLevel } from '../../game/monsters'
import { renderMonsterCard } from '../MonsterCard'
import { GameText, ShadowText, TEXT_BROWN, TEXT_IVORY, textIvory } from '../GameText'
import { TypeIcon } from '../codex/TypeIcon'
import { t, monsterName, typeName } from '../../i18n'


// Sizes on mobile, where the hand is 223 of the screen's 720 virtual px (31%). Desktop (1080 tall)
// draws it all DESKTOP_SCALE times bigger, 25% of the screen.
const DESKTOP_SCALE = 1.2
// Down: the types, the monsters, the pick's time bar, the picked one's line, and a margin to the screen's edge.
const TYPES_HEIGHT_PX = 36
const MONSTERS_HEIGHT_PX = 148 // the picked one sticks out 6px above and below: its sprite's margin
const TIME_BAR_MARGIN_PX = 4
const TIME_BAR_HEIGHT_PX = 5
const INFO_HEIGHT_PX = 26
const BOTTOM_MARGIN_PX = 4
const HAND_HEIGHT_PX = TYPES_HEIGHT_PX + MONSTERS_HEIGHT_PX + TIME_BAR_MARGIN_PX + TIME_BAR_HEIGHT_PX + INFO_HEIGHT_PX + BOTTOM_MARGIN_PX
const FADE_WIDTH_PX = 1100
// Across, from the middle: the picked monster, two on each side, an arrow, and on desktop Fight! on
// the right, a rounded rectangle (on mobile it's a circle, MobileFightButton).
const MAX_MONSTERS = 5
const MONSTER_WIDTH_PX = 61
const PICKED_SCALE = 2.1
const PICKED_WIDTH_PX = MONSTER_WIDTH_PX * PICKED_SCALE
const MONSTER_GAP_PX = 10
const GLOW_SIZE_PX = 225
const ARROW_WIDTH_PX = 76
const ARROW_CENTER_PX = PICKED_WIDTH_PX / 2 + 2 * (MONSTER_WIDTH_PX + MONSTER_GAP_PX) + ARROW_WIDTH_PX / 2
const TIME_BAR_WIDTH_PX = 320
const TIME_BAR_LOW_FRACTION = 1 / 3 // red from here: the last 10 seconds
const FIGHT_WIDTH_PX = 160
const FIGHT_HEIGHT_PX = 64
const FIGHT_RADIUS_PX = 14
const FIGHT_FONT_SIZE_PX = 38
const FIGHT_GAP_PX = 90 // from the arrow, so a tap meant for one does not land on the other
const FIGHT_CENTER_PX = ARROW_CENTER_PX + ARROW_WIDTH_PX / 2 + FIGHT_GAP_PX + FIGHT_WIDTH_PX / 2
// Mobile's Fight!: bigger than the native jump button but centred on it (then shifted left). The jump button's circle is in the mobile client's own layout (godot-explorer,
// joypad.tscn and hud_margins.tres), which uses the same 1600x720 canvas.
const JUMP_BUTTON_SIZE_PX = 156
const JUMP_BUTTON_RIGHT_PX = 108
const JUMP_BUTTON_BOTTOM_PX = 45
const MOBILE_FIGHT_SIZE_PX = 200
const MOBILE_FIGHT_FONT_SIZE_PX = 54
// How far left of the jump button's exact spot it sits.
const MOBILE_FIGHT_SHIFT_LEFT_PX = 40

const TYPE_FONT_SIZE_PX = 20
const TYPE_BUTTON_HEIGHT_PX = 30
const TYPE_PADDING_PX = 14
const TYPE_GAP_PX = 10
const INFO_FONT_SIZE_PX = 21
const INFO_GAP_PX = 12
const ARROW_FONT_SIZE_PX = 72
const FIGHT_DISABLED_COLOR = Color4.create(CTA_COLOR.r, CTA_COLOR.g, CTA_COLOR.b, 0.35)
const FIGHT_DISABLED_BORDER_COLOR = Color4.create(CTA_BORDER_COLOR.r, CTA_BORDER_COLOR.g, CTA_BORDER_COLOR.b, 0.35)

// A live fight's hand, at the bottom of the screen over a dark fade, low enough to leave the player
// in view: the types not played yet, the player's monsters of the picked type (strongest first) with
// the picked one in the middle, bigger and glowing, the time left to pick and its name, level and power under it, and Fight!,
// which plays it and waits while a round is turning over. Tapping another monster, or an arrow,
// brings it to the middle; when the time runs out the one in the middle is played (battle.ts
// updatePickTimer). The rounds show in the fight HUD at the top (FightHud).
export function FightHand() {
  const round = currentFight?.matchUps.length ?? 0
  const card = getHandCard()
  if (round >= 3 || card === null) return null
  const scale = isMobile() ? 1 : DESKTOP_SCALE
  const px = (size: number) => size * scale
  // The picked one and up to two each side; with an even count the extra one goes on the right.
  const shown = Math.min(card.count, MAX_MONSTERS)
  const firstOffset = -Math.floor((shown - 1) / 2)
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        // Down over canvas_main's bottom padding, to the screen's edge.
        position: { bottom: -CANVAS_MAIN_PADDING_PX, left: (getCanvasMainWidthPx() - px(FADE_WIDTH_PX)) / 2 },
        width: px(FADE_WIDTH_PX),
        height: px(HAND_HEIGHT_PX),
        flexDirection: 'column',
        alignItems: 'center'
      }}
      uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_04_IMAGE }, uvs: FIGHT_HAND_FADE_UVS }}
    >
      <UiEntity key="types" uiTransform={{ height: px(TYPES_HEIGHT_PX), flexShrink: 0, flexDirection: 'row' }}>
        {getHandTypes().map((type) => renderType(type, type === card.type, px))}
      </UiEntity>
      <UiEntity key="monsters" uiTransform={{ width: '100%', height: px(MONSTERS_HEIGHT_PX), flexShrink: 0 }}>
        {renderCentered('glow', 0, GLOW_SIZE_PX, GLOW_SIZE_PX, px, undefined, (
          <UiEntity uiTransform={{ width: '100%', height: '100%' }} uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_04_IMAGE }, uvs: FIGHT_HAND_GLOW_UVS }} />
        ))}
        {Array.from({ length: shown }, (_, i) => renderMonster(firstOffset + i, px))}
        {card.count > 1 && renderArrow('<', -1, px)}
        {card.count > 1 && renderArrow('>', 1, px)}
        {!isMobile() && renderCentered('fight', FIGHT_CENTER_PX, FIGHT_WIDTH_PX, FIGHT_HEIGHT_PX, px, undefined, renderFightButton(card.slot, px(FIGHT_WIDTH_PX), px(FIGHT_HEIGHT_PX), px(FIGHT_RADIUS_PX), px(FIGHT_FONT_SIZE_PX)))}
      </UiEntity>
      {renderTimeBar(px)}
      <UiEntity key="info" uiTransform={{ height: px(INFO_HEIGHT_PX), flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
        <GameText text={monsterName(card.slot)} fontSize={px(INFO_FONT_SIZE_PX)} />
        <GameText text={t('level.short', { level: getMonsterLevel(card.slot) })} fontSize={px(INFO_FONT_SIZE_PX)} color={ACCENT_COLOR} uiTransform={{ margin: { left: px(INFO_GAP_PX) } }} />
        <GameText text={`x${monsterPower(card.captures)}`} fontSize={px(INFO_FONT_SIZE_PX)} color={ACCENT_COLOR} uiTransform={{ margin: { left: px(INFO_GAP_PX) } }} />
      </UiEntity>
    </UiEntity>
  )
}

// Fight! on mobile: in the native jump button's place, which touchControls.ts hides during a fight.
// Outside canvas_main, against the screen's corner.
export function MobileFightButton() {
  const growPx = (MOBILE_FIGHT_SIZE_PX - JUMP_BUTTON_SIZE_PX) / 2 // past the jump button, on every side
  const round = currentFight?.matchUps.length ?? 0
  const card = getHandCard()
  if (!isMobile() || round >= 3 || card === null) return null
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { right: JUMP_BUTTON_RIGHT_PX + MOBILE_FIGHT_SHIFT_LEFT_PX - growPx, bottom: JUMP_BUTTON_BOTTOM_PX - growPx },
        width: MOBILE_FIGHT_SIZE_PX,
        height: MOBILE_FIGHT_SIZE_PX
      }}
    >
      {renderFightButton(card.slot, MOBILE_FIGHT_SIZE_PX, MOBILE_FIGHT_SIZE_PX, MOBILE_FIGHT_SIZE_PX / 2, MOBILE_FIGHT_FONT_SIZE_PX)}
    </UiEntity>
  )
}

// Fight! itself, gold: a rounded rectangle on desktop, a circle on mobile; dimmed while a round is turning over.
function renderFightButton(slot: number, widthPx: number, heightPx: number, radiusPx: number, fontSizePx: number) {
  const canPlay = isPickingCard()
  return (
    <UiEntity
      uiTransform={{
        width: widthPx,
        height: heightPx,
        flexShrink: 0,
        borderRadius: radiusPx,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: CTA_BORDER_PX,
        borderColor: canPlay ? CTA_BORDER_COLOR : FIGHT_DISABLED_BORDER_COLOR
      }}
      uiBackground={{ color: canPlay ? CTA_COLOR : FIGHT_DISABLED_COLOR }}
      onMouseDown={canPlay ? () => playCard(slot) : undefined}
    >
      <GameText text={t('fight.play')} color={canPlay ? TEXT_BROWN : textIvory(0.5)} fontSize={fontSizePx} />
    </UiEntity>
  )
}

type Scale = (size: number) => number

// A box in the monsters' row, its centre `centerPx` right of the hand's (unscaled px). Only the box
// takes the tap, not what's in it, so one tap never counts twice.
function renderCentered(key: string, centerPx: number, widthPx: number, heightPx: number, px: Scale, onPress: (() => void) | undefined, child: ReactEcs.JSX.Element) {
  return (
    <UiEntity
      key={key}
      uiTransform={{
        positionType: 'absolute',
        position: { left: px(FADE_WIDTH_PX / 2 + centerPx - widthPx / 2), top: px((MONSTERS_HEIGHT_PX - heightPx) / 2) },
        width: px(widthPx),
        height: px(heightPx),
        alignItems: 'center',
        justifyContent: 'center'
      }}
      onMouseDown={onPress}
    >
      {child}
    </UiEntity>
  )
}

// A type's button; the picked one, which the carousel shows, has a gold edge and gold text. The whole
// height of the row takes the tap.
function renderType(type: MonsterType, selected: boolean, px: Scale) {
  return (
    <UiEntity
      key={type}
      uiTransform={{ height: '100%', flexShrink: 0, alignItems: 'flex-start', padding: { left: px(TYPE_GAP_PX / 2), right: px(TYPE_GAP_PX / 2) } }}
      onMouseDown={() => selectHandType(type)}
    >
      <UiEntity
        uiTransform={{
          height: px(TYPE_BUTTON_HEIGHT_PX),
          flexShrink: 0,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          padding: { left: px(TYPE_PADDING_PX), right: px(TYPE_PADDING_PX) },
          borderRadius: px(TYPE_BUTTON_HEIGHT_PX / 2),
          borderWidth: 2,
          borderColor: selected ? ACCENT_COLOR : HUD_PANEL_BACKGROUND
        }}
        uiBackground={{ color: HUD_PANEL_BACKGROUND }}
      >
        <TypeIcon type={type} sizePx={px(TYPE_FONT_SIZE_PX)} />
        <GameText text={typeName(type)} fontSize={px(TYPE_FONT_SIZE_PX)} color={selected ? ACCENT_COLOR : TEXT_IVORY} uiTransform={{ margin: { left: px(6) } }} />
      </UiEntity>
    </UiEntity>
  )
}

// One monster, `offset` places from the picked one (0); tapping it picks it.
function renderMonster(offset: number, px: Scale) {
  const monster = getHandNeighbor(offset)
  if (monster === null) return null
  const widthPx = offset === 0 ? PICKED_WIDTH_PX : MONSTER_WIDTH_PX
  const centerPx = offset === 0 ? 0 : Math.sign(offset) * (PICKED_WIDTH_PX / 2 - MONSTER_WIDTH_PX / 2) + offset * (MONSTER_WIDTH_PX + MONSTER_GAP_PX)
  const onPress = offset === 0 ? undefined : () => stepHandCard(offset)
  return renderCentered(`monster-${offset}`, centerPx, widthPx, MONSTERS_HEIGHT_PX, px, onPress, renderMonsterCard(monster.slot, px(widthPx), undefined, monster.captures, 1, false, false))
}

// The time left to pick, emptying: green, then red for the last third. While no pick is due only its
// space stays.
function renderTimeBar(px: Scale) {
  const fraction = getPickTimeFraction()
  const radius = px(TIME_BAR_HEIGHT_PX / 2)
  return (
    <UiEntity
      key="time"
      uiTransform={{ width: px(TIME_BAR_WIDTH_PX), height: px(TIME_BAR_HEIGHT_PX), flexShrink: 0, margin: { top: px(TIME_BAR_MARGIN_PX) }, borderRadius: radius }}
      uiBackground={{ color: fraction === null ? Color4.Clear() : TIMER_BAR_TRACK_COLOR }}
    >
      {fraction !== null && (
        <UiEntity
          uiTransform={{ width: px(TIME_BAR_WIDTH_PX) * fraction, height: '100%', borderRadius: radius }}
          uiBackground={{ color: fraction > TIME_BAR_LOW_FRACTION ? TIMER_BAR_FILL_COLOR : TIMER_BAR_LOW_COLOR }}
        />
      )}
    </UiEntity>
  )
}

function renderArrow(label: string, delta: number, px: Scale) {
  return renderCentered(label, delta * ARROW_CENTER_PX, ARROW_WIDTH_PX, MONSTERS_HEIGHT_PX, px, () => stepHandCard(delta), <ShadowText text={label} fontSize={px(ARROW_FONT_SIZE_PX)} />)
}
