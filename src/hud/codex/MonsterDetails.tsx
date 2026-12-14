import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { MONSTER_NAMES, getCollectionForSlot, levelInCollection } from '../../game/collections'
import { canPlayCodexLevel, isCheckpointUnlocked, playCodexLevel, playerInPlayArea } from '../../game/gameFlow'
import { getMonsterCaptures, getMonsterLevel, getMonsterRarity, getMonsterType } from '../../game/monsters'
import { type MonsterType, typeBeatenBy, typeBeats } from '../../shared/combat'
import { ATLAS_02_IMAGE, COLLECT_BUTTON_UVS, LOCKED_PRIZE_TINT, LOCK_ICON_UVS, getUvsForPrizeQuadrant } from '../atlas'
import { GameText } from '../GameText'
import { isMonsterCaught } from '../MonsterCard'
import { RarityIcon } from './RarityIcon'
import { TypeIcon } from './TypeIcon'
import {
  CODEX_DETAILS_BACKGROUND,
  CODEX_DETAILS_PADDING_PX,
  CODEX_DIVIDER_PX,
  CODEX_INFO_FONT_PX,
  CODEX_LINE,
  CODEX_LOCK_ICON_PX,
  CODEX_NAME_FONT_PX,
  CODEX_PLAY_DISABLED,
  CODEX_PLAY_FONT_PX,
  CODEX_PLAY_HEIGHT_PX,
  CODEX_RARITY_ICON_PX,
  CODEX_SPACING_PX,
  CODEX_TEXT,
  CODEX_TEXT_SOFT,
  CODEX_THUMB_RADIUS_PX,
  CODEX_TYPE_ICON_PX,
  PORTRAIT_ASPECT,
  getCodexPortraitHeightPx
} from './codexStyle'

// The Codex's right column, always open on the selected monster: big portrait, name, type and
// rarity, level and captures, what its type beats and loses to, and PLAY LEVEL N for the Memory
// Match level that awards it. A monster not caught yet shows its silhouette, "???", "Not collected
// yet" and the level to catch it on instead of level and captures.
// A monster's level is fixed (its number in its collection, shared/combat.ts monsterLevel), so
// there is no progress bar towards a next one.
export function MonsterDetails(props: { slot: number }) {
  const { slot } = props
  const collection = getCollectionForSlot(slot)
  const caught = isMonsterCaught(slot)
  const type = getMonsterType(slot)
  const rarity = getMonsterRarity(slot).label
  const portraitHeightPx = getCodexPortraitHeightPx()
  const captures = getMonsterCaptures(slot)
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: '100%',
        flexDirection: 'column',
        alignItems: 'center',
        padding: CODEX_DETAILS_PADDING_PX,
        borderWidth: 2,
        borderColor: CODEX_LINE,
        borderRadius: CODEX_THUMB_RADIUS_PX
      }}
      uiBackground={{ color: CODEX_DETAILS_BACKGROUND }}
    >
      <UiEntity
        uiTransform={{ width: portraitHeightPx * PORTRAIT_ASPECT, height: portraitHeightPx, flexShrink: 0 }}
        uiBackground={{
          textureMode: 'stretch',
          texture: { src: collection.prizeImage },
          color: caught ? undefined : LOCKED_PRIZE_TINT,
          uvs: getUvsForPrizeQuadrant(slot - collection.start, collection.prizeGridCols, collection.prizeGridRows)
        }}
      />
      <GameText text={caught ? (MONSTER_NAMES[slot] ?? 'Monster') : '???'} color={CODEX_TEXT} fontSize={CODEX_NAME_FONT_PX} uiTransform={{ margin: { top: CODEX_SPACING_PX } }} />
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { top: CODEX_SPACING_PX } }}>
        <TypeIcon type={type} sizePx={CODEX_TYPE_ICON_PX} />
        <GameText text={type} color={CODEX_TEXT} fontSize={CODEX_INFO_FONT_PX} uiTransform={{ margin: { left: 6 } }} />
        <GameText text="|" color={CODEX_TEXT_SOFT} fontSize={CODEX_INFO_FONT_PX} uiTransform={{ margin: { left: 10, right: 10 } }} />
        <RarityIcon rarity={rarity} sizePx={CODEX_RARITY_ICON_PX} />
        <GameText text={rarity} color={CODEX_TEXT} fontSize={CODEX_INFO_FONT_PX} uiTransform={{ margin: { left: 6 } }} />
      </UiEntity>
      {caught ? (
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between', margin: { top: CODEX_SPACING_PX } }}>
          <GameText text={`Level ${getMonsterLevel(slot)}`} color={CODEX_TEXT} fontSize={CODEX_INFO_FONT_PX} />
          <GameText text={`${captures} ${captures === 1 ? 'capture' : 'captures'}`} color={CODEX_TEXT} fontSize={CODEX_INFO_FONT_PX} />
        </UiEntity>
      ) : (
        <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', margin: { top: CODEX_SPACING_PX } }}>
          <GameText text="Not collected yet" color={CODEX_TEXT} fontSize={CODEX_INFO_FONT_PX} />
          <GameText text={`Catch it on level ${levelInCollection(slot)}`} color={CODEX_TEXT_SOFT} fontSize={CODEX_INFO_FONT_PX} uiTransform={{ margin: { top: CODEX_SPACING_PX } }} />
        </UiEntity>
      )}
      <UiEntity
        uiTransform={{ width: '100%', height: CODEX_DIVIDER_PX, flexShrink: 0, margin: { top: 2 * CODEX_SPACING_PX, bottom: CODEX_SPACING_PX } }}
        uiBackground={{ color: CODEX_LINE }}
      />
      {renderMatchup('Strong against', typeBeats(type))}
      {renderMatchup('Weak against', typeBeatenBy(type))}
      <UiEntity uiTransform={{ flexGrow: 1 }} />
      {renderPlayButton(slot)}
    </UiEntity>
  )
}

