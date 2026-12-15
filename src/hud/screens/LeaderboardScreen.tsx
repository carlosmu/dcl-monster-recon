import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import { getPlayer } from '@dcl/sdk/players'
import { ACCENT_COLOR, HUD_PANEL_BACKGROUND, getCanvasMainWidthPx, getFramePaddingPx } from '../layout'
import {
  BACK_IMAGE,
  ATLAS_02_IMAGE,
  FALLBACK_PROFILE_PIC_IMAGE,
  FIGHT_HUD_SWORDS_IMAGE,
  LEADERBOARD_ART_IMAGE,
  LEADERBOARD_MEDAL_UVS,
  LEADERBOARD_ROW_UVS,
  LEADERBOARD_TITLE_IMAGE,
  MEMORY_ICON_UVS,
  SCORE_ICON_UVS
} from '../atlas'
import { CODEX_LINE, CODEX_TEXT_SOFT, COLLECTION_STYLES } from '../codex/codexStyle'
import { type LeaderboardTab, closeLeaderboard, leaderboardSeason, leaderboardTab, mySeasonRank, setLeaderboardTab } from '../../game/gameFlow'
import { getCollectionForSlot, getFeaturedCollection, levelInCollection } from '../../game/collections'
import { seasonFor, seasonStartMs } from '../../shared/seasons'
import { battleRanking, battleStats, rankingRankIndex, showRankingRank } from '../../game/battle'
import { RANKS, getRankIndex } from '../../shared/stars'
import { GameText, TEXT_BROWN, TEXT_IVORY, textIvory } from '../GameText'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import { Window } from '../Window'

const FULL_IMAGE_UVS = [0, 0, 0, 1, 1, 1, 1, 0]
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// The title plank (leaderboard_title.png) hangs over the window's top edge.
const TITLE_WIDTH_PX = 600
const TITLE_HEIGHT_PX = TITLE_WIDTH_PX * (160 / 1240)
const TITLE_TOP_PX = -22
const TITLE_FONT_SIZE_PX = 32
const TITLE_DESKTOP_SCALE = 1.1

// Sizes on mobile, where the ten rows and the player's own fill the window; desktop draws them
// DESKTOP_SCALE times bigger.
const DESKTOP_SCALE = 1.35
const TABS_HEIGHT_PX = 40
const TAB_FONT_SIZE_PX = 24
const TAB_ICON_SIZE_PX = 30
const SUBTITLE_HEIGHT_PX = 32
const SUBTITLE_FONT_SIZE_PX = 21
const NOTE_FONT_SIZE_PX = 15
const RANK_TAB_WIDTH_PX = 130
const RANK_TAB_HEIGHT_PX = 26
const RANK_TAB_FONT_SIZE_PX = 18
const ROW_GAP_PX = 1
const ROW_PADDING_PX = 10
const RANK_WIDTH_PX = 56
const VALUE_WIDTH_PX = 140
const LEVEL_WIDTH_PX = 84
// Row sizes: the top three, the rest, and the player's own at the bottom.
const TOP_ROW = { height: 36, face: 32, fontSize: 22 }
const ROW = { height: 30, face: 26, fontSize: 19 }
const MY_ROW = { height: 42, face: 36, fontSize: 22 }
const MY_ROW_WIDTH_PX = 110 // its "Your position" block
const MEDAL_SIZE_PX = 36

const TOP_BORDERS = [Color4.fromHexString('#FFE9A0'), Color4.fromHexString('#F4F8FF'), Color4.fromHexString('#FFD2AE')]
const MY_BORDER = Color4.fromHexString('#3F7A24')
const ROW_BACKGROUND = Color4.fromHexString('#fff6e033')
const PILL_BACKGROUND = Color4.fromHexString('#2c180b26')

type Scale = (size: number) => number

interface Row {
  address: string
  playerName: string
  value: string
  level?: number // highest level won, over every collection (0: none); the Battle tab has none
}

