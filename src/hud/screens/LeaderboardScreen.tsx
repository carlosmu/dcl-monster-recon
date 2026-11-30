import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { LEADERBOARD_AVATAR_SIZE_PX, LEADERBOARD_RANK_WIDTH_PX, LEADERBOARD_RESET_NOTE_FONT_SIZE_PX, LEADERBOARD_ROW_NAME_FONT_SIZE_PX, LEADERBOARD_ROW_SCORE_FONT_SIZE_PX, SCREEN_SUBTITLE_FONT_SIZE_PX, SCREEN_TEXT_COLOR } from '../layout'
import { DEBUG_BORDER_GREEN, DEBUG_BORDER_WHITE, DEBUG_LAYOUT_BORDERS } from '../../debugFlags'
import { FALLBACK_PROFILE_PIC_IMAGE } from '../atlas'
import { closeLeaderboard, leaderboard } from '../../game/gameFlow'
import { BitmapText, GERM_ONE_FONT, GERM_ONE_IMAGE_BROWN } from '../../bitmapFont'
import { getLeaderboardFaceUrl } from '../../leaderboardProfileCache'
import { Window } from '../Window'

export function LeaderboardScreen() {
  return (
    <Window title="Weekly Leaderboard" onClose={closeLeaderboard} minHeight="80%">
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
              {/* Rank, face and name take what the score leaves; a long name is cut, not pushed over it. */}
              <UiEntity uiTransform={{ width: 0, flexGrow: 1, flexDirection: 'row', alignItems: 'center', margin: { right: 12 } }}>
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
        uiTransform={{ width: '90%', height: LEADERBOARD_RESET_NOTE_FONT_SIZE_PX * 1.3, margin: { top: 12 } }}
      />
    </Window>
  )
}
