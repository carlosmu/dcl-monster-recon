import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { CLOSE_BUTTON_SIZE_PX, LEADERBOARD_AVATAR_SIZE_PX, LEADERBOARD_RANK_WIDTH_PX, LEADERBOARD_RESET_NOTE_FONT_SIZE_PX, LEADERBOARD_ROW_NAME_FONT_SIZE_PX, LEADERBOARD_ROW_SCORE_FONT_SIZE_PX, SCREEN_SUBTITLE_FONT_SIZE_PX, SCREEN_TEXT_COLOR, SCREEN_TITLE_FONT_SIZE_PX, getFramePaddingPx } from '../layout'
import { DEBUG_BORDER_GREEN, DEBUG_BORDER_RED, DEBUG_BORDER_WHITE, DEBUG_LAYOUT_BORDERS } from '../../debugFlags'
import { ATLAS_02_IMAGE, BOARD_FRAME_IMAGE, CLOSE_BUTTON_UVS, FALLBACK_PROFILE_PIC_IMAGE, FRAME_SLICE } from '../atlas'
import { closeLeaderboard, leaderboard } from '../../game/gameFlow'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE_BROWN } from '../../bitmapFont'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'

export function LeaderboardScreen() {
  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: 'auto',
        minHeight: '80%',
        maxHeight: '100%',
        flexDirection: 'column',
        alignItems: 'center',
        padding: getFramePaddingPx(),
        borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
        borderColor: DEBUG_BORDER_RED
      }}
      uiBackground={{
        textureMode: 'nine-slices',
        texture: { src: BOARD_FRAME_IMAGE },
        textureSlices: { top: FRAME_SLICE, bottom: FRAME_SLICE, left: FRAME_SLICE, right: FRAME_SLICE }
      }}
    >
      <UiEntity
        uiTransform={{
          width: CLOSE_BUTTON_SIZE_PX,
          height: CLOSE_BUTTON_SIZE_PX,
          positionType: 'absolute',
          position: { top: 8, right: 8 },
          alignItems: 'center',
          justifyContent: 'center'
        }}
        uiBackground={{ textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: CLOSE_BUTTON_UVS }}
        onMouseDown={() => closeLeaderboard()}
      />
      <BitmapText
        text="Weekly Leaderboard"
        font={GERM_ONE_FONT}
        image={GERM_ONE_IMAGE_BROWN}
        fontSize={SCREEN_TITLE_FONT_SIZE_PX}
        uiTransform={{
          margin: { bottom: 12 },
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_WHITE
        }}
      />
      <UiEntity
        uiTransform={{
          width: '90%',
          flexDirection: 'column',
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_WHITE
        }}
      >
        {leaderboard.length === 0 ? (
          <BitmapText text="No scores yet" font={GERM_ONE_FONT} image={GERM_ONE_IMAGE_BROWN} fontSize={SCREEN_SUBTITLE_FONT_SIZE_PX} uiTransform={{ width: '100%' }} align="center" />
        ) : (
          leaderboard.map((entry, index) => (
            <UiEntity
              key={index}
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
              <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
                <Label
                  value={`${index + 1}.`}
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
                    texture: { src: getLeaderboardFaceUrl(entry.address) ?? FALLBACK_PROFILE_PIC_IMAGE },
                    uvs: [0, 0, 0, 1, 1, 1, 1, 0],
                    color: Color4.White()
                  }}
                />
                <Label
                  value={entry.playerName}
                  fontSize={LEADERBOARD_ROW_NAME_FONT_SIZE_PX}
                  color={SCREEN_TEXT_COLOR}
                  textWrap="nowrap"
                  textAlign="middle-left"
                  uiTransform={{
                    width: 'auto',
                    height: LEADERBOARD_ROW_NAME_FONT_SIZE_PX * 1.3,
                    flexShrink: 0,
                    overflow: 'hidden'
                  }}
                />
              </UiEntity>
              <BitmapText
                text={`${entry.score}`}
                font={GERM_ONE_FONT}
                image={GERM_ONE_IMAGE_BROWN}
                fontSize={LEADERBOARD_ROW_SCORE_FONT_SIZE_PX}
              />
            </UiEntity>
          ))
        )}
      </UiEntity>
      <Label
        value="*Resets every Monday at 10AM UTC."
        fontSize={LEADERBOARD_RESET_NOTE_FONT_SIZE_PX}
        color={SCREEN_TEXT_COLOR}
        textAlign="middle-center"
        uiTransform={{ width: '90%', margin: { top: 12 } }}
      />
    </UiEntity>
  )
}
