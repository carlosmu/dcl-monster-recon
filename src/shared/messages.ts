import { Schemas } from '@dcl/sdk/ecs'
import { registerMessages } from '@dcl/sdk/network'

// A fight as it travels to the client (design/data-v2.md, FightRecord): each team is 3 monsters in
// fight order, and matchUps[i] is attacker team[i] vs defender team[i].
const FightMonsterSchema = Schemas.Map({ slot: Schemas.Number, type: Schemas.String, level: Schemas.Number, captures: Schemas.Number })
const FightFields = {
  id: Schemas.String,
  at: Schemas.Number,
  attackerAddress: Schemas.String,
  attackerName: Schemas.String,
  attackerTeam: Schemas.Array(FightMonsterSchema),
  defenderAddress: Schemas.String,
  defenderName: Schemas.String,
  defenderTeam: Schemas.Array(FightMonsterSchema),
  matchUps: Schemas.Array(Schemas.Map({ winner: Schemas.String, reason: Schemas.String })),
  winner: Schemas.String,
  decidedBy: Schemas.String,
  // Star change each side got (0 for practice fights).
  attackerStars: Schemas.Number,
  defenderStars: Schemas.Number,
  // The attacker's monsters (slots) that lost 1 power with this fight.
  powerLost: Schemas.Array(Schemas.Number)
}

