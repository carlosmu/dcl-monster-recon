import { type FightMonster, TYPE_BONUS, fightLevel, monsterPower, typeBeats } from '../shared/combat'
import { t, typeName } from '../i18n'

type TypeAndLevel = Pick<FightMonster, 'type' | 'level'>

// A round in a few characters, the attacker's number first: "12 - 9 · Strength +5" (whoever
// has the bonus, it's in their number), "12 - 9" with the same type, or "Power 3 - 1" when the levels tied.
export function summarizeRound(attacker: FightMonster, defender: FightMonster, reason: string): string {
  if (reason === 'captures') return `${t('common.power')} ${monsterPower(attacker.captures)} - ${monsterPower(defender.captures)}`
  const score = `${fightLevel(attacker, defender)} - ${fightLevel(defender, attacker)}`
  if (attacker.type === defender.type) return score
  return `${score} · ${typeName((typeBeats(attacker.type) === defender.type ? attacker : defender).type)} +${TYPE_BONUS}`
}

// Why `best` beat `worst` on level, with the type bonus already in the numbers.
export function explainLevels(best: TypeAndLevel, worst: TypeAndLevel): string {
  const vars = { best: fightLevel(best, worst), worst: fightLevel(worst, best), bonus: TYPE_BONUS }
  if (best.type === worst.type) return t('explain.sameType', vars)
  if (typeBeats(best.type) === worst.type) return t('explain.bonusWins', { ...vars, type: typeName(best.type) })
  return t('explain.bonusLoses', { ...vars, type: typeName(worst.type) })
}
