import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { WEEKLY_REWARDS_ENABLED, WeeklyRewardsPanel, WeeklyRewardsUi, WeeklyRewardsUiProps, isWeeklyRewardsPanelOpen } from '../weeklyRewards'
import { ATLAS_02_IMAGE, BACK_IMAGE, BOARD_FRAME_IMAGE, CALENDAR_ICON_UVS, CLOSE_BUTTON_UVS, FRAME_SLICE, WEEKLY_REWARDS_BADGE_UVS, WEEKLY_REWARDS_BUTTON_UVS, WEEKLY_REWARDS_CHAMPION_ICON_UVS, WEEKLY_REWARDS_CHECKBOX_OFF_UVS, WEEKLY_REWARDS_CHECKBOX_ON_UVS, WEEKLY_REWARDS_CLAIM_UVS, WEEKLY_REWARDS_CREDITS_ICON_UVS, WEEKLY_REWARDS_EARLY_ICON_UVS, WEEKLY_REWARDS_GLOW_UVS, WEEKLY_REWARDS_ICON_UVS, WEEKLY_REWARDS_LUCKY_ICON_UVS } from './atlas'
import { BODY_PADDING_PX, CANVAS_MAIN_PADDING_PX, CLOSE_BUTTON_SIZE_PX, CORNER_BUTTON_ICON_SIZE_PX, getCanvasMainWidthPx, getFramePaddingPx } from './layout'
import { TexturePreloader, renderSpinner } from './components'
import { closeCodexOrLeaderboard, countdownStart, gameOver, mainButtonIsFight, playerInPlayArea, preloadWarmupDone, screen, showBattleRivals, toastPhase, won } from '../game/gameFlow'
import { getCapturedError } from '../errorTrap'
import { ErrorOverlay } from './screens/ErrorOverlay'
import { DEBUG_BORDER_GREEN, DEBUG_BORDER_RED, DEBUG_LAYOUT_BORDERS, isDebugPanelEnabled } from '../debugFlags'
import { DebugPanel } from './screens/DebugPanel'
import { Header, HudLanguageList } from './screens/Header'
import { CollectButton } from './screens/CollectButton'
import { WalkToCampHint } from './screens/WalkToCampHint'
import { CornerNav } from './screens/CornerNav'
import { isBoardWindowVisible } from './anim'
import { FullScreenArea, RightPanelArea } from './Window'
import { getHudVisibility, isFullScreenWindowOpen, isRivalsPanelOpen } from './visibility'
import { Countdown } from './screens/Countdown'
import { BoardScreen } from './screens/BoardScreen'
import { CheckpointSelectScreen } from './screens/CheckpointSelectScreen'
import { CodexScreen } from './screens/CodexScreen'
import { LeaderboardScreen } from './screens/LeaderboardScreen'
import { BattleScreen } from './screens/BattleScreen'
import { FightHand, MobileFightButton } from './screens/FightHand'
import { LeaveFightDialog } from './screens/FightExit'
import { battleView, isFightResultShown, isHandShown, isLeaveAsked } from '../game/battle'
import { RivalsPanel } from './screens/RivalsPanel'
import { FightClash } from './screens/FightClash'
import { FightResultPanel } from './screens/FightResultPanel'
import { ChallengesScreen } from './screens/ChallengesScreen'
import { TutorialScreen } from './screens/TutorialScreen'
import { NotificationFeed } from './screens/NotificationFeed'
import { TimesUpOverlay } from './screens/TimesUpOverlay'
import { RewardSpotlight } from './screens/RewardSpotlight'
import { WinToast } from './screens/WinToast'
import { LevelCompletePanel } from './screens/LevelCompletePanel'
import { isTutorialCinematicActive } from '../tutorialChase'
import { TutorialLetterbox } from './screens/TutorialLetterbox'
import { SpiderRain } from '../spider'
import { BatRain } from '../bat'
import { Splash, isSplashActive } from '../splash'
import { t } from '../i18n'

