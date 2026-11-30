import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { DEBUG_BORDER_BLUE, DEBUG_BORDER_GREEN, DEBUG_BORDER_WHITE, DEBUG_CELL_LABELS, DEBUG_LAYOUT_BORDERS } from '../../debugFlags'
import { BACK_IMAGE, BACK_UVS, getUvsForQuadrant } from '../atlas'
import { BASE_POINTS_PER_PAIR, COLS, MATCH_ANIM_DURATION, NO_BEST_TIME, ROWS, bestTimeKey, cells, closeBoard, currentBoardIndex, currentCardGrid, currentCardImage, currentCheckpoint, elapsedTime, errors, flipCell, matchAnimStart, matchStreak, personalBests, SCORE_MULTIPLIER } from '../../game/gameFlow'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE } from '../../bitmapFont'
import { Window } from '../Window'
import { BOARD_STATS_PLATE_COLOR, BOARD_STATS_PLATE_GAP_PX, BOARD_STATS_PLATE_HEIGHT_PX, BOARD_STATS_PLATE_WIDTH_PX, MATCH_POPUP_BACKGROUND, MATCH_POPUP_BORDER_COLOR, MATCH_POPUP_BORDER_PX, MATCH_POPUP_GAP_PX, MATCH_POPUP_POINTS_FONT_SIZE_PX, MATCH_POPUP_RADIUS_PX, MATCH_POPUP_RISE_PX, MATCH_POPUP_STREAK_FONT_SIZE_PX, SCREEN_SUBTITLE_FONT_SIZE_PX, SCREEN_TEXT_COLOR, getBoardCellSizePx, getBoardGridWidthPx } from '../layout'
import { getCollectionForCheckpoint } from '../../game/collections'
import { getCardFeedback } from '../anim'

export function BoardScreen() {
  return (
    // The board window (close button in its top-right corner), then the stats plate under it.
    // The music toggle lives at the left of the HUD bar (Header.tsx).
    <UiEntity uiTransform={{ width: '100%', flexDirection: 'column', alignItems: 'center' }}>
    {/* clipContent: backstop only. getBoardCellSizePx() already sizes the cards to the height left on
    screen; if that estimate is ever off, clip instead of letting cards spill past the parchment. */}
    <Window title={`${getCollectionForCheckpoint(currentCheckpoint).name} - Level ${currentCheckpoint}`} onClose={closeBoard} minHeight="60%" clipContent>
      <UiEntity
        uiTransform={{
          width: getBoardGridWidthPx(COLS, ROWS),
          height: 'auto',
          flexDirection: 'column',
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
                return (
                <UiEntity
                  key={rowIndex * COLS + colIndex}
                  uiTransform={{
                    width: cellSize,
                    height: cellSize,
                    flexShrink: 0,
                    position: { left: mismatch?.offsetX ?? 0 },
                    borderWidth: mismatch?.borderWidth ?? (DEBUG_LAYOUT_BORDERS ? 2 : 0),
                    borderColor: mismatch?.borderColor ?? DEBUG_BORDER_BLUE
                  }}
                  uiBackground={
                    cell.revealed
                      ? { textureMode: 'stretch', texture: { src: currentCardImage }, uvs: getUvsForQuadrant(cell.frontQuadrant, currentCardGrid) }
                      : { textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: BACK_UVS }
                  }
                  onMouseDown={() => flipCell(cell)}
                >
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
    const size = cellSize * feedback.scale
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
        {renderPopupBadge('points', `+${BASE_POINTS_PER_PAIR * SCORE_MULTIPLIER}`, MATCH_POPUP_POINTS_FONT_SIZE_PX)}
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
      <BitmapText text={text} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={fontSize} />
    </UiEntity>
  )
}

// "Mismatches: N | Best Time: Xs" under the board.
// PLACEHOLDER ART: a dark rounded plate until the final wooden plate sprite lands.
function StatsPlate() {
  const best = personalBests[bestTimeKey(currentCheckpoint, currentBoardIndex)]
  const bestText = best === undefined || best === NO_BEST_TIME ? 'Best Time: --' : `Best Time: ${best.toFixed(1)}s`
  return (
    <UiEntity
      uiTransform={{
        width: BOARD_STATS_PLATE_WIDTH_PX,
        height: BOARD_STATS_PLATE_HEIGHT_PX,
        flexShrink: 0,
        margin: { top: BOARD_STATS_PLATE_GAP_PX },
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 12,
        borderWidth: 3,
        borderColor: SCREEN_TEXT_COLOR
      }}
      uiBackground={{ color: BOARD_STATS_PLATE_COLOR }}
    >
      <UiEntity uiTransform={{ width: '50%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
        <BitmapText text={`Mismatches: ${errors}`} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} />
      </UiEntity>
      <UiEntity uiTransform={{ width: 2, height: '60%', flexShrink: 0 }} uiBackground={{ color: Color4.White() }} />
      <UiEntity uiTransform={{ width: '50%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
        <BitmapText text={bestText} font={GERM_ONE_FONT} image={GERM_ONE_IMAGE} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} />
      </UiEntity>
    </UiEntity>
  )
}
