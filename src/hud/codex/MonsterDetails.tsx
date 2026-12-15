import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { getCollectionForSlot, levelInCollection } from '../../game/collections'
import { canPlayCodexLevel, isCheckpointUnlocked, playCodexLevel, playerInPlayArea } from '../../game/gameFlow'
import { getMonsterCaptures, getMonsterLevel, getMonsterType } from '../../game/monsters'
import { MAX_POWER, type MonsterType, monsterPower, typeBeatenBy, typeBeats } from '../../shared/combat'
import { ACCENT_COLOR, CTA_BORDER_COLOR, CTA_COLOR } from '../layout'
import { ATLAS_02_IMAGE, LOCKED_PRIZE_TINT, LOCK_ICON_UVS, getUvsForPrizeQuadrant } from '../atlas'
import { GameText, TEXT_BROWN, TEXT_IVORY } from '../GameText'
import { isMonsterCaught } from '../MonsterCard'
import { TypeIcon } from './TypeIcon'
import {
  CODEX_POWER_BAR_HEIGHT_PX,
  CODEX_POWER_SEGMENT_GAP_PX,
  CODEX_PROGRESS_TRACK,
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
  CODEX_SPACING_PX,
  CODEX_TEXT,
  CODEX_TEXT_SOFT,
  CODEX_THUMB_RADIUS_PX,
  CODEX_TYPE_ICON_PX,
  PORTRAIT_ASPECT,
  getCodexPortraitHeightPx
} from './codexStyle'
import { t, monsterName, typeName } from '../../i18n'

// The Codex's details column, always open on the selected monster: big portrait, name, type, level and power, what its type beats and loses to, and PLAY LEVEL N for the Memory
// Match level that awards it. A monster not caught yet shows its silhouette, "???", "Not collected
// yet" and the level to catch it on instead of level and captures.
// A monster's level is fixed (its number in its collection, shared/combat.ts monsterLevel), so
// there is no progress bar towards a next one.
export function MonsterDetails(props: { slot: number }) {
  const { slot } = props
  const collection = getCollectionForSlot(slot)
  const caught = isMonsterCaught(slot)
  const type = getMonsterType(slot)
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
      <GameText text={caught ? monsterName(slot) : '???'} color={CODEX_TEXT} fontSize={CODEX_NAME_FONT_PX} uiTransform={{ margin: { top: CODEX_SPACING_PX } }} />
      <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { top: CODEX_SPACING_PX } }}>
        <TypeIcon type={type} sizePx={CODEX_TYPE_ICON_PX} />
        <GameText text={typeName(type)} color={CODEX_TEXT} fontSize={CODEX_INFO_FONT_PX} uiTransform={{ margin: { left: 6 } }} />
      </UiEntity>
      {caught ? (
        <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', margin: { top: CODEX_SPACING_PX } }}>
          <GameText text={t('level.name', { level: getMonsterLevel(slot) })} color={CODEX_TEXT} fontSize={CODEX_INFO_FONT_PX} align="left" />
          {renderPowerBar(monsterPower(captures))}
        </UiEntity>
      ) : (
        <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', margin: { top: CODEX_SPACING_PX } }}>
          <GameText text={t('codex.notCollected')} color={CODEX_TEXT} fontSize={CODEX_INFO_FONT_PX} />
          <GameText text={t('codex.catchOn', { level: levelInCollection(slot) })} color={CODEX_TEXT_SOFT} fontSize={CODEX_INFO_FONT_PX} uiTransform={{ margin: { top: CODEX_SPACING_PX } }} />
        </UiEntity>
      )}
      <UiEntity
        uiTransform={{ width: '100%', height: CODEX_DIVIDER_PX, flexShrink: 0, margin: { top: 2 * CODEX_SPACING_PX, bottom: CODEX_SPACING_PX } }}
        uiBackground={{ color: CODEX_LINE }}
      />
      {renderMatchup(t('codex.strong'), typeBeats(type))}
      {renderMatchup(t('codex.weak'), typeBeatenBy(type))}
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
        <GameText text={typeName(type)} color={CODEX_TEXT} fontSize={CODEX_INFO_FONT_PX} uiTransform={{ margin: { left: 6 } }} />
      </UiEntity>
    </UiEntity>
  )
}

// "Power [##########] 3/10": the monster's captures up to MAX_POWER, one segment each, so replaying
// its level to catch it again visibly fills the bar.
function renderPowerBar(power: number) {
  return (
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', alignItems: 'center', margin: { top: CODEX_SPACING_PX } }}>
      <GameText text={t('common.power')} color={CODEX_TEXT} fontSize={CODEX_INFO_FONT_PX} />
      <UiEntity uiTransform={{ flexGrow: 1, height: CODEX_POWER_BAR_HEIGHT_PX, flexDirection: 'row', margin: { left: 10, right: 10 } }}>
        {Array.from({ length: MAX_POWER }, (_, i) => (
          <UiEntity
            key={`power-${i}`}
            uiTransform={{ flexGrow: 1, height: '100%', margin: { left: i === 0 ? 0 : CODEX_POWER_SEGMENT_GAP_PX }, borderRadius: 3 }}
            uiBackground={{ color: i < power ? ACCENT_COLOR : CODEX_PROGRESS_TRACK }}
          />
        ))}
      </UiEntity>
      <GameText text={`${power}/${MAX_POWER}`} color={CODEX_TEXT} fontSize={CODEX_INFO_FONT_PX} />
    </UiEntity>
  )
}

// Amber, like Collect, when the level can be played; grey otherwise - with a padlock while the level is
// locked, or asking to walk into the camp (the Collect button's area) when that's what's missing.
function renderPlayButton(slot: number) {
  const level = levelInCollection(slot)
  const enabled = canPlayCodexLevel(slot)
  const locked = !isCheckpointUnlocked(slot + 1)
  // Caught already: replaying catches it again, one more point of power until it's full.
  const play = !isMonsterCaught(slot)
    ? t('level.play', { level })
    : monsterPower(getMonsterCaptures(slot)) < MAX_POWER
      ? t('codex.replayPower')
      : t('codex.replay', { level })
  const label = !locked && !playerInPlayArea ? t('codex.goToCamp') : play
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
        borderRadius: CODEX_PLAY_HEIGHT_PX / 4,
        borderWidth: 3,
        borderColor: enabled ? CTA_BORDER_COLOR : CODEX_PLAY_DISABLED
      }}
      uiBackground={{ color: enabled ? CTA_COLOR : CODEX_PLAY_DISABLED }}
      onMouseDown={enabled ? () => playCodexLevel(slot) : undefined}
    >
      {locked && (
        <UiEntity
          uiTransform={{ width: CODEX_LOCK_ICON_PX, height: CODEX_LOCK_ICON_PX, flexShrink: 0, margin: { right: 8 } }}
          uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: LOCK_ICON_UVS }}
        />
      )}
      <GameText text={label} color={enabled ? TEXT_BROWN : TEXT_IVORY} fontSize={CODEX_PLAY_FONT_PX} />
    </UiEntity>
  )
}
