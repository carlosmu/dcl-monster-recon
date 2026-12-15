import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { DEBUG_BORDER_BLUE, DEBUG_BORDER_GREEN, DEBUG_BORDER_WHITE, DEBUG_CELL_LABELS, DEBUG_LAYOUT_BORDERS } from '../../debugFlags'
import { ATLAS_04_IMAGE, BACK_IMAGE, BACK_UVS, BOARD_STATS_UVS, BOARD_TITLE_UVS, getUvsForQuadrant } from '../atlas'
import { BASE_POINTS_PER_PAIR, COLS, MATCH_ANIM_DURATION, NO_BEST_TIME, ROWS, bestTimeKey, cells, closeBoard, currentBoardIndex, currentCardGrid, currentCardImage, currentCheckpoint, elapsedTime, errors, flipCell, matchAnimStart, matchStreak, personalBests, SCORE_MULTIPLIER } from '../../game/gameFlow'
import { GameText, TEXT_BROWN, TEXT_IVORY } from '../GameText'
import { Window } from '../Window'
import { BOARD_CARD_GAP_FRACTION, BOARD_CLOSE_INSET_PX, MATCH_POPUP_BACKGROUND, MATCH_POPUP_BORDER_COLOR, MATCH_POPUP_BORDER_PX, MATCH_POPUP_GAP_PX, MATCH_POPUP_POINTS_FONT_SIZE_PX, MATCH_POPUP_RADIUS_PX, MATCH_POPUP_RISE_PX, MATCH_POPUP_STREAK_FONT_SIZE_PX, getBoardCellSizePx, getBoardGridWidthPx, getBoardPlates, getBoardTitleOverlapPx, getBoardTopMarginPx, getCanvasMainWidthPx } from '../layout'
import { getCollectionForCheckpoint, levelInCollection } from '../../game/collections'
import { getCardFeedback, getCardFlip } from '../anim'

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

// The match popup (claim-bite style, see MATCH_POPUP_* in layout.ts), centred over the grid and
// rising while it shows: "+N" (the pair's base points: BASE_POINTS_PER_PAIR x the board's
// multiplier - the time bonus and error penalty land in the "Board complete!" total), and under it
// DOUBLE! for a second pair in a row or COMBO! from the third (gameFlow.matchStreak).
// No fade: tinting the bitmap text isn't applied on mobile, so it would stay while its badge faded.
function renderMatchPopup(start: number) {
  const progress = Math.min(1, (elapsedTime - start) / MATCH_ANIM_DURATION)
  const streakText = matchStreak >= 3 ? 'COMBO!' : matchStreak === 2 ? 'DOUBLE!' : null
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
      <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', position: { top: -Math.round(MATCH_POPUP_RISE_PX * progress) } }}>
        {renderPopupBadge('points', `+${Math.round(BASE_POINTS_PER_PAIR * SCORE_MULTIPLIER)}`, MATCH_POPUP_POINTS_FONT_SIZE_PX)}
        {streakText !== null && (
          <UiEntity uiTransform={{ margin: { top: MATCH_POPUP_GAP_PX }, flexShrink: 0 }}>
            {renderPopupBadge('streak', streakText, MATCH_POPUP_STREAK_FONT_SIZE_PX)}
          </UiEntity>
        )}
      </UiEntity>
    </UiEntity>
  )
}

// One popup badge: its padding scales with the text, as in claim-bite's popupBadge.
function renderPopupBadge(key: string, text: string, fontSize: number) {
  return (
    <UiEntity
      key={key}
      uiTransform={{
        flexDirection: 'row',
        alignItems: 'center',
        flexShrink: 0,
        padding: {
          left: Math.round(fontSize * 0.45),
          right: Math.round(fontSize * 0.45),
          top: Math.round(fontSize * 0.2),
          bottom: Math.round(fontSize * 0.2)
        },
        borderRadius: MATCH_POPUP_RADIUS_PX,
        borderWidth: MATCH_POPUP_BORDER_PX,
        borderColor: MATCH_POPUP_BORDER_COLOR
      }}
      uiBackground={{ color: MATCH_POPUP_BACKGROUND }}
    >
      <GameText text={text} fontSize={fontSize} />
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
      <GameText text={`${getCollectionForCheckpoint(currentCheckpoint).name} · Level ${levelInCollection(currentCheckpoint - 1)}`} color={TEXT_BROWN} fontSize={titleFont} />
    </UiEntity>
  )
}

// "Mismatches: N | Best Time: Xs" on the wooden plate under the board.
function StatsPlate() {
  const { statsWidth, statsHeight, statsFont } = getBoardPlates()
  const best = personalBests[bestTimeKey(currentCheckpoint, currentBoardIndex)]
  const bestText = best === undefined || best === NO_BEST_TIME ? 'Best Time: --' : `Best Time: ${best.toFixed(1)}s`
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
        <GameText text={`Mismatches: ${errors}`} fontSize={statsFont} />
      </UiEntity>
      <UiEntity uiTransform={{ width: 2, height: '45%', flexShrink: 0 }} uiBackground={{ color: TEXT_IVORY }} />
      <UiEntity uiTransform={{ width: 0, flexGrow: 1, height: '100%', alignItems: 'center', justifyContent: 'center' }}>
        <GameText text={bestText} fontSize={statsFont} />
      </UiEntity>
    </UiEntity>
  )
}
