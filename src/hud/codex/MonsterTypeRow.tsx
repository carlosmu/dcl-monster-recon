import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import type { MonsterType } from '../../shared/combat'
import { GameText } from '../GameText'
import { isMonsterCaught } from '../MonsterCard'
import { MonsterThumbnail } from './MonsterThumbnail'
import { TypeIcon } from './TypeIcon'
import {
  CODEX_LINE,
  CODEX_ROW_FONT_PX,
  CODEX_ROW_GAP_PX,
  CODEX_ROW_HEADER_HEIGHT_PX,
  CODEX_TEXT,
  CODEX_THUMB_GAP_PX,
  CODEX_TYPE_ICON_PX
} from './codexStyle'
import { typeName } from '../../i18n'

// One combat type's row: "(S) Strength 5/7 ----" over its monsters, left-aligned, in slot order.
export function MonsterTypeRow(props: { type: MonsterType; slots: number[]; thumbSizePx: number; selectedSlot: number; onSelect: (slot: number) => void }) {
  const { type, slots, thumbSizePx, selectedSlot, onSelect } = props
  const caught = slots.filter(isMonsterCaught).length
  return (
    <UiEntity key={type} uiTransform={{ width: '100%', flexDirection: 'column', flexShrink: 0, margin: { bottom: CODEX_ROW_GAP_PX } }}>
      <UiEntity uiTransform={{ width: '100%', height: CODEX_ROW_HEADER_HEIGHT_PX, flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
        <TypeIcon type={type} sizePx={CODEX_TYPE_ICON_PX} />
        <GameText text={typeName(type)} color={CODEX_TEXT} fontSize={CODEX_ROW_FONT_PX} uiTransform={{ margin: { left: 8 } }} />
        <GameText text={`${caught}/${slots.length}`} color={CODEX_TEXT} fontSize={CODEX_ROW_FONT_PX} uiTransform={{ margin: { left: 10 } }} />
        <UiEntity uiTransform={{ flexGrow: 1, height: 2, margin: { left: 12 } }} uiBackground={{ color: CODEX_LINE }} />
      </UiEntity>
      <UiEntity uiTransform={{ width: '100%', flexDirection: 'row', justifyContent: 'flex-start', flexShrink: 0 }}>
        {slots.map((slot, index) => (
          <UiEntity key={slot} uiTransform={{ flexShrink: 0, margin: { right: index < slots.length - 1 ? CODEX_THUMB_GAP_PX : 0 } }}>
            <MonsterThumbnail slot={slot} sizePx={thumbSizePx} selected={slot === selectedSlot} onPress={() => onSelect(slot)} />
          </UiEntity>
        ))}
      </UiEntity>
    </UiEntity>
  )
}
