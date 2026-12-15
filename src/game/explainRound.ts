import { type FightMonster, TYPE_BONUS, fightLevel, typeBeats } from '../shared/combat'
import { t, typeName } from '../i18n'

type TypeAndLevel = Pick<FightMonster, 'type' | 'level'>

// Why `best` beat `worst` on level, with the type bonus already in the numbers.
export function explainLevels(best: TypeAndLevel, worst: TypeAndLevel): string {
  const vars = { best: fightLevel(best, worst), worst: fightLevel(worst, best), bonus: TYPE_BONUS }
  if (best.type === worst.type) return t('explain.sameType', vars)
  if (typeBeats(best.type) === worst.type) return t('explain.bonusWins', { ...vars, type: typeName(best.type) })
  return t('explain.bonusLoses', { ...vars, type: typeName(worst.type) })
}
