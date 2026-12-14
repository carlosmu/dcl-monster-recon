import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { DEFAULT_COLLECTION_STYLE, RARITY_COLORS } from './codexStyle'

// A rarity's icon. PLACEHOLDER ART: a small square in the rarity's colour, until the gem sprites
// are in an atlas; swap its uiBackground for the sprite here and nothing around it moves.
export function RarityIcon(props: { rarity: string; sizePx: number }) {
  const { rarity, sizePx } = props
  return (
    <UiEntity
      uiTransform={{ width: sizePx, height: sizePx, flexShrink: 0, borderRadius: 3 }}
      uiBackground={{ color: RARITY_COLORS[rarity] ?? DEFAULT_COLLECTION_STYLE.color }}
    />
  )
}