// Shared by the Weekly Rewards entry button (WeeklyRewardsUi) and its panel (WeeklyRewardsPanel),
// which render in different places.
export function getWeeklyRewardsUiProps(): WeeklyRewardsUiProps {
  return {
    frameBackground: {
      textureMode: 'nine-slices',
      texture: { src: BOARD_FRAME_IMAGE },
      textureSlices: { top: FRAME_SLICE, bottom: FRAME_SLICE, left: FRAME_SLICE, right: FRAME_SLICE }
    },
    framePadding: getFramePaddingPx(),
    closeButtonBackground: { textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: CLOSE_BUTTON_UVS },
    closeButtonSize: CLOSE_BUTTON_SIZE_PX,
    calendarIconBackground: { textureMode: 'stretch', texture: { src: BACK_IMAGE }, uvs: CALENDAR_ICON_UVS },
    earlyRewardIconBackground: { textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_EARLY_ICON_UVS },
    championIconBackground: { textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_CHAMPION_ICON_UVS },
    luckyPlayerIconBackground: { textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_LUCKY_ICON_UVS },
    creditsIconBackground: { textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_CREDITS_ICON_UVS },
    checkboxOnBackground: { textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_CHECKBOX_ON_UVS },
    checkboxOffBackground: { textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_CHECKBOX_OFF_UVS },
    entryButtonBackground: { textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_BUTTON_UVS },
    entryButtonIcon: { textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_ICON_UVS },
    entryButtonGlow: { textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_GLOW_UVS },
    entryButtonBadge: { textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_BADGE_UVS },
    claimButtonBackground: { textureMode: 'stretch', texture: { src: ATLAS_02_IMAGE }, uvs: WEEKLY_REWARDS_CLAIM_UVS },
    renderSpinner,
    onOpen: closeCodexOrLeaderboard,
    // Same top inset (canvas_main's top padding) and height as the header's score box/icons.
    hudTop: CANVAS_MAIN_PADDING_PX,
    hudHeight: CORNER_BUTTON_ICON_SIZE_PX
  }
}

