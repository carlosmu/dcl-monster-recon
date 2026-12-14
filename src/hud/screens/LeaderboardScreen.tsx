import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import {
  LEADERBOARD_AVATAR_SIZE_PX,
  LEADERBOARD_RANK_WIDTH_PX,
  LEADERBOARD_RESET_NOTE_FONT_SIZE_PX,
  LEADERBOARD_ROW_NAME_FONT_SIZE_PX,
  LEADERBOARD_ROW_SCORE_FONT_SIZE_PX,
  MATCH_POPUP_BACKGROUND,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_BORDER_PX,
  MATCH_POPUP_RADIUS_PX,
  SCREEN_SUBTITLE_FONT_SIZE_PX,
  SCREEN_TEXT_COLOR,
  SELECTOR_PROGRESS_HEIGHT_PX
} from '../layout'
import { DEBUG_BORDER_GREEN, DEBUG_BORDER_WHITE, DEBUG_LAYOUT_BORDERS } from '../../debugFlags'
import { FALLBACK_PROFILE_PIC_IMAGE } from '../atlas'
import { type LeaderboardEntry, type LeaderboardTab, closeLeaderboard, leaderboard, leaderboardSeason, leaderboardTab, setLeaderboardTab } from '../../game/gameFlow'
import { seasonFor, seasonStartMs } from '../../shared/seasons'
import { battleRanking, battleStats, rankingRankIndex, stepRankingRank } from '../../game/battle'
import { RANKS, getRankIndex } from '../../shared/stars'
import { GameText, TEXT_IVORY, TEXT_BROWN } from '../GameText'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import { renderCollectionArrow } from '../components'
import { Window } from '../Window'

const TAB_FONT_SIZE_PX = 26
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Rankings, in tabs: Memory Match (weekly points, as in V1), Season (the same points over the
// season, from Season 1 on) and Battle (stars gained since Monday, one table per rank, opened on the
// player's own rank). The weekly ones reset every Monday 10:00 UTC; the season's when it ends.
export function LeaderboardScreen() {
  const season = seasonFor(Date.now())
  const tab = leaderboardTab === 'season' && season === 0 ? 'memory' : leaderboardTab
  let note = '*Resets every Monday at 10AM UTC.'
  if (tab === 'season') {
    const end = new Date(seasonStartMs(season + 1))
    // Past its end with no next season prepared yet, the last one just goes on.
    note = end.getTime() > Date.now() ? `*Season ${season} ends ${MONTHS[end.getUTCMonth()]} ${end.getUTCDate()} at 10AM UTC.` : `*Season ${season} goes on until the next one.`
  }
  return (
    <Window title="Leaderboard" onClose={closeLeaderboard} minHeight="80%">
      <UiEntity uiTransform={{ flexDirection: 'row', flexShrink: 0, margin: { bottom: 12 } }}>
        {renderTab('Memory Match', 'memory')}
        {season > 0 && <UiEntity uiTransform={{ width: 12, flexShrink: 0 }} />}
        {season > 0 && renderTab(`Season ${season}`, 'season')}
        <UiEntity uiTransform={{ width: 12, flexShrink: 0 }} />
        {renderTab('Battle', 'battle')}
      </UiEntity>
      {tab === 'battle' ? renderBattleTable() : renderMemoryMatchTable(tab === 'season' ? leaderboardSeason : leaderboard)}
      <Label
        value={note}
        fontSize={LEADERBOARD_RESET_NOTE_FONT_SIZE_PX}
        color={SCREEN_TEXT_COLOR}
        textAlign="middle-center"
        uiTransform={{ width: '90%', height: LEADERBOARD_RESET_NOTE_FONT_SIZE_PX * 1.3, margin: { top: 12 } }}
      />
    </Window>
  )
}

// A tab: the selected one in the dark claim-bite style, the other one outlined.
function renderTab(label: string, tab: LeaderboardTab) {
  const selected = leaderboardTab === tab
  return (
    <UiEntity
      key={tab}
      uiTransform={{
        flexShrink: 0,
        padding: { left: 18, right: 18, top: 6, bottom: 6 },
        borderRadius: MATCH_POPUP_RADIUS_PX,
        borderWidth: MATCH_POPUP_BORDER_PX,
        borderColor: selected ? MATCH_POPUP_BORDER_COLOR : SCREEN_TEXT_COLOR
      }}
      uiBackground={{ color: selected ? MATCH_POPUP_BACKGROUND : Color4.create(0, 0, 0, 0) }}
      onMouseDown={() => setLeaderboardTab(tab)}
    >
      <GameText text={label} fontSize={TAB_FONT_SIZE_PX} color={selected ? TEXT_IVORY : TEXT_BROWN} />
    </UiEntity>
  )
}

function renderMemoryMatchTable(entries: LeaderboardEntry[]) {
  return (
    <UiEntity
      uiTransform={{
        width: '90%',
        flexDirection: 'column',
        borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
        borderColor: DEBUG_BORDER_WHITE
      }}
    >
      {entries.length === 0 ? (
        <GameText text="No scores yet" color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} uiTransform={{ width: '100%' }} align="center" />
      ) : (
        entries.map((entry, index) =>
          renderRow(index, index + 1, entry.playerName, `${entry.score}`, getLeaderboardFaceUrl(entry.address))
        )
      )}
    </UiEntity>
  )
}

