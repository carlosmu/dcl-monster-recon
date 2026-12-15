import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import {
  ATLAS_02_IMAGE,
  ATLAS_03_IMAGE,
  BACK_IMAGE,
  MEMORY_ICON_UVS,
  NAV_CHALLENGES_ICON_UVS,
  NAV_CODEX_ICON_UVS,
  NAV_RANK_ICON_UVS,
  TIMER_ICON_UVS,
  WEEKLY_REWARDS_CHECKBOX_ON_UVS,
  WEEKLY_REWARDS_ICON_UVS,
  SWORDS_ICON_UVS
} from '../atlas'
import { CODEX_LINE, CODEX_PROGRESS_TRACK, CODEX_TEXT_SOFT } from '../codex/codexStyle'
import { ACCENT_COLOR, HUD_PANEL_BACKGROUND, getPlankContentTopPx } from '../layout'
import { closeChallenges } from '../../game/gameFlow'
import { challengeProgress, getTimeUntilResetText } from '../../game/challenges'
import { type ChallengeDef, type ChallengeMetric, WEEKLY_CHALLENGES } from '../../shared/challenges'
import { GameText, TEXT_BROWN } from '../GameText'
import { Window, renderTitlePlank } from '../Window'
import { isFullScreenWindowOpen } from '../visibility'
import { t, challengeTitle } from '../../i18n'

// Desktop draws these sizes DESKTOP_SCALE times bigger. Mobile, full screen, FULL_SCREEN_SCALE, with the
// two sections side by side and taller cards.
const DESKTOP_SCALE = 1.4
const FULL_SCREEN_SCALE = 1.25
const FULL_SCREEN_PRIZE_HEIGHT_PX = 96
const FULL_SCREEN_CARD_HEIGHT_PX = 124
const FULL_SCREEN_ICON_TILE_SIZE_PX = 72
const FULL_SCREEN_SECTION_WIDTH = '49%'
const CONTENT_WIDTH = '96%' // of the window's inside, clear of the parchment's torn edge
const SUMMARY_FONT_SIZE_PX = 22
const HOURGLASS_SIZE_PX = 28
const PRIZE_HEIGHT_PX = 64
const PRIZE_FONT_SIZE_PX = 21
const PRIZE_ICON_SIZE_PX = 44
const SECTION_FONT_SIZE_PX = 22
const SECTION_HEIGHT_PX = 30
const CARD_HEIGHT_PX = 64
const CARD_GAP_PX = 6
const CARD_PADDING_PX = 8
const CARD_RADIUS_PX = 10
const CARD_BORDER_PX = 2
const ICON_TILE_SIZE_PX = 48
const ICON_SIZE_FRACTION = 40 / 48 // of its tile
const TITLE_FONT_SIZE_PX = 24
const BAR_HEIGHT_PX = 10
const COUNT_WIDTH_PX = 64
const COUNT_FONT_SIZE_PX = 28
const CHECK_SIZE_PX = 46

const CARD_BACKGROUND = Color4.fromHexString('#fff6e033') // the Codex details panel's, at half its opacity
const DONE_COLOR = Color4.fromHexString('#2F6B33')
const DONE_BACKGROUND = Color4.fromHexString('#2F6B3333')

const METRIC_ICONS: Record<ChallengeMetric, { src: string; uvs: number[] }> = {
  levelsCompleted: { src: BACK_IMAGE, uvs: MEMORY_ICON_UVS },
  monstersCaught: { src: ATLAS_03_IMAGE, uvs: NAV_CODEX_ICON_UVS },
  fightsPlayed: { src: ATLAS_03_IMAGE, uvs: SWORDS_ICON_UVS },
  fightsWon: { src: ATLAS_03_IMAGE, uvs: NAV_RANK_ICON_UVS }
}

type Scale = (size: number) => number

