import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { BODY_PADDING_PX, getCanvasMainWidthPx } from '../layout'
import { closeInventory, codexCollectionIndex, codexSelectedSlot, getDefaultCodexSlot, selectCodexSlot, stepCodexCollection } from '../../game/gameFlow'
import { RESOLVED_COLLECTIONS } from '../../game/collections'
import { getMonsterType } from '../../game/monsters'
import { isMonsterCaught } from '../MonsterCard'
import { Window } from '../Window'
import { GameText } from '../GameText'
import { CollectionHeader } from '../codex/CollectionHeader'
import { MonsterDetails } from '../codex/MonsterDetails'
import { MonsterTypeRow } from '../codex/MonsterTypeRow'
import {
  CODEX_COLUMN_GAP_PX,
  CODEX_FULL_SCREEN_MARGIN_PX,
  CODEX_DIVIDER_PX,
  CODEX_LINE,
  CODEX_TEXT,
  CODEX_TITLE_FONT_PX,
  CODEX_TYPE_ORDER,
  getCodexContentHeightPx,
  getCodexDetailsWidthPx,
  getCodexGridWidthPx,
  getCodexTitleRowHeightPx,
  getCodexThumbSizePx,
  getCodexWidthPx
} from '../codex/codexStyle'

// Monster Codex (CodexWindow), one collection at a time: "Monster Codex" centred on top, then two
// columns:
// - left: the selected monster's details (MonsterDetails), always open;
// - right: the collection's banner (CollectionHeader), then its monsters in one row per combat type
//   (MonsterTypeRow: Strength, Instinct, Focus), as same-size thumbnails (MonsterThumbnail). On the
//   right because that's where the thumb taps on mobile.
// Tapping a thumbnail selects it; opening the Codex or changing collection selects the
// collection's first monster caught (gameFlow.ts getDefaultCodexSlot).
// Wider than canvas_main, the column the other windows open in: it sits over the body, centred on
// it, like the Weekly Rewards panel (MemoryMatchUi.tsx), at its own width (codexStyle.ts).
// fullScreen (mobile): over the whole screen instead, with only a thin margin round it.
export function CodexScreen(props: { fullScreen?: boolean }) {
  const collection = RESOLVED_COLLECTIONS[codexCollectionIndex] ?? RESOLVED_COLLECTIONS[0]
  const selected =
    codexSelectedSlot !== null && codexSelectedSlot >= collection.start && codexSelectedSlot <= collection.end
      ? codexSelectedSlot
      : getDefaultCodexSlot(codexCollectionIndex)
  const slotsByType = CODEX_TYPE_ORDER.map((type) => {
    const slots: number[] = []
    for (let slot = collection.start; slot <= collection.end; slot++) if (getMonsterType(slot) === type) slots.push(slot)
    return { type, slots }
  })
  let caught = 0
  for (let slot = collection.start; slot <= collection.end; slot++) if (isMonsterCaught(slot)) caught++
  const thumbSizePx = getCodexThumbSizePx(Math.max(...slotsByType.map((row) => row.slots.length)))
  const widthPx = getCodexWidthPx()
  const contentHeightPx = getCodexContentHeightPx()
  const margin = props.fullScreen === true ? CODEX_FULL_SCREEN_MARGIN_PX : BODY_PADDING_PX
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: 0, left: props.fullScreen === true ? 0 : (getCanvasMainWidthPx() - widthPx) / 2 },
        width: props.fullScreen === true ? '100%' : widthPx,
        height: '100%',
        padding: { top: margin, bottom: margin },
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <UiEntity uiTransform={{ width: widthPx, flexShrink: 0 }}>
        <Window onClose={closeInventory} minHeight="0%">
          <UiEntity uiTransform={{ width: '100%', height: getCodexTitleRowHeightPx(), flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
            <GameText text="Monster Codex" color={CODEX_TEXT} fontSize={CODEX_TITLE_FONT_PX} />
          </UiEntity>
          <UiEntity uiTransform={{ width: '100%', height: contentHeightPx, flexDirection: 'row', flexShrink: 0 }}>
            <UiEntity uiTransform={{ width: getCodexDetailsWidthPx(), height: '100%', flexShrink: 0 }}>
              <MonsterDetails slot={selected} />
            </UiEntity>
            <UiEntity
              uiTransform={{ width: CODEX_DIVIDER_PX, height: '100%', flexShrink: 0, margin: { left: CODEX_COLUMN_GAP_PX, right: CODEX_COLUMN_GAP_PX } }}
              uiBackground={{ color: CODEX_LINE }}
            />
            <UiEntity uiTransform={{ width: getCodexGridWidthPx(), height: '100%', flexDirection: 'column', flexShrink: 0 }}>
              <CollectionHeader collection={collection} collectionIndex={codexCollectionIndex} caught={caught} onStep={stepCodexCollection} />
              {slotsByType.map(({ type, slots }) => MonsterTypeRow({ type, slots, thumbSizePx, selectedSlot: selected, onSelect: selectCodexSlot }))}
            </UiEntity>
          </UiEntity>
        </Window>
      </UiEntity>
    </UiEntity>
  )
}