// "<  Beginner  >" over that rank's table (+stars gained this week). Below the top entries, where the
// player stands when it's their rank.
function renderBattleTable() {
  const rank = RANKS[rankingRankIndex]
  const isMyRank = rankingRankIndex === getRankIndex(battleStats.stars)
  const ranking = battleRanking
  let footer = ''
  if (ranking !== null && isMyRank) {
    footer =
      ranking.myPosition === 0
        ? 'Fight this week to enter the ranking.'
        : ranking.myPosition > ranking.entries.length
          ? `You: #${ranking.myPosition}  +${ranking.myStarsGained} stars`
          : ''
  }
  return (
    <UiEntity uiTransform={{ width: '90%', flexDirection: 'column' }}>
      <UiEntity uiTransform={{ width: '100%', height: SELECTOR_PROGRESS_HEIGHT_PX, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {renderCollectionArrow(-1, rankingRankIndex, stepRankingRank, RANKS.length)}
        <GameText text={rank.name} color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} />
        {renderCollectionArrow(1, rankingRankIndex, stepRankingRank, RANKS.length)}
      </UiEntity>
      {ranking === null && <GameText text="Loading..." color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} uiTransform={{ width: '100%' }} />}
      {ranking !== null && ranking.entries.length === 0 && (
        <GameText text="No fights in this rank yet" color={TEXT_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} uiTransform={{ width: '100%' }} />
      )}
      {ranking !== null &&
        ranking.entries.map((entry, index) =>
          renderRow(index, index + 1, entry.playerName, formatStarsGained(entry.starsGained), getLeaderboardFaceUrl(entry.address))
        )}
      {footer !== '' && <GameText text={footer} color={TEXT_BROWN} fontSize={LEADERBOARD_ROW_NAME_FONT_SIZE_PX} uiTransform={{ width: '100%', margin: { top: 8 } }} />}
    </UiEntity>
  )
}

function formatStarsGained(starsGained: number): string {
  return `${starsGained >= 0 ? '+' : ''}${starsGained} ${Math.abs(starsGained) === 1 ? 'star' : 'stars'}`
}

// One row: position, face, name (cut if long) and the value on the right.
function renderRow(key: number, position: number, playerName: string, value: string, faceUrl: string | undefined) {
  return (
    <UiEntity
      key={key}
      uiTransform={{
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: { top: 4, bottom: 4 },
        borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
        borderColor: DEBUG_BORDER_GREEN
      }}
    >
      {/* Rank, face and name take what the score leaves; a long name is cut, not pushed over it. */}
      <UiEntity uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'row', alignItems: 'center', margin: { right: 12 } }}>
        <Label
          value={`${position}.`}
          fontSize={LEADERBOARD_ROW_NAME_FONT_SIZE_PX}
          color={SCREEN_TEXT_COLOR}
          textAlign="middle-right"
          textWrap="nowrap"
          uiTransform={{
            width: LEADERBOARD_RANK_WIDTH_PX,
            height: LEADERBOARD_ROW_NAME_FONT_SIZE_PX * 1.3,
            flexShrink: 0
          }}
        />
        <UiEntity
          uiTransform={{
            width: LEADERBOARD_AVATAR_SIZE_PX,
            height: LEADERBOARD_AVATAR_SIZE_PX,
            flexShrink: 0,
            borderRadius: 999,
            margin: { right: 6 }
          }}
          uiBackground={{
            textureMode: 'stretch',
            texture: { src: faceUrl ?? FALLBACK_PROFILE_PIC_IMAGE },
            uvs: [0, 0, 0, 1, 1, 1, 1, 0],
            color: Color4.White()
          }}
        />
        <Label
          value={playerName}
          fontSize={LEADERBOARD_ROW_NAME_FONT_SIZE_PX}
          color={SCREEN_TEXT_COLOR}
          textWrap="nowrap"
          textAlign="middle-left"
          // Explicit box (width 0 + flexGrow fills the rest of the row): 'auto' has no width on
          // the Unity explorer, where an unsized Label takes no layout space.
          uiTransform={{
            width: 0,
            flexGrow: 1,
            height: LEADERBOARD_ROW_NAME_FONT_SIZE_PX * 1.3,
            overflow: 'hidden'
          }}
        />
      </UiEntity>
      <GameText text={value} color={TEXT_BROWN} fontSize={LEADERBOARD_ROW_SCORE_FONT_SIZE_PX} />
    </UiEntity>
  )
}