// This week's challenges: on top, how many are done and the time until the Monday reset, then the
// collection ones (Memory Match) and the battle ones apart, a card each. Progress only: there's no
// reward yet, so the panel on the top row's left half says prizes are coming.
export function ChallengesScreen() {
  const fullScreen = isFullScreenWindowOpen()
  const scale = isMobile() ? FULL_SCREEN_SCALE : DESKTOP_SCALE
  const px = (size: number) => size * scale
  const doneCount = WEEKLY_CHALLENGES.filter((challenge, index) => getProgress(index) >= challenge.target).length
  return (
    <Window onClose={closeChallenges} minHeight={fullScreen ? '100%' : '80%'}>
      {renderTitlePlank(t('challenges.title'), NAV_CHALLENGES_ICON_UVS)}
      <UiEntity key="top" uiTransform={{ width: '100%', height: getPlankContentTopPx(), flexShrink: 0 }} />
      <UiEntity key="summary" uiTransform={{ width: CONTENT_WIDTH, height: px(fullScreen ? FULL_SCREEN_PRIZE_HEIGHT_PX : PRIZE_HEIGHT_PX), flexShrink: 0, flexDirection: 'row', margin: { top: px(4) } }}>
        <UiEntity
          key="prizes"
          uiTransform={{ width: '50%', height: '100%', flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: px(CARD_RADIUS_PX) }}
          uiBackground={{ color: HUD_PANEL_BACKGROUND }}
        >
          {renderIcon(ATLAS_02_IMAGE, WEEKLY_REWARDS_ICON_UVS, px(PRIZE_ICON_SIZE_PX))}
          <GameText text={t('challenges.prizes')} color={ACCENT_COLOR} fontSize={px(PRIZE_FONT_SIZE_PX)} uiTransform={{ margin: { left: px(8) } }} />
        </UiEntity>
        <UiEntity key="status" uiTransform={{ width: '50%', height: '100%', flexShrink: 0, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <GameText text={t('challenges.completed', { done: doneCount, total: WEEKLY_CHALLENGES.length })} color={TEXT_BROWN} fontSize={px(SUMMARY_FONT_SIZE_PX)} />
          <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
            <GameText text={t('challenges.resets', { time: getTimeUntilResetText() })} color={TEXT_BROWN} fontSize={px(SUMMARY_FONT_SIZE_PX)} uiTransform={{ margin: { right: px(4) } }} />
            {renderIcon(BACK_IMAGE, TIMER_ICON_UVS, px(HOURGLASS_SIZE_PX))}
          </UiEntity>
        </UiEntity>
      </UiEntity>
      <UiEntity key="sections" uiTransform={{ width: CONTENT_WIDTH, flexShrink: 0, flexDirection: fullScreen ? 'row' : 'column', justifyContent: 'space-between', margin: { top: fullScreen ? px(CARD_GAP_PX) : 0 } }}>
        {renderSection(t('challenges.collection'), 'collection', px)}
        {renderSection(t('common.battle'), 'battle', px)}
      </UiEntity>
    </Window>
  )
}

function getProgress(index: number): number {
  return challengeProgress[index] ?? 0
}

function renderIcon(src: string, uvs: number[], size: number) {
  return <UiEntity uiTransform={{ width: size, height: size, flexShrink: 0 }} uiBackground={{ textureMode: 'stretch', texture: { src }, uvs }} />
}

// The section's name with a line out to the right edge, over its cards.
function renderSection(title: string, kind: ChallengeDef['kind'], px: Scale) {
  return (
    <UiEntity key={kind} uiTransform={{ width: isFullScreenWindowOpen() ? FULL_SCREEN_SECTION_WIDTH : '100%', flexDirection: 'column', flexShrink: 0, margin: { top: px(CARD_GAP_PX) } }}>
      <UiEntity key="title" uiTransform={{ width: '100%', height: px(SECTION_HEIGHT_PX), flexShrink: 0, flexDirection: 'row', alignItems: 'center' }}>
        <GameText text={title} color={CODEX_TEXT_SOFT} fontSize={px(SECTION_FONT_SIZE_PX)} align="left" />
        <UiEntity uiTransform={{ width: 0, flexGrow: 1, height: 2, margin: { left: px(10) } }} uiBackground={{ color: CODEX_LINE }} />
      </UiEntity>
      {WEEKLY_CHALLENGES.map((challenge, index) => (challenge.kind === kind ? renderChallenge(challenge, getProgress(index), px) : null))}
    </UiEntity>
  )
}

// One card: its icon on a dark tile, the title over a progress bar, and "2/3" on the right. A
// finished one turns green, with a check instead of the count.
function renderChallenge(challenge: ChallengeDef, progress: number, px: Scale) {
  const done = progress >= challenge.target
  const icon = METRIC_ICONS[challenge.metric]
  const tileSizePx = isFullScreenWindowOpen() ? FULL_SCREEN_ICON_TILE_SIZE_PX : ICON_TILE_SIZE_PX
  return (
    <UiEntity
      key={challenge.id}
      uiTransform={{
        width: '100%',
        height: px(isFullScreenWindowOpen() ? FULL_SCREEN_CARD_HEIGHT_PX : CARD_HEIGHT_PX),
        flexShrink: 0,
        flexDirection: 'row',
        alignItems: 'center',
        margin: { bottom: px(CARD_GAP_PX) },
        padding: { left: px(CARD_PADDING_PX), right: px(CARD_PADDING_PX) },
        borderRadius: px(CARD_RADIUS_PX),
        borderWidth: CARD_BORDER_PX,
        borderColor: done ? DONE_COLOR : CODEX_LINE
      }}
      uiBackground={{ color: done ? DONE_BACKGROUND : CARD_BACKGROUND }}
    >
      <UiEntity
        key="icon"
        uiTransform={{ width: px(tileSizePx), height: px(tileSizePx), flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: px(CARD_RADIUS_PX) }}
        uiBackground={{ color: HUD_PANEL_BACKGROUND }}
      >
        {renderIcon(icon.src, icon.uvs, px(tileSizePx * ICON_SIZE_FRACTION))}
      </UiEntity>
      <UiEntity key="progress" uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'column', margin: { left: px(14), right: px(14) } }}>
        <GameText text={challengeTitle(challenge)} color={TEXT_BROWN} fontSize={px(TITLE_FONT_SIZE_PX)} align="left" />
        <UiEntity
          uiTransform={{ width: '100%', height: px(BAR_HEIGHT_PX), flexShrink: 0, borderRadius: px(BAR_HEIGHT_PX) / 2, margin: { top: px(4) } }}
          uiBackground={{ color: CODEX_PROGRESS_TRACK }}
        >
          {progress > 0 && (
            <UiEntity
              uiTransform={{ width: `${100 * Math.min(1, progress / challenge.target)}%`, height: '100%', borderRadius: px(BAR_HEIGHT_PX) / 2 }}
              uiBackground={{ color: done ? DONE_COLOR : ACCENT_COLOR }}
            />
          )}
        </UiEntity>
      </UiEntity>
      <UiEntity key="count" uiTransform={{ width: px(COUNT_WIDTH_PX), height: '100%', flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
        {done
          ? renderIcon(ATLAS_02_IMAGE, WEEKLY_REWARDS_CHECKBOX_ON_UVS, px(CHECK_SIZE_PX))
          : <GameText text={`${progress}/${challenge.target}`} color={TEXT_BROWN} fontSize={px(COUNT_FONT_SIZE_PX)} />}
      </UiEntity>
    </UiEntity>
  )
}