// The season's rankings, in tabs: Memory (Memory Match points over the season; the week's are on the
// in-world board, leaderboard3d.ts) and Battle (stars gained since Monday, one table per rank, opened
// on the player's own rank). The top ten, medals for the first three, and under them where the player
// stands. Memory resets when the season ends, Battle every Monday 10:00 UTC.
export function LeaderboardScreen() {
  const scale = isMobile() ? 1 : DESKTOP_SCALE
  const px = (size: number) => size * scale
  const titleScale = isMobile() ? 1 : TITLE_DESKTOP_SCALE
  return (
    <Window onClose={closeLeaderboard} minHeight="80%">
      <UiEntity
        key="title"
        uiTransform={{
          positionType: 'absolute',
          position: { top: TITLE_TOP_PX, left: (getCanvasMainWidthPx() - TITLE_WIDTH_PX * titleScale) / 2 },
          width: TITLE_WIDTH_PX * titleScale,
          height: TITLE_HEIGHT_PX * titleScale,
          alignItems: 'center',
          justifyContent: 'center'
        }}
        uiBackground={{ textureMode: 'stretch', texture: { src: LEADERBOARD_TITLE_IMAGE }, uvs: FULL_IMAGE_UVS }}
      >
        <GameText text={`${getFeaturedCollection().name} Season Leaderboard`} fontSize={TITLE_FONT_SIZE_PX * titleScale} />
      </UiEntity>
      <UiEntity
        key="tabs"
        uiTransform={{
          width: '87%', // clear of the close (X) button
          height: px(TABS_HEIGHT_PX),
          flexShrink: 0,
          flexDirection: 'row',
          justifyContent: 'space-between',
          // Under the part of the plank that hangs into the window.
          margin: { top: TITLE_TOP_PX + TITLE_HEIGHT_PX * titleScale - getFramePaddingPx() }
        }}
      >
        {renderTab('Memory', 'memory', BACK_IMAGE, MEMORY_ICON_UVS, px)}
        {renderTab('Battle', 'battle', FIGHT_HUD_SWORDS_IMAGE, FULL_IMAGE_UVS, px)}
      </UiEntity>
      {leaderboardTab === 'battle' ? renderBattleTable(px) : renderMemoryTable(px)}
    </Window>
  )
}

function renderIcon(src: string, uvs: number[], size: number) {
  return <UiEntity uiTransform={{ width: size, height: size, flexShrink: 0 }} uiBackground={{ textureMode: 'stretch', texture: { src }, uvs }} />
}

// A dark wooden tab; the selected one has a gold edge and full-colour text.
function renderTab(label: string, tab: LeaderboardTab, iconSrc: string, iconUvs: number[], px: Scale) {
  const selected = leaderboardTab === tab
  return (
    <UiEntity
      key={tab}
      uiTransform={{
        width: '49.5%',
        height: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: px(10),
        borderWidth: 3,
        borderColor: selected ? ACCENT_COLOR : HUD_PANEL_BACKGROUND
      }}
      uiBackground={{ color: selected ? Color4.fromHexString('#5A3512') : HUD_PANEL_BACKGROUND }}
      onMouseDown={() => setLeaderboardTab(tab)}
    >
      {renderIcon(iconSrc, iconUvs, px(TAB_ICON_SIZE_PX))}
      <GameText text={label} fontSize={px(TAB_FONT_SIZE_PX)} color={selected ? TEXT_IVORY : textIvory(0.6)} uiTransform={{ margin: { left: px(8) } }} />
    </UiEntity>
  )
}

// The line over the rows: what's listed (or the ranks' tabs), and when it resets on the right.
function renderSubtitle(note: string, justifyContent: 'center' | 'flex-start', px: Scale, children: ReactEcs.JSX.ReactNode) {
  return (
    <UiEntity key="subtitle" uiTransform={{ width: '100%', height: px(SUBTITLE_HEIGHT_PX), flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent }}>
      {children}
      {note !== '' && (
        <GameText text={note} color={CODEX_TEXT_SOFT} fontSize={px(NOTE_FONT_SIZE_PX)} align="right" uiTransform={{ positionType: 'absolute', position: { right: 0, top: px((SUBTITLE_HEIGHT_PX - NOTE_FONT_SIZE_PX * 1.2) / 2) } }} />
      )}
    </UiEntity>
  )
}