export const MemoryMatchUi = () => (
  <UiEntity
    uiTransform={{
      width: '100%',
      height: '100%',
      flexDirection: 'column',
      alignItems: 'center'
    }}
    uiBackground={{ color: screen === 'board' ? Color4.create(0, 0, 0, 0.2) : Color4.create(0, 0, 0, 0) }}
  >
    {!preloadWarmupDone && <TexturePreloader />}
    {/* TEMP (crash diagnosis): see errorTrap.ts. Plain Label on purpose - the sprite font would be
        one more thing that could fail while we're trying to read why something else failed. */}
    {getCapturedError() !== null && (
      <ErrorOverlay />
    )}
    {/* canvas_main: the safe-area column. Reserves 8% top/bottom for the system bar and stays
        within the 30%-75% horizontal safe zone (40% wide, centered). Reuse this for all scene UI;
        a sibling "canvas-sidebar" can be added later for anything that belongs outside this column. */}
    <UiEntity
      uiTransform={{
        width: getCanvasMainWidthPx(),
        // Stays '100%' (real, unscaled) rather than a raw-px 1080 - height isn't part of the
        // reported bug, and a raw px height would letterbox (stop filling the real screen height)
        // whenever width - not height - ends up being the scale factor's constraining axis
        // (the common case: any portrait/narrower-than-16:9 screen).
        height: '100%',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: { top: CANVAS_MAIN_PADDING_PX, bottom: CANVAS_MAIN_PADDING_PX },
        borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
        borderColor: DEBUG_BORDER_GREEN
      }}
    >
      {/* header: score+timer/play (left) | leaderboard+codex+checkpoints (right) */}
      <Header />

      {/* body */}
      <UiEntity
        uiTransform={{
          width: '100%',
          height: '100%',
          padding: { top: BODY_PADDING_PX, bottom: BODY_PADDING_PX },
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: DEBUG_LAYOUT_BORDERS ? 2 : 0,
          borderColor: DEBUG_BORDER_RED
        }}
      >
        {/* Also hidden for the whole Weekly Rewards claim celebration (its toast's lifetime). */}
        {/* At a fight table (once Battle is unlocked) the button reads FIGHT instead. */}
        {screen === 'hidden' && playerInPlayArea && !isWeeklyRewardsPanelOpen() && toastPhase !== 'rewardClaimed' &&
          (mainButtonIsFight ? <CollectButton label={t('main.fight')} onPress={showBattleRivals} /> : <CollectButton />)}
        {screen === 'hidden' && !playerInPlayArea && !isWeeklyRewardsPanelOpen() && toastPhase !== 'rewardClaimed' && !isSplashActive() &&
          <WalkToCampHint />}

        {screen === 'board' && !won && !gameOver && countdownStart !== null && (
          <Countdown />
        )}

        {isBoardWindowVisible() && (
          <BoardScreen />
        )}

        {screen === 'checkpointSelect' && (
          <CheckpointSelectScreen />
        )}

        {screen === 'inventory' && !isFullScreenWindowOpen() && (
          <CodexScreen />
        )}

        {screen === 'leaderboard' && !isFullScreenWindowOpen() && (
          <LeaderboardScreen />
        )}

        {screen === 'battle' && !isRivalsPanelOpen() && battleView !== 'fight' && !isFullScreenWindowOpen() && (
          <BattleScreen />
        )}
        {screen === 'battle' && isHandShown() && <FightHand />}

        {screen === 'challenges' && !isFullScreenWindowOpen() && (
          <ChallengesScreen />
        )}

        {screen === 'tutorial' && (
          <TutorialScreen />
        )}
        {/* Weekly Rewards panel: same slot and sizing as the Leaderboard/Monster Codex screens, but
        layered over the body (with the body's own padding) instead of replacing `screen`, since it
        can open over the board. */}
        {isWeeklyRewardsPanelOpen() && (
          <UiEntity
            uiTransform={{
              positionType: 'absolute',
              position: { top: 0, left: 0 },
              width: '100%',
              height: '100%',
              padding: { top: BODY_PADDING_PX, bottom: BODY_PADDING_PX },
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <WeeklyRewardsPanel {...getWeeklyRewardsUiProps()} />
          </UiEntity>
        )}
      </UiEntity>

    </UiEntity>

    {screen === 'battle' && isHandShown() && <MobileFightButton />}

    {/* Beside the player: the rival selector, then each round of the fight and its result. */}
    {screen === 'battle' && (battleView === 'rivals' || battleView === 'fight') && (
      <RightPanelArea>
        {battleView === 'rivals' ? <RivalsPanel /> : isFightResultShown() ? <FightResultPanel /> : <FightClash />}
      </RightPanelArea>
    )}

    {/* Secondary navigation, top-right corner of the screen (outside canvas_main), and the
    notification feed under it. When each one hides: see visibility.ts. */}
    {getHudVisibility().cornerRow && <CornerNav />}
    {getHudVisibility().notificationFeed && <NotificationFeed />}

    {gameOver && !won && (
      <TimesUpOverlay />
    )}

    {/* Spinner + pulsing monster icon, centered on screen - separate from the bottom toast so it
    reads as "the reward", while the toast box below just carries the "Monster Collected!" text.
    Visible for exactly as long as the toast phase is (including its slide in/out window). The
    Weekly Rewards claim reuses it with the reward (gift) icon instead of the monster. */}
    {(toastPhase === 'monsterCollected' || toastPhase === 'rewardClaimed') && (
      <RewardSpotlight />
    )}

    {toastPhase === 'boardComplete' && <LevelCompletePanel />}

    {toastPhase !== null && toastPhase !== 'boardComplete' && (
      <WinToast />
    )}

    {WEEKLY_REWARDS_ENABLED && !isFullScreenWindowOpen() && <WeeklyRewardsUi {...getWeeklyRewardsUiProps()} />}

    <HudLanguageList />

    {/* Over the hand and Fight!, which it covers. */}
    {screen === 'battle' && isLeaveAsked() && <LeaveFightDialog />}

    {/* The corner row's windows on mobile: over the whole screen, everything else hidden (visibility.ts). */}
    {isFullScreenWindowOpen() && screen === 'inventory' && <CodexScreen fullScreen />}
    {isFullScreenWindowOpen() && screen !== 'inventory' && (
      <FullScreenArea>
        {screen === 'leaderboard' ? <LeaderboardScreen /> : screen === 'challenges' ? <ChallengesScreen /> : <BattleScreen />}
      </FullScreenArea>
    )}

    {/* Cinema-style letterbox bars for the first-monster tutorial cinematic (see tutorialChase.ts) -
    last sibling so it draws over everything else, full-screen (not just canvas_main). */}
    {isTutorialCinematicActive() && (
      <TutorialLetterbox />
    )}
    {/* Testing tools, left edge of the screen; preview only. */}
    {isDebugPanelEnabled() && !isFullScreenWindowOpen() && <DebugPanel />}
    <SpiderRain />
    <BatRain />
    <Splash />
  </UiEntity>
)