export const Messages = {
  // Client -> Server: reported every time a board is won.
  reportScore: Schemas.Map({ playerName: Schemas.String, points: Schemas.Number }),
  // Server -> Client: current top-of-leaderboard snapshot. weekId is the UTC date of the week's
  // Monday - it lets a client that's been connected across the Monday 00:00 UTC reset tell "I'm not
  // in the top N" (keep my score) apart from "the week rolled over" (my score is back to 0).
  leaderboardUpdate: Schemas.Map({
    weekId: Schemas.String,
    // level: highest level the wallet has won (0 = none), same as leaderboardAllTimeUpdate's.
    entries: Schemas.Array(
      Schemas.Map({ playerName: Schemas.String, score: Schemas.Number, address: Schemas.String, level: Schemas.Number })
    )
  }),
  // Client -> Server: ask for the current leaderboard snapshot (e.g. on scene load) - the
  // server's own startup broadcast only reaches whoever is already connected at that instant,
  // which is never a client that joins afterward.
  requestLeaderboard: Schemas.Map({}),
  // Server -> Client: current top-of-leaderboard snapshot for the all-time total (sum of every
  // week's score per wallet, never resets). Sent alongside leaderboardUpdate on every reportScore
  // and on requestLeaderboard. level is the highest level the wallet has won (0 = none).
  leaderboardAllTimeUpdate: Schemas.Map({
    entries: Schemas.Array(
      Schemas.Map({ playerName: Schemas.String, score: Schemas.Number, address: Schemas.String, level: Schemas.Number })
    )
  }),
  // Server -> Client: the current season's Memory Match points (shared/seasons.ts), summed over the
  // season like leaderboardUpdate's over the week. season is 0 (and entries empty) before Season 1.
  // Sent alongside leaderboardUpdate.
  leaderboardSeasonUpdate: Schemas.Map({
    season: Schemas.Number,
    entries: Schemas.Array(
      Schemas.Map({ playerName: Schemas.String, score: Schemas.Number, address: Schemas.String, level: Schemas.Number })
    )
  }),
  // Client -> Server: ask for the caller's own place on the season's board (the leaderboard's bottom
  // row), which leaderboardSeasonUpdate only carries for the top N. Sent when that window opens.
  requestMySeasonRank: Schemas.Map({}),
  // Server -> Client: position is 1-based, 0 without points this season.
  mySeasonRankUpdate: Schemas.Map({ position: Schemas.Number, score: Schemas.Number, level: Schemas.Number }),
  // Client -> Server: ask for the caller's own running score for the current week. Unlike
  // leaderboardUpdate (which only ever carries the top N), this always answers with the caller's
  // real total - the server keeps every player's score, not just the top N, it just never
  // broadcasts the rest. Sent once on scene load so a player outside the top N sees their real
  // score instead of the fresh client's totalScore of 0.
  requestMyScore: Schemas.Map({}),
  // Server -> Client: the caller's own score for the current week.
  myScoreUpdate: Schemas.Map({ score: Schemas.Number }),
  // Server -> Client: periodic heartbeat so clients can tell the server is alive.
  serverTick: Schemas.Map({ tick: Schemas.Number }),
  // Client -> Server: ask for the caller's personal best time on a board (e.g. when it's opened).
  requestBestTime: Schemas.Map({ checkpoint: Schemas.Number, boardIndex: Schemas.Number }),
  // Client -> Server: reported every time a board is won, with the time it took to clear it.
  // Only affects best-time tracking - checkpoint/monster unlock now happens via
  // reportMonsterCaught below, since completing the last board only spawns a catchable prize in
  // the scene, it doesn't unlock the checkpoint by itself.
  reportBoardTime: Schemas.Map({
    playerName: Schemas.String,
    checkpoint: Schemas.Number,
    boardIndex: Schemas.Number,
    timeSeconds: Schemas.Number
  }),
  // Client -> Server: sent only when the player physically catches the prize spawned in the scene
  // after clearing a checkpoint's last board. This is what actually unlocks the monster/checkpoint -
  // the server updates collectedMonsters/collectionCounts/highestUnlockedCheckpoint for this player.
  // If the player exhausts their catch attempts instead, this is never sent and nothing unlocks.
  reportMonsterCaught: Schemas.Map({ playerName: Schemas.String, checkpoint: Schemas.Number }),
  // Server -> Client (broadcast to everyone): a notable event just happened, for the "activity feed"
  // sidebar. amount is only meaningful for kind 'points' (points earned); checkpoint is only
  // meaningful for kind 'captured' (1-based, the monster's number) - unused fields are
  // sent as 0 since Schemas.Map has no optional fields. kind is 'points' | 'captured' | 'bestTime'.
  playerNotification: Schemas.Map({
    playerName: Schemas.String,
    address: Schemas.String,
    kind: Schemas.String,
    amount: Schemas.Number,
    checkpoint: Schemas.Number
  }),
  // Server -> Client: the caller's personal best time for a board. bestTimeSeconds is -1 when no record exists yet.
  personalBestUpdate: Schemas.Map({ checkpoint: Schemas.Number, boardIndex: Schemas.Number, bestTimeSeconds: Schemas.Number }),
  // Client -> Server: ask for the caller's checkpoint/codex progress (e.g. on scene load).
  requestProgress: Schemas.Map({}),
  // Server -> Client: the caller's checkpoint/codex progress. collectedMonsters/collectionCounts
  // are indexed by checkpoint slot (0-based), same as the client's own arrays.
  progressUpdate: Schemas.Map({
    highestUnlockedCheckpoint: Schemas.Number,
    collectedMonsters: Schemas.Array(Schemas.Boolean),
    collectionCounts: Schemas.Array(Schemas.Number)
  }),
  // Client -> Server: ask for the caller's Weekly Rewards status for the current week (scene load
  // and every time the panel is opened). Day participation itself is never sent by the client - the
  // server registers it on reportMonsterCaught (a level completed), see weeklyRewards.ts.
  requestWeeklyRewards: Schemas.Map({}),
  // Server -> Client: the caller's Weekly Rewards status. completedDays are UTC dates (YYYY-MM-DD),
  // progress is their count capped at requiredDays. claimOrder is the caller's 1-based claim position
  // this week (0 = not claimed, or claimed before positions were tracked); the first earlySlots earn
  // the instant reward.
  weeklyRewardsUpdate: Schemas.Map({
    weekId: Schemas.String,
    completedDays: Schemas.Array(Schemas.String),
    progress: Schemas.Number,
    requiredDays: Schemas.Number,
    claimed: Schemas.Boolean,
    claimOrder: Schemas.Number,
    earlySlots: Schemas.Number
  }),
  // Client -> Server: try to claim this week's reward. The server validates progress/claimed.
  claimWeeklyReward: Schemas.Map({ playerName: Schemas.String }),
  // Server -> Client: outcome of claimWeeklyReward, message is the key of the text to show (src/i18n).
  weeklyRewardClaimResult: Schemas.Map({ success: Schemas.Boolean, claimed: Schemas.Boolean, message: Schemas.String }),
  // TEMP (duration calibration): Client -> Server, ask for every bestTime-* entry the caller has
  // recorded, so they can be dumped to console after a full playthrough and used to recalibrate
  // each board's `duration` in checkpoints.json. Remove once calibration is done.
  requestAllBestTimes: Schemas.Map({}),
  // TEMP (duration calibration): Server -> Client, one entry per recorded bestTime-{checkpoint}-
  // {boardIndex} key. Remove once calibration is done.
  allBestTimesUpdate: Schemas.Map({
    entries: Schemas.Array(Schemas.Map({ key: Schemas.String, seconds: Schemas.Number }))
  }),
  // Client -> Server: ask for the caller's saved teams (scene load).
  requestTeams: Schemas.Map({}),
  // Client -> Server: save the defence team (kind 'defense', the only team since attacks pick a
  // card per round). slots are the 3 monsters in fight order; the server checks each is caught and
  // one of each type.
  saveTeam: Schemas.Map({ playerName: Schemas.String, kind: Schemas.String, slots: Schemas.Array(Schemas.Number) }),
  // Server -> Client: the caller's defence ([] = not set, -1 = a hole left by the old attack team).
  // error is '' unless the last saveTeam was rejected, then it's the key of the text to show (src/i18n) and nothing changed.
  teamsUpdate: Schemas.Map({ defense: Schemas.Array(Schemas.Number), error: Schemas.String }),
  // Client -> Server: ask for the players the caller can attack (everyone with a defence team but
  // the caller). Server -> Client: them, by stars (the client derives the rank, shared/stars.ts);
  // attackedToday = already attacked since the last 10:00 UTC (one attack per rival a day).
  // The first one is always the practice rival (practice = true, shared/combat.ts TRAINING_RIVAL).
  requestRivals: Schemas.Map({}),
  rivalsUpdate: Schemas.Map({
    rivals: Schemas.Array(
      Schemas.Map({
        address: Schemas.String,
        playerName: Schemas.String,
        stars: Schemas.Number,
        // Position in this week's battle ranking of their rank (0 = not in it yet).
        weeklyPosition: Schemas.Number,
        attackedToday: Schemas.Boolean,
        practice: Schemas.Boolean,
        // For the caller's best monsters (shared/combat.ts Difficulty); '' while they lack a type.
        difficulty: Schemas.String
      })
    )
  }),
  // Round-by-round attack (design/roadmap-v2.md, "Pelea por rondas"). Client -> Server: start a
  // fight against a rival's saved defence; the server claims the daily attack and
  // answers with the whole defence in fight order, so the player picks knowing what they face. table is the fight table the attacker stands at (its index in
  // fight_tables, by entity number). Server -> Client: fightStarted (error '' unless refused).
  startFight: Schemas.Map({ playerName: Schemas.String, defender: Schemas.String, table: Schemas.Number }),
  fightStarted: Schemas.Map({ error: Schemas.String, defenderAddress: Schemas.String, defenderName: Schemas.String, defenderTeam: Schemas.Array(FightMonsterSchema) }),
  // Client -> Server: play one caught monster in the next round (a type not played yet this
  // fight). Server -> Client: that round's result. After the third, the
  // whole fight comes in fightResult as before.
  playRound: Schemas.Map({ slot: Schemas.Number }),
  roundResult: Schemas.Map({
    error: Schemas.String,
    round: Schemas.Number,
    attacker: FightMonsterSchema,
    defender: FightMonsterSchema,
    winner: Schemas.String,
    reason: Schemas.String
  }),
  // Client -> Server: the player left the open fight. With a round played it's a defeat (no
  // fightResult, it just goes to the history); before that it's cancelled and the daily attack comes back.
  cancelFight: Schemas.Map({}),
  // Server -> every client: what's on a fight table, for its 3D cards (game/tableFightView.ts) - at
  // the start, after each round and at the end. attacker are the slots played so
  // far, defender the whole defence, winners each round's winner. result is '' while it's
  // playing, the fight's winner once it's over, or 'cancel' when the player left it.
  // The addresses are for the players' faces.
  // Client -> Server: requestTableFights, for the fights already on when the scene loads.
  tableFight: Schemas.Map({
    table: Schemas.Number,
    attackerAddress: Schemas.String,
    attackerName: Schemas.String,
    defenderAddress: Schemas.String,
    defenderName: Schemas.String,
    attacker: Schemas.Array(Schemas.Number),
    defender: Schemas.Array(Schemas.Number),
    winners: Schemas.Array(Schemas.String),
    result: Schemas.String
  }),
  requestTableFights: Schemas.Map({}),
  // Server -> Client: a fight just resolved. error is '' unless the attack was refused, then the
  // rest is empty and error is shown as-is.
  fightResult: Schemas.Map({ error: Schemas.String, ...FightFields }),
  // Client -> Server: ask for the caller's fight history. Server -> Client: their last fights,
  // attacks made and defences, newest first (practice fights aren't kept).
  requestBattleHistory: Schemas.Map({}),
  // Client -> Server: ask for the caller's battle stats. Server -> Client: them (scene load and after
  // each fight); the rank is derived from stars (shared/stars.ts).
  requestBattleStats: Schemas.Map({}),
  // Client -> Server: ask for this week's challenge progress. Server -> Client: it (scene load and
  // whenever it changes): progress[i] is for WEEKLY_CHALLENGES[i] (shared/challenges.ts), capped at
  // its target.
  requestChallenges: Schemas.Map({}),
  challengesUpdate: Schemas.Map({ weekId: Schemas.String, progress: Schemas.Array(Schemas.Number) }),
  // Client -> Server: should the welcome panel (and its combat tutorial) open? Server -> Client: yes
  // only the first time for an account with no saved progress; asking marks it shown.
  requestTutorial: Schemas.Map({}),
  tutorialUpdate: Schemas.Map({ show: Schemas.Boolean }),
  // The language picked in the HUD, kept per account. Client -> Server: ask for it / save it.
  // Server -> Client: the saved one ('' = never picked).
  requestLanguage: Schemas.Map({}),
  setLanguage: Schemas.Map({ language: Schemas.String }),
  languageUpdate: Schemas.Map({ language: Schemas.String }),
  // Preview debug panel options, kept per account so they survive a scene reload. Client -> Server:
  // ask for them / save them. Server -> Client: the saved ones (server/debugSettings.ts DEFAULTS when
  // never saved). starterMonsters / allMonsters add monsters to the progress the game sees, unsaved.
  // fakeRivals lists the made-up rivals (debugFlags DEBUG_FAKE_RIVALS).
  requestDebugSettings: Schemas.Map({}),
  saveDebugSettings: Schemas.Map({ skipSplash: Schemas.Boolean, starterMonsters: Schemas.Boolean, allMonsters: Schemas.Boolean, fakeRivals: Schemas.Boolean }),
  debugSettingsUpdate: Schemas.Map({ skipSplash: Schemas.Boolean, starterMonsters: Schemas.Boolean, allMonsters: Schemas.Boolean, fakeRivals: Schemas.Boolean }),
  // Client -> Server: ask for this week's battle ranking of one rank (shared/stars.ts RANKS name).
  // Server -> Client: its top entries by stars gained since Monday 10:00 UTC, and the caller's own
  // position in it (0 = not in it).
  requestBattleRanking: Schemas.Map({ rank: Schemas.String }),
  battleRankingUpdate: Schemas.Map({
    weekId: Schemas.String,
    rank: Schemas.String,
    entries: Schemas.Array(Schemas.Map({ address: Schemas.String, playerName: Schemas.String, starsGained: Schemas.Number })),
    myPosition: Schemas.Number,
    myStarsGained: Schemas.Number
  }),
  battleStatsUpdate: Schemas.Map({ stars: Schemas.Number, wins: Schemas.Number, losses: Schemas.Number, draws: Schemas.Number }),
  // seenAt: when the caller last opened their history (defences after it are new to them).
  battleHistoryUpdate: Schemas.Map({ fights: Schemas.Array(Schemas.Map(FightFields)), seenAt: Schemas.Number }),
  // Client -> Server: the caller opened their history; everything in it is seen now.
  markBattleSeen: Schemas.Map({}),
  // Client -> Server: ask the server to consolidate every leaderboard week and every known
  // player's progress/best-times into one dated snapshot key, so it can be pulled with a single
  // `sdk-commands storage scene get`. Ignored unless the caller is OWNER_ADDRESS (see server.ts).
  requestBackup: Schemas.Map({}),
  // Server -> Client: confirms the backup snapshot was written and under which key.
  backupComplete: Schemas.Map({ snapshotKey: Schemas.String, playerCount: Schemas.Number })
}

export const room = registerMessages(Messages)