function renderMemoryTable(px: Scale) {
  const end = new Date(seasonStartMs(seasonFor(Date.now()) + 1))
  // Past its end with no next season prepared yet, the last one just goes on.
  const note = end.getTime() > Date.now() ? `Ends ${MONTHS[end.getUTCMonth()]} ${end.getUTCDate()}, 10AM UTC` : ''
  const rows = leaderboardSeason.map((entry) => ({ address: entry.address, playerName: entry.playerName, value: formatPoints(entry.score), level: entry.level }))
  return (
    <UiEntity key="memory" uiTransform={{ width: '100%', flexGrow: 1, flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
      {renderSubtitle(note, 'center', px, <GameText text="Global ranking" color={TEXT_BROWN} fontSize={px(SUBTITLE_FONT_SIZE_PX)} />)}
      {rows.length === 0 ? renderMessage('No scores yet', px) : rows.map((row, index) => renderRow(row, index, BACK_IMAGE, MEMORY_ICON_UVS, px))}
      {mySeasonRank !== null &&
        renderMyRow(mySeasonRank.position, formatPoints(mySeasonRank.score), mySeasonRank.level, 'Win a board to enter the ranking', BACK_IMAGE, MEMORY_ICON_UVS, px)}
    </UiEntity>
  )
}

// A tab per rank over that rank's table, opened on the player's own. The player's own row only shows on their rank's.
function renderBattleTable(px: Scale) {
  const ranking = battleRanking
  const isMyRank = rankingRankIndex === getRankIndex(battleStats.stars)
  return (
    <UiEntity key="battle" uiTransform={{ width: '100%', flexGrow: 1, flexShrink: 0, flexDirection: 'column', alignItems: 'center' }}>
      {renderSubtitle('Resets Mon, 10AM UTC', 'flex-start', px, RANKS.map((_, index) => renderRankTab(index, px)))}
      {ranking === null
        ? renderMessage('Loading...', px)
        : ranking.entries.length === 0
          ? renderMessage('No fights in this rank yet', px)
          : ranking.entries.map((entry, index) =>
              renderRow({ address: entry.address, playerName: entry.playerName, value: formatStarsGained(entry.starsGained) }, index, BACK_IMAGE, SCORE_ICON_UVS, px)
            )}
      {ranking !== null && isMyRank &&
        renderMyRow(ranking.myPosition, formatStarsGained(ranking.myStarsGained), undefined, 'Fight this week to enter the ranking', BACK_IMAGE, SCORE_ICON_UVS, px)}
    </UiEntity>
  )
}

// One tab per rank; the one shown is dark, like the tabs above.
function renderRankTab(index: number, px: Scale) {
  const selected = rankingRankIndex === index
  return (
    <UiEntity
      key={`rank-${index}`}
      uiTransform={{ width: px(RANK_TAB_WIDTH_PX), height: px(RANK_TAB_HEIGHT_PX), flexShrink: 0, alignItems: 'center', justifyContent: 'center', margin: { right: px(6) }, borderRadius: px(8), borderWidth: 2, borderColor: selected ? ACCENT_COLOR : CODEX_LINE }}
      uiBackground={{ color: selected ? HUD_PANEL_BACKGROUND : ROW_BACKGROUND }}
      onMouseDown={() => showRankingRank(index)}
    >
      <GameText text={RANKS[index].name} color={selected ? TEXT_IVORY : TEXT_BROWN} fontSize={px(RANK_TAB_FONT_SIZE_PX)} />
    </UiEntity>
  )
}

function renderMessage(text: string, px: Scale) {
  return <GameText text={text} color={TEXT_BROWN} fontSize={px(SUBTITLE_FONT_SIZE_PX)} uiTransform={{ margin: { top: px(24), bottom: px(24) } }} />
}

// "24,850 pts"
function formatPoints(points: number): string {
  return `${`${points}`.replace(/\B(?=(\d{3})+$)/g, ',')} pts`
}

function formatStarsGained(starsGained: number): string {
  return `${starsGained >= 0 ? '+' : ''}${starsGained}`
}

// One of the top ten: a pill with the position (a medal for the first three, over their metal's
// gradient), the face, the name, the value and the level.
function renderRow(row: Row, index: number, iconSrc: string, iconUvs: number[], px: Scale) {
  const top = index < 3
  const size = top ? TOP_ROW : ROW
  return (
    <UiEntity
      key={`row-${index}`}
      uiTransform={{
        width: '100%',
        height: px(size.height),
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        margin: { bottom: px(top ? 2 * ROW_GAP_PX : ROW_GAP_PX) },
        padding: { right: px(ROW_PADDING_PX) },
        borderRadius: px(size.height / 2),
        borderWidth: top ? 2 : 1,
        borderColor: top ? TOP_BORDERS[index] : CODEX_LINE
      }}
      uiBackground={top ? { textureMode: 'stretch', texture: { src: LEADERBOARD_ART_IMAGE }, uvs: LEADERBOARD_ROW_UVS[index] } : { color: ROW_BACKGROUND }}
    >
      <UiEntity key="position" uiTransform={{ width: px(RANK_WIDTH_PX), height: '100%', flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
        {top ? (
          <UiEntity
            uiTransform={{ width: px(MEDAL_SIZE_PX), height: px(MEDAL_SIZE_PX), flexShrink: 0, alignItems: 'center', justifyContent: 'center', padding: { top: px(MEDAL_SIZE_PX * 0.19) } }}
            uiBackground={{ textureMode: 'stretch', texture: { src: LEADERBOARD_ART_IMAGE }, uvs: LEADERBOARD_MEDAL_UVS[index] }}
          >
            <GameText text={`${index + 1}`} color={TEXT_BROWN} fontSize={px(17)} />
          </UiEntity>
        ) : (
          <GameText text={`${index + 1}`} color={TEXT_BROWN} fontSize={px(size.fontSize)} />
        )}
      </UiEntity>
      {renderPlayer(row, size, iconSrc, iconUvs, px)}
    </UiEntity>
  )
}

// Where the player stands, at the bottom of the window, in green; `hint` when they aren't ranked yet.
function renderMyRow(position: number, value: string, level: number | undefined, hint: string, iconSrc: string, iconUvs: number[], px: Scale) {
  const player = getPlayer()
  const row: Row = { address: player?.userId ?? '', playerName: player?.name ?? 'You', value, level }
  return (
    <UiEntity key="mine" uiTransform={{ width: '100%', flexGrow: 1, flexShrink: 0, flexDirection: 'column', justifyContent: 'flex-end', padding: { top: px(4) } }}>
      <UiEntity
        uiTransform={{
          width: '100%',
          height: px(MY_ROW.height),
          flexShrink: 0,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          padding: { right: px(ROW_PADDING_PX) },
          borderRadius: px(10),
          borderWidth: 2,
          borderColor: MY_BORDER
        }}
        uiBackground={{ textureMode: 'stretch', texture: { src: LEADERBOARD_ART_IMAGE }, uvs: LEADERBOARD_ROW_UVS[3] }}
      >
        {position === 0 ? (
          <GameText text={hint} color={TEXT_BROWN} fontSize={px(MY_ROW.fontSize)} />
        ) : (
          [
            <UiEntity key="position" uiTransform={{ width: px(MY_ROW_WIDTH_PX), height: '100%', flexShrink: 0, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <GameText text="Your position" color={TEXT_BROWN} fontSize={px(13)} />
              <GameText text={`#${position}`} color={TEXT_BROWN} fontSize={px(19)} />
            </UiEntity>,
            ...renderPlayer(row, MY_ROW, iconSrc, iconUvs, px)
          ]
        )}
      </UiEntity>
    </UiEntity>
  )
}

// A row's face, name (cut if long), value with its icon, and level pill.
function renderPlayer(row: Row, size: { height: number; face: number; fontSize: number }, iconSrc: string, iconUvs: number[], px: Scale): ReactEcs.JSX.Element[] {
  const cells = [
    <UiEntity
      key="face"
      uiTransform={{ width: px(size.face), height: px(size.face), flexShrink: 0, borderRadius: px(size.face / 2) }}
      uiBackground={{ textureMode: 'stretch', texture: { src: getLeaderboardFaceUrl(row.address) ?? FALLBACK_PROFILE_PIC_IMAGE }, uvs: FULL_IMAGE_UVS }}
    />,
    <UiEntity key="name" uiTransform={{ width: 0, flexGrow: 1, height: '100%', flexDirection: 'row', alignItems: 'center', overflow: 'hidden', margin: { left: px(10), right: px(8) } }}>
      <GameText text={row.playerName} color={TEXT_BROWN} fontSize={px(size.fontSize)} align="left" />
    </UiEntity>,
    <UiEntity key="value" uiTransform={{ width: px(VALUE_WIDTH_PX), height: '100%', flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
      {renderIcon(iconSrc, iconUvs, px(size.fontSize + 4))}
      <GameText text={row.value} color={TEXT_BROWN} fontSize={px(size.fontSize)} align="left" uiTransform={{ margin: { left: px(6) } }} />
    </UiEntity>
  ]
  if (row.level !== undefined) cells.push(renderLevel(row.level, size, px))
  return cells
}

// The highest level won as its collection's emblem and the level in it.
function renderLevel(level: number, size: { height: number; fontSize: number }, px: Scale) {
  const emblemUvs = level > 0 ? COLLECTION_STYLES[getCollectionForSlot(level - 1).id]?.emblemUvs : undefined
  return (
    <UiEntity
      key="level"
      uiTransform={{ width: px(LEVEL_WIDTH_PX), height: px(size.height - 6), flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: px(6) }}
      uiBackground={{ color: PILL_BACKGROUND }}
    >
      {emblemUvs && renderIcon(ATLAS_02_IMAGE, emblemUvs, px(size.fontSize + 2))}
      <GameText text={`Lv ${level > 0 ? levelInCollection(level - 1) : 0}`} color={TEXT_BROWN} fontSize={px(size.fontSize - 2)} uiTransform={{ margin: { left: px(4) } }} />
    </UiEntity>
  )
}
