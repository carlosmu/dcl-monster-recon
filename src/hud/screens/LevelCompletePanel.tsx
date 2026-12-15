import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import {
  ACCENT_COLOR,
  BATTLE_RESULT_POP_DURATION,
  BATTLE_RESULT_POP_SCALE,
  CANVAS_MAIN_PADDING_PX,
  CARD_MATCH_FLASH_DURATION,
  GAME_TEXT_LINE_HEIGHT_EM,
  HUD_PANEL_RADIUS_PX,
  LEVEL_COMPLETE_COUNT,
  LEVEL_COMPLETE_STEP,
  MATCH_POPUP_BORDER_COLOR,
  MATCH_POPUP_RADIUS_PX
} from '../layout'
import {
  elapsedTime,
  errors,
  isNewBestTime,
  lastBoardTime,
  lastErrorPenalty,
  lastPairPoints,
  lastTimeBonus,
  score,
  toastExitStartedAt,
  toastPhaseStartedAt
} from '../../game/gameFlow'
import { ATLAS_03_IMAGE, BACK_IMAGE, CROSS_ICON_UVS, LAUREL_LEFT_UVS, LAUREL_RIGHT_UVS, MEMORY_ICON_UVS, TIMER_ICON_UVS } from '../atlas'
import { GameText, TEXT_IVORY, textIvory } from '../GameText'
import { LAUREL_SIZE_PX, LIGHT_RED, PANEL_BORDER_PX, PANEL_FILL, PANEL_SIDE_PADDING_PX, ROUND_BORDER, ROUND_BORDER_PX, ROUND_FILL, ROUND_GAP_PX, renderIcon } from './FightResultPanel'
import { t } from '../../i18n'

const WIDTH_PX = 640
const TITLE_WIDTH_PX = 410
const PART_WIDTH_PX = 184
const PART_PADDING_PX = 10
const PART_ICON_SIZE_PX = 48
const PART_LABEL_FONT_SIZE_PX = 22
const PART_VALUE_FONT_SIZE_PX = 36
const BEST_TIME_FONT_SIZE_PX = 26

// The fight result's sizes that follow the screen's height, for this title's length.
function getSizes() {
  return isMobile() ? { paddingPx: 18, titleFontPx: 48, scoreFontPx: 80 } : { paddingPx: 26, titleFontPx: 54, scoreFontPx: 104 }
}

// Seconds since the panel came up (negative = not yet).
function panelElapsed(): number {
  return toastPhaseStartedAt === null ? -1 : elapsedTime - toastPhaseStartedAt - CARD_MATCH_FLASH_DURATION
}

// Seconds since the panel's part `index` started to show (negative = not yet).
function partElapsed(index: number): number {
  return panelElapsed() - (index + 1) * LEVEL_COMPLETE_STEP
}

function countUp(index: number, value: number): number {
  return Math.round(value * Math.min(1, Math.max(0, partElapsed(index) / LEVEL_COMPLETE_COUNT)))
}

