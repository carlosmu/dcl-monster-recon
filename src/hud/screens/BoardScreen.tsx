import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { DEBUG_BORDER_BLUE, DEBUG_BORDER_GREEN, DEBUG_BORDER_WHITE, DEBUG_CELL_LABELS, DEBUG_LAYOUT_BORDERS } from '../../debugFlags'
import { ATLAS_03_IMAGE, ATLAS_04_IMAGE, BACK_IMAGE, BACK_UVS, BOARD_STATS_UVS, BOARD_TITLE_UVS, LAUREL_LEFT_UVS, LAUREL_RIGHT_UVS, getUvsForQuadrant } from '../atlas'
import { BASE_POINTS_PER_PAIR, COLS, MATCH_ANIM_DURATION, NO_BEST_TIME, ROWS, bestTimeKey, cells, closeBoard, currentBoardIndex, currentCardGrid, currentCardImage, currentCheckpoint, elapsedTime, errors, flipCell, matchAnimStart, matchStreak, personalBests, SCORE_MULTIPLIER } from '../../game/gameFlow'
import { GameText, TEXT_BROWN, TEXT_IVORY, measureGameText } from '../GameText'
import { Window } from '../Window'
import { ACCENT_COLOR, BATTLE_RESULT_POP_DURATION, BATTLE_RESULT_POP_SCALE, BOARD_CARD_GAP_FRACTION, BOARD_CLOSE_INSET_PX, CTA_BORDER_COLOR, CTA_COLOR, MATCH_POPUP_BORDER_COLOR, MATCH_POPUP_EDGE_PX, MATCH_POPUP_RING_PX, MATCH_POPUP_RISE_PX, getMatchPopupSizes, getBoardCellSizePx, getBoardGridWidthPx, getBoardPlates, getBoardTitleOverlapPx, getBoardTopMarginPx, getCanvasMainWidthPx } from '../layout'
import { getCollectionForCheckpoint, levelInCollection } from '../../game/collections'
import { getCardFeedback, getCardFlip } from '../anim'
import { PANEL_FILL, renderIcon } from './FightResultPanel'
import { t, collectionName } from '../../i18n'

// The stats plate tucks this much over the window's bottom edge, so they read as one piece.
const STATS_PLATE_TUCK_PX = 4

export function BoardScreen() {
  return (
    // The board window (close button in its top-right corner), then the stats plate under it.
    // The music toggle lives at the left of the HUD bar (Header.tsx).
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center', margin: { top: getBoardTopMarginPx() } }}>
    <Window onClose={closeBoard} closeInsetPx={BOARD_CLOSE_INSET_PX} minHeight="60%">
      {renderTitlePlate()}
      <UiEntity
        uiTransform={{
          width: getBoardGridWidthPx(COLS, ROWS),
          height: 'auto',
          flexDirection: 'column',
          margin: { top: getBoardTitleOverlapPx() },
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_WHITE
        }}
      >
        {Array.from({ length: ROWS }, (_, rowIndex) => (
            <UiEntity
              key={rowIndex}
              uiTransform={{
                width: '100%',
                height: getBoardCellSizePx(COLS, ROWS),
                flexDirection: 'row',
                flexShrink: 0,
                borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
                borderColor: DEBUG_BORDER_GREEN
              }}
            >
              {cells.slice(rowIndex * COLS, rowIndex * COLS + COLS).map((cell, colIndex) => {
                // Red frame + shake on a wrong pair (anim.ts). The match pop is drawn in a layer over
                // the grid instead (MatchPops below). Border and offset are always written, even when
                // idle: these keyed entities are reused.
                const feedback = getCardFeedback(cell)
                const mismatch = feedback?.kind === 'mismatch' ? feedback : null
                const cellSize = getBoardCellSizePx(COLS, ROWS)
                const gap = cellSize * BOARD_CARD_GAP_FRACTION
                const cardSize = cellSize - gap
                // The flip narrows a face drawn inside the card, which keeps its size: resizing the
                // card itself would move it within its row (see renderMatchPops).
                const { faceUp, widthScale } = getCardFlip(cell)
                return (
                <UiEntity
                  key={rowIndex * COLS + colIndex}
                  uiTransform={{
                    width: cardSize,
                    height: cardSize,
                    flexShrink: 0,
                    margin: gap / 2,
                    position: { left: mismatch?.offsetX ?? 0 }
                  }}
                  onMouseDown={() => flipCell(cell)}
                >
                  <UiEntity
                    key="face"
                    uiTransform={{
                      positionType: 'absolute',
                      position: { top: 0, left: (cardSize * (1 - widthScale)) / 2 },
                      width: cardSize * widthScale,
                      height: cardSize,
                      borderWidth: mismatch?.borderWidth ?? (DEBUG_LAYOUT_BORDERS ? 2 : 0),
                      borderColor: mismatch?.borderColor ?? DEBUG_BORDER_BLUE
                    }}
                    uiBackground={
                      faceUp
                        ? { textureMode: 'stretch', texture: { src: currentCardImage }, uvs: getUvsForQuadrant(cell.frontQuadrant, currentCardGrid) }
                        : { textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: BACK_UVS }
                    }
                  />
                  {DEBUG_CELL_LABELS && (
                    <Label
                      value={`${String.fromCharCode(65 + colIndex)}${rowIndex + 1}`}
                      fontSize={28}
                      color={Color4.Yellow()}
                      textAlign="middle-center"
                      uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: 0 } }}
                    />
                  )}
                </UiEntity>
                )
              })}
            </UiEntity>
          ))}

        {renderMatchPops()}

        {matchAnimStart !== null && renderMatchPopup(matchAnimStart)}

      </UiEntity>

    </Window>
    <StatsPlate />
    </UiEntity>
  )
}

