// Fight resolution (design/data-v2.md, section 4): one pure function for every fight, async and in
// person. No randomness and no engine state, so the same two teams always give the same result, and
// the server can compute it once and store it for replays. Shared so the client could preview it.

export type MonsterType = 'Strength' | 'Instinct' | 'Focus'

// A monster as it enters a fight: its level is frozen here, so a replay doesn't change when the
// monster levels up later.
export interface FightMonster {
  slot: number
  type: MonsterType
  level: number
}

// In fight order: 1st, 2nd, 3rd.
export type FightTeam = [FightMonster, FightMonster, FightMonster]

export type Side = 'attacker' | 'defender'

export interface MatchUp {
  attacker: FightMonster
  defender: FightMonster
  winner: Side | 'draw'
  // 'type': the type triangle decided it; 'level': same type, higher level; 'draw': same type and level.
  reason: 'type' | 'level' | 'draw'
}

export interface FightOutcome {
  matchUps: MatchUp[]
  winner: Side | 'none'
  // 'matchUps': more match-ups won; 'levelSum': match-ups tied, higher sum of the trio's levels;
  // 'none': everything tied, nobody wins.
  decidedBy: 'matchUps' | 'levelSum' | 'none'
}

// Strength beats Instinct, Instinct beats Focus, Focus beats Strength.
const BEATS: Record<MonsterType, MonsterType> = {
  Strength: 'Instinct',
  Instinct: 'Focus',
  Focus: 'Strength'
}

export function resolveMatchUp(attacker: FightMonster, defender: FightMonster): MatchUp {
  if (attacker.type !== defender.type) {
    return { attacker, defender, winner: BEATS[attacker.type] === defender.type ? 'attacker' : 'defender', reason: 'type' }
  }
  if (attacker.level !== defender.level) {
    return { attacker, defender, winner: attacker.level > defender.level ? 'attacker' : 'defender', reason: 'level' }
  }
  return { attacker, defender, winner: 'draw', reason: 'draw' }
}

// 1st vs 1st, 2nd vs 2nd, 3rd vs 3rd; whoever wins more match-ups wins. Provisional tie-breaks
// (GDD, final rules set in week 3): match-ups tied -> the higher sum of the trio's levels; equal
// sums -> nobody wins.
export function resolveFight(attackerTeam: FightTeam, defenderTeam: FightTeam): FightOutcome {
  const matchUps = attackerTeam.map((attacker, index) => resolveMatchUp(attacker, defenderTeam[index]))
  const attackerWins = matchUps.filter((m) => m.winner === 'attacker').length
  const defenderWins = matchUps.filter((m) => m.winner === 'defender').length
  if (attackerWins !== defenderWins) {
    return { matchUps, winner: attackerWins > defenderWins ? 'attacker' : 'defender', decidedBy: 'matchUps' }
  }
  const attackerSum = sumLevels(attackerTeam)
  const defenderSum = sumLevels(defenderTeam)
  if (attackerSum !== defenderSum) {
    return { matchUps, winner: attackerSum > defenderSum ? 'attacker' : 'defender', decidedBy: 'levelSum' }
  }
  return { matchUps, winner: 'none', decidedBy: 'none' }
}

function sumLevels(team: FightTeam): number {
  return team.reduce((sum, monster) => sum + monster.level, 0)
}