// "Board complete!" panel at the bottom of the screen, so the player's face shows over it in the
// celebration shot (celebration.ts), in the fight result's look (FightResultPanel).
// After the board's last match flash: the title between laurels, the board's points, big, and under
// them where they came from (pairs, time bonus, errors). Those show one by one while the points climb
// straight to the final score (errors already taken off, so they never go down); then "New best time". Every part keeps its space from the start. Closes on its
// own with the boardComplete toast phase (BOARD_COMPLETE_STAY_DURATION, gameFlow).
export function LevelCompletePanel() {
  if (toastPhaseStartedAt === null || toastExitStartedAt !== null) return null
  const time = panelElapsed()
  if (time < 0) return null
  const sizes = getSizes()
  const popProgress = Math.min(1, time / BATTLE_RESULT_POP_DURATION)
  const titleFontPx = sizes.titleFontPx * (BATTLE_RESULT_POP_SCALE - (BATTLE_RESULT_POP_SCALE - 1) * popProgress)
  const pairs = countUp(0, lastPairPoints)
  const bonus = countUp(1, lastTimeBonus)
  const penalty = countUp(2, lastErrorPenalty)
  // From the first part's start to the end of the last one's count.
  const totalProgress = Math.min(1, Math.max(0, partElapsed(0) / (2 * LEVEL_COMPLETE_STEP + LEVEL_COMPLETE_COUNT)))
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: 0, left: 0 },
        width: '100%',
        height: '100%',
        padding: { bottom: CANVAS_MAIN_PADDING_PX },
        alignItems: 'flex-end',
        justifyContent: 'center'
      }}
    >
      <UiEntity
        uiTransform={{
          width: WIDTH_PX,
          flexShrink: 0,
          flexDirection: 'column',
          alignItems: 'center',
          padding: { top: sizes.paddingPx, bottom: sizes.paddingPx, left: PANEL_SIDE_PADDING_PX, right: PANEL_SIDE_PADDING_PX },
          borderRadius: HUD_PANEL_RADIUS_PX,
          borderWidth: PANEL_BORDER_PX,
          borderColor: MATCH_POPUP_BORDER_COLOR
        }}
        uiBackground={{ color: PANEL_FILL }}
      >
        <UiEntity uiTransform={{ height: sizes.titleFontPx * GAME_TEXT_LINE_HEIGHT_EM, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
          {popProgress === 1 && renderIcon('laurel-left', ATLAS_03_IMAGE, LAUREL_LEFT_UVS, LAUREL_SIZE_PX)}
          <UiEntity key="title" uiTransform={{ width: TITLE_WIDTH_PX, height: '100%', flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
            <GameText text={t('complete.title')} color={ACCENT_COLOR} fontSize={titleFontPx} />
          </UiEntity>
          {popProgress === 1 && renderIcon('laurel-right', ATLAS_03_IMAGE, LAUREL_RIGHT_UVS, LAUREL_SIZE_PX)}
        </UiEntity>
        <UiEntity uiTransform={{ flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
          <GameText text={`${Math.round(score * totalProgress)}`} fontSize={sizes.scoreFontPx} />
          <GameText text={t('complete.points')} color={textIvory(0.75)} fontSize={sizes.scoreFontPx * 0.45} uiTransform={{ margin: { left: 12, top: sizes.scoreFontPx * 0.25 } }} />
        </UiEntity>
        <UiEntity uiTransform={{ flexShrink: 0, flexDirection: 'row', justifyContent: 'center', margin: { top: 8 } }}>
          {renderPart(0, BACK_IMAGE, MEMORY_ICON_UVS, t('complete.pairs'), `+${pairs}`, TEXT_IVORY)}
          {renderPart(1, BACK_IMAGE, TIMER_ICON_UVS, t('complete.timeBonus'), `+${bonus}`, TEXT_IVORY)}
          {renderPart(2, ATLAS_03_IMAGE, CROSS_ICON_UVS, t('complete.errors', { errors }), penalty > 0 ? `-${penalty}` : '0', lastErrorPenalty > 0 ? LIGHT_RED : TEXT_IVORY)}
        </UiEntity>
        {isNewBestTime && (
          <UiEntity uiTransform={{ height: BEST_TIME_FONT_SIZE_PX * GAME_TEXT_LINE_HEIGHT_EM, flexShrink: 0, margin: { top: 10 } }}>
            {partElapsed(3) >= 0 && <GameText text={t('complete.bestTime', { time: lastBoardTime.toFixed(1) })} color={ACCENT_COLOR} fontSize={BEST_TIME_FONT_SIZE_PX} />}
          </UiEntity>
        )}
      </UiEntity>
    </UiEntity>
  )
}

// One part of the score: its icon, name and points. Its box is there from the start, empty until its turn.
function renderPart(index: number, image: string, iconUvs: number[], label: string, value: string, valueColor: Color4) {
  return (
    <UiEntity
      key={`part-${index}`}
      uiTransform={{
        width: PART_WIDTH_PX,
        height: PART_ICON_SIZE_PX + (PART_LABEL_FONT_SIZE_PX + PART_VALUE_FONT_SIZE_PX) * GAME_TEXT_LINE_HEIGHT_EM + 2 * (PART_PADDING_PX + ROUND_BORDER_PX),
        flexShrink: 0,
        flexDirection: 'column',
        alignItems: 'center',
        padding: PART_PADDING_PX,
        margin: { left: index === 0 ? 0 : ROUND_GAP_PX },
        borderRadius: MATCH_POPUP_RADIUS_PX,
        borderWidth: ROUND_BORDER_PX,
        borderColor: ROUND_BORDER
      }}
      uiBackground={{ color: ROUND_FILL }}
    >
      {partElapsed(index) >= 0 && renderIcon('icon', image, iconUvs, PART_ICON_SIZE_PX)}
      {partElapsed(index) >= 0 && <GameText text={label} color={textIvory(0.75)} fontSize={PART_LABEL_FONT_SIZE_PX} />}
      {partElapsed(index) >= 0 && <GameText text={value} color={valueColor} fontSize={PART_VALUE_FONT_SIZE_PX} />}
    </UiEntity>
  )
}