// The match pop: for each card of a just-matched pair, a copy of its face drawn over the grid (after
// the rows, so over every card), grown around the card's own cell and framed in green. A separate
// layer rather than resizing the card itself: changing a grid card's size, margins or zIndex moved
// it within its row on the Unity explorer. Absolute boxes don't take part in the grid's layout.
function renderMatchPops() {
  const cellSize = getBoardCellSizePx(COLS, ROWS)
  return cells.map((cell, index) => {
    const feedback = getCardFeedback(cell)
    if (feedback?.kind !== 'match') return null
    const size = cellSize * (1 - BOARD_CARD_GAP_FRACTION) * feedback.scale
    const row = Math.floor(index / COLS)
    const col = index % COLS
    return (
      <UiEntity
        key={`pop-${index}`}
        uiTransform={{
          positionType: 'absolute',
          position: { top: row * cellSize - (size - cellSize) / 2, left: col * cellSize - (size - cellSize) / 2 },
          width: size,
          height: size,
          borderWidth: feedback.borderWidth,
          borderColor: feedback.borderColor
        }}
        uiBackground={{ textureMode: 'stretch', texture: { src: currentCardImage }, uvs: getUvsForQuadrant(cell.frontQuadrant, currentCardGrid) }}
      />
    )
  })
}

// The match popup, in the result panels' look (FightResultPanel, Countdown), centred over the grid and rising
// while it shows: a dark pill with a gold edge and "+N" in gold (the pair's base points:
// BASE_POINTS_PER_PAIR x the board's multiplier - the time bonus and error penalty land in the "Board
// complete!" total). It pops in with a gold ring spreading out of it. DOUBLE! for a second pair in a row
// or COMBO! from the third (gameFlow.matchStreak) adds laurels and an amber ribbon over its bottom edge.
function renderMatchPopup(start: number) {
  const elapsed = elapsedTime - start
  const progress = Math.min(1, elapsed / MATCH_ANIM_DURATION)
  const popScale = BATTLE_RESULT_POP_SCALE - (BATTLE_RESULT_POP_SCALE - 1) * Math.min(1, elapsed / BATTLE_RESULT_POP_DURATION)
  const streakText = matchStreak >= 3 ? t('board.combo') : matchStreak === 2 ? t('board.double') : null
  const { pointsFontPx, streakFontPx } = getMatchPopupSizes()
  const points = `+${Math.round(BASE_POINTS_PER_PAIR * SCORE_MULTIPLIER)}`
  const laurelPx = streakText !== null ? pointsFontPx : 0
  const pillWidth = measureGameText(points, pointsFontPx).width + 2 * laurelPx + pointsFontPx
  const pillHeight = pointsFontPx * 1.4
  const ringGrow = MATCH_POPUP_RING_PX * progress
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: 0, left: 0 },
        width: '100%',
        height: '100%',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <UiEntity uiTransform={{ width: pillWidth, height: pillHeight, flexShrink: 0, position: { top: -Math.round(MATCH_POPUP_RISE_PX * progress) } }}>
        <UiEntity
          key="ring"
          uiTransform={{
            positionType: 'absolute',
            position: { top: -ringGrow, left: -ringGrow },
            width: pillWidth + 2 * ringGrow,
            height: pillHeight + 2 * ringGrow,
            borderRadius: pillHeight / 2 + ringGrow,
            borderWidth: MATCH_POPUP_EDGE_PX,
            borderColor: Color4.create(ACCENT_COLOR.r, ACCENT_COLOR.g, ACCENT_COLOR.b, 0.8 * (1 - progress))
          }}
        />
        <UiEntity
          key="pill"
          uiTransform={{
            width: '100%',
            height: '100%',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: pillHeight / 2,
            borderWidth: MATCH_POPUP_EDGE_PX,
            borderColor: MATCH_POPUP_BORDER_COLOR
          }}
          uiBackground={{ color: PANEL_FILL }}
        >
          {streakText !== null && renderIcon('laurel-left', ATLAS_03_IMAGE, LAUREL_LEFT_UVS, laurelPx)}
          {/* A box of fixed size, so the pop doesn't move the laurels. */}
          <UiEntity key="points" uiTransform={{ ...measureGameText(points, pointsFontPx), flexShrink: 0, alignItems: 'center', justifyContent: 'center' }}>
            <GameText text={points} color={ACCENT_COLOR} fontSize={pointsFontPx * popScale} />
          </UiEntity>
          {streakText !== null && renderIcon('laurel-right', ATLAS_03_IMAGE, LAUREL_RIGHT_UVS, laurelPx)}
        </UiEntity>
        {streakText !== null && renderStreakRibbon(streakText, streakFontPx * popScale, pillWidth, pillHeight)}
      </UiEntity>
    </UiEntity>
  )
}

