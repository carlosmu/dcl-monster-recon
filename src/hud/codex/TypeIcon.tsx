import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import type { MonsterType } from '../../shared/combat'
import { GameText } from '../GameText'
import { TYPE_COLORS } from './codexStyle'

// A combat type's icon. PLACEHOLDER ART: a disc in the type's colour with its initial, until the
// sprites (Strength: crossed swords, Instinct: lightning bolt, Focus: eye) are in an atlas; swap
// the disc's uiBackground for the sprite here and nothing around it moves.
export function TypeIcon(props: { type: MonsterType; sizePx: number }) {
  const { type, sizePx } = props
  return (
    <UiEntity
      uiTransform={{ width: sizePx, height: sizePx, flexShrink: 0, borderRadius: sizePx / 2, alignItems: 'center', justifyContent: 'center' }}
      uiBackground={{ color: TYPE_COLORS[type] }}
    >
      <GameText text={type.charAt(0)} fontSize={Math.round(sizePx * 0.6)} color={Color4.White()} />
    </UiEntity>
  )
}
