import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import {
  BATTLE_TEXT_FONT_SIZE_PX,
  MATCH_POPUP_BORDER_COLOR,
  SCREEN_SUBTITLE_FONT_SIZE_PX,
  SCREEN_TEXT_COLOR,
  TIMER_BAR_HEIGHT_PX,
  TIMER_BAR_TRACK_COLOR
} from '../layout'
import { closeChallenges } from '../../game/gameFlow'
import { challengeProgress, getTimeUntilResetText } from '../../game/challenges'
import { type ChallengeDef, WEEKLY_CHALLENGES } from '../../shared/challenges'
import { GameText, TEXT_BROWN } from '../GameText'
import { Window } from '../Window'

const BAR_WIDTH_PX = 260
const ROW_HEIGHT_PX = 64

// This week's challenges: collection ones (Memory Match) and battle ones apart, each with a bar and
// "2/3" (or "Done"), and the time until the Monday reset. Progress only, no reward yet.
export function ChallengesScreen() {
  return (
    <Window title="Weekly Challenges" onClose={closeChallenges} minHeight="80%">
      {renderSection('Collection', 'collection')}
      {renderSection('Battle', 'battle')}
      <GameText
        text={`Resets in ${getTimeUntilResetText()}`}
        color={TEXT_BROWN}
        fontSize={BATTLE_TEXT_FONT_SIZE_PX}
        uiTransform={{ margin: { top: 16 } }}
      />
    </Window>
  )
}

function renderSection(title: string, kind: ChallengeDef['kind']) {
  return (
    <UiEntity key={kind} uiTransform={{ width: '90%', flexDirection: 'column', alignItems: 'flex-start', flexShrink: 0, margin: { bottom: 12 } }}>
      <GameText text={title} color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} align="left" />
      {WEEKLY_CHALLENGES.map((challenge, index) => (challenge.kind === kind ? renderChallenge(challenge, challengeProgress[index] ?? 0) : null))}
    </UiEntity>
  )
}

function renderChallenge(challenge: ChallengeDef, progress: number) {
  const done = progress >= challenge.target
  return (
    <UiEntity
      key={challenge.id}
      uiTransform={{
        width: '100%',
        height: ROW_HEIGHT_PX,
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: { bottom: 1, top: 0, left: 0, right: 0 },
        borderColor: SCREEN_TEXT_COLOR
      }}
    >
      <GameText text={challenge.title} color={TEXT_BROWN} fontSize={BATTLE_TEXT_FONT_SIZE_PX + 4} align="left" uiTransform={{ width: 0, flexGrow: 1 }} />
      <UiEntity
        uiTransform={{ width: BAR_WIDTH_PX, height: TIMER_BAR_HEIGHT_PX, flexShrink: 0, borderRadius: TIMER_BAR_HEIGHT_PX / 2, margin: { right: 16 } }}
        uiBackground={{ color: TIMER_BAR_TRACK_COLOR }}
      >
        <UiEntity
          uiTransform={{ width: BAR_WIDTH_PX * Math.min(1, progress / challenge.target), height: '100%', borderRadius: TIMER_BAR_HEIGHT_PX / 2 }}
          uiBackground={{ color: MATCH_POPUP_BORDER_COLOR }}
        />
      </UiEntity>
      <GameText
        text={done ? 'Done' : `${progress}/${challenge.target}`}
        color={TEXT_BROWN}
        fontSize={BATTLE_TEXT_FONT_SIZE_PX + 4}
        align="right"
        uiTransform={{ width: 80 }}
      />
    </UiEntity>
  )
}