// DOUBLE! / COMBO! in the main buttons' amber, centred on the pill's bottom edge.
function renderStreakRibbon(text: string, fontPx: number, pillWidth: number, pillHeight: number) {
  const width = measureGameText(text, fontPx).width + fontPx
  const height = fontPx * 1.3
  return (
    <UiEntity
      key="streak"
      uiTransform={{
        positionType: 'absolute',
        position: { top: pillHeight - height * 0.3, left: (pillWidth - width) / 2 },
        width,
        height,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: height / 4,
        borderWidth: MATCH_POPUP_EDGE_PX,
        borderColor: CTA_BORDER_COLOR
      }}
      uiBackground={{ color: CTA_COLOR }}
    >
      <GameText text={text} color={TEXT_BROWN} fontSize={fontPx} />
    </UiEntity>
  )
}

// "Insects · Level 3" on the parchment plate over the window's top edge.
function renderTitlePlate() {
  const { titleWidth, titleHeight, titleRise, titleFont } = getBoardPlates()
  return (
    <UiEntity
      key="title"
      uiTransform={{
        positionType: 'absolute',
        position: { top: -titleRise, left: (getCanvasMainWidthPx() - titleWidth) / 2 },
        width: titleWidth,
        height: titleHeight,
        alignItems: 'center',
        justifyContent: 'center'
      }}
      uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_04_IMAGE }, uvs: BOARD_TITLE_UVS }}
    >
      <GameText text={`${collectionName(getCollectionForCheckpoint(currentCheckpoint))} · ${t('level.name', { level: levelInCollection(currentCheckpoint - 1) })}`} color={TEXT_BROWN} fontSize={titleFont} />
    </UiEntity>
  )
}

// "Mismatches: N | Best Time: Xs" on the wooden plate under the board.
function StatsPlate() {
  const { statsWidth, statsHeight, statsFont } = getBoardPlates()
  const best = personalBests[bestTimeKey(currentCheckpoint, currentBoardIndex)]
  const bestText = t('board.bestTime', { time: best === undefined || best === NO_BEST_TIME ? '--' : `${best.toFixed(1)}s` })
  return (
    <UiEntity
      uiTransform={{
        width: statsWidth,
        height: statsHeight,
        flexShrink: 0,
        position: { top: -STATS_PLATE_TUCK_PX },
        padding: { left: '6%', right: '6%' },
        flexDirection: 'row',
        alignItems: 'center'
      }}
      uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_04_IMAGE }, uvs: BOARD_STATS_UVS }}
    >
      <UiEntity uiTransform={{ width: 0, flexGrow: 1, height: '100%', alignItems: 'center', justifyContent: 'center' }}>
        <GameText text={t('board.mismatches', { errors })} fontSize={statsFont} />
      </UiEntity>
      <UiEntity uiTransform={{ width: 2, height: '45%', flexShrink: 0 }} uiBackground={{ color: TEXT_IVORY }} />
      <UiEntity uiTransform={{ width: 0, flexGrow: 1, height: '100%', alignItems: 'center', justifyContent: 'center' }}>
        <GameText text={bestText} fontSize={statsFont} />
      </UiEntity>
    </UiEntity>
  )
}
