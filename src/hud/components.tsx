import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { NotificationEvent } from '../game/gameFlow'
import { getCollectionForSlot } from '../game/collections'
import { ATLAS_02_IMAGE, PRELOAD_TEXTURES, SPINNER_IMAGE, getUvsForPrizeQuadrant } from './atlas'
import { getSpinnerUvs } from './anim'
import { Color4 } from '@dcl/sdk/math'
import { SELECTOR_ARROW_FONT_SIZE_PX, SELECTOR_ARROW_SIZE_PX } from './layout'
import { GameText, TEXT_BROWN } from './GameText'
import { t, monsterName } from '../i18n'

// Second line of the notification - the action registered for the player named on the first line: its
// plain start and the highlighted rest (split at the texts' |).
export function getNotificationActionText(event: NotificationEvent): string[] {
  return getActionText(event).split('|')
}

function getActionText(event: NotificationEvent): string {
  switch (event.kind) {
    case 'points':
      return t('feed.points', { points: event.amount })
    case 'captured':
      return t('feed.caught', { monster: monsterName(event.checkpoint - 1) })
    case 'bestTime':
      return t('feed.bestTime')
  }
}

const SPINNER_COLOR = Color4.fromHexString('#FFD23F') // over the sprite's near-white rays

// heightPx defaults to widthPx (square/circular); pass a smaller value to squash it - the UV
// rotation math doesn't care about the element's own aspect ratio, it just spins elliptically.
export function renderSpinner(widthPx: number, heightPx: number = widthPx, color: Color4 = SPINNER_COLOR) {
  return (
    <UiEntity
      uiTransform={{ width: widthPx, height: heightPx, flexShrink: 0 }}
      uiBackground={{ textureMode: 'stretch', texture: { src: SPINNER_IMAGE, wrapMode: 'clamp' }, uvs: getSpinnerUvs(), color }}
    />
  )
}

// A monster's prize-sheet icon at a given slot, sized by width - height is derived from the
// collection's own grid aspect (cols/rows) so non-square sheets don't squash the art. Used by the
// win-sequence toasts (find-the-monster / monster-collected).
export function renderMonsterIcon(slot: number, widthPx: number) {
  const collection = getCollectionForSlot(slot)
  const heightPx = widthPx * (collection.prizeGridCols / collection.prizeGridRows)
  return (
    <UiEntity
      uiTransform={{ width: widthPx, height: heightPx, flexShrink: 0 }}
      uiBackground={{
        textureMode: 'stretch',
        texture: { src: collection.prizeImage },
        uvs: getUvsForPrizeQuadrant(slot - collection.start, collection.prizeGridCols, collection.prizeGridRows)
      }}
    />
  )
}

// A plain "<" / ">" either side of what it steps through (the Codex's
// collections, the rival selector's pages), like the fight hand's. They go round, so both always
// show; show false leaves an empty box of the same size, when there's nothing to step to.
export function renderArrow(direction: -1 | 1, onStep: (delta: number) => void, show: boolean = true) {
  return (
    <UiEntity
      key={direction}
      uiTransform={{ width: SELECTOR_ARROW_SIZE_PX, height: SELECTOR_ARROW_SIZE_PX, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}
      onMouseDown={show ? () => onStep(direction) : undefined}
    >
      {show && <GameText text={direction < 0 ? '<' : '>'} color={TEXT_BROWN} fontSize={SELECTOR_ARROW_FONT_SIZE_PX} />}
    </UiEntity>
  )
}

// Draws every PRELOAD_TEXTURES sheet once, at 1x1 px in the screen corner, so the renderer fetches
// and uploads them while the player is still walking around instead of on the frame the board or
// the prize reveal first needs them. The AssetLoad component in setupUi() asks for the same files,
// but only an actual draw guarantees the UI texture is resident - hence both. Unmounted after
// PRELOAD_WARMUP_SECONDS.
export const TexturePreloader = () => (
  <UiEntity
    uiTransform={{
      positionType: 'absolute',
      position: { top: 0, left: 0 },
      width: PRELOAD_TEXTURES.length,
      height: 1,
      flexDirection: 'row'
    }}
  >
    {PRELOAD_TEXTURES.map((src) => (
      <UiEntity
        key={src}
        uiTransform={{ width: 1, height: 1, flexShrink: 0 }}
        uiBackground={{ textureMode: 'stretch', texture: { src } }}
      />
    ))}
  </UiEntity>
)