function renderMatchup(label: string, type: MonsterType) {
  return (
    <UiEntity key={label} uiTransform={{ width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', margin: { top: CODEX_SPACING_PX } }}>
      <GameText text={label} color={CODEX_TEXT_SOFT} fontSize={CODEX_INFO_FONT_PX} />
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
        <TypeIcon type={type} sizePx={CODEX_TYPE_ICON_PX} />
        <GameText text={type} color={CODEX_TEXT} fontSize={CODEX_INFO_FONT_PX} uiTransform={{ margin: { left: 6 } }} />
      </UiEntity>
    </UiEntity>
  )
}

// Green plank when the level can be played; grey otherwise - with a padlock while the level is
// locked, or asking to walk into the camp (the Collect button's area) when that's what's missing.
function renderPlayButton(slot: number) {
  const level = levelInCollection(slot)
  const enabled = canPlayCodexLevel(slot)
  const locked = !isCheckpointUnlocked(slot + 1)
  const label = !locked && !playerInPlayArea ? 'GO TO THE CAMP TO PLAY' : `PLAY LEVEL ${level}`
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: CODEX_PLAY_HEIGHT_PX,
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        margin: { top: 2 * CODEX_SPACING_PX },
        borderRadius: enabled ? 0 : CODEX_PLAY_HEIGHT_PX / 4
      }}
      uiBackground={enabled ? { textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: COLLECT_BUTTON_UVS } : { color: CODEX_PLAY_DISABLED }}
      onMouseDown={enabled ? () => playCodexLevel(slot) : undefined}
    >
      {locked && (
        <UiEntity
          uiTransform={{ width: CODEX_LOCK_ICON_PX, height: CODEX_LOCK_ICON_PX, flexShrink: 0, margin: { right: 8 } }}
          uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: LOCK_ICON_UVS }}
        />
      )}
      <GameText text={label} color={Color4.White()} fontSize={CODEX_PLAY_FONT_PX} />
    </UiEntity>
  )
}
