import { AudioSource, Entity, Transform, engine } from '@dcl/sdk/ecs'

export const AMBIENT_MUSIC_CLIP = 'assets/audio/ambient_01.mp3'
// const AMBIENT_MUSIC_CLIP = 'assets/audio/ambient_02_halloween.mp3'
export const BOARD_MUSIC_CLIP = 'assets/audio/ingame_01.mp3'
// const BOARD_MUSIC_CLIP = 'assets/audio/ingame_02_halloween.mp3'
export const FIGHT_MUSIC_CLIP = 'assets/audio/fight_bg.mp3'
export const BOARD_END_CLIP = 'assets/audio/get_points.mp3'
// const TIMEOUT_CLIP = 'assets/audio/timeout.mp3'
export const TIMEOUT_CLIP = 'assets/audio/timeout_halloween.mp3'
// const PRIZE_CLIP = 'assets/audio/collected.mp3'
export const PRIZE_CLIP = 'assets/audio/collected_halloween.mp3'
export const MATCH_CLIP = 'assets/audio/match.mp3'
export const COUNTDOWN_CLIP = 'assets/audio/countdown.mp3'
export const FAIL_CLIP = 'assets/audio/fail.mp3'
export const TICKING_CLIP = 'assets/audio/ticking.mp3'
export const LOSE_A_CHANCE_CLIP = 'assets/audio/lose_a_chance.mp3'
export const LOSER_FALL_CLIP = 'assets/audio/loser_fall.wav'
export const POINTS_COUNT_CLIP = 'assets/audio/points_count.wav'
export const ROUND_LOST_CLIP = 'assets/audio/round_lost.wav'
export const ROUND_WON_CLIP = 'assets/audio/get_points.mp3'
export const FIGHT_WON_CLIP = 'assets/audio/wingame.mp3'
export let musicMuted = false

export let ambientMusicEntity: Entity
export let boardMusicEntity: Entity
export let fightMusicEntity: Entity
export let boardEndEntity: Entity
export let prizeEntity: Entity
export let matchEntity: Entity
export let countdownEntity: Entity
export let failEntity: Entity
export let timeoutEntity: Entity
export let tickingEntity: Entity
export let loseAChanceEntity: Entity
export let loserFallEntity: Entity
export let pointsCountEntity: Entity
export let roundLostEntity: Entity
export let roundWonEntity: Entity
export let fightWonEntity: Entity

export function playAmbientMusic() {
  if (musicMuted) return
  AudioSource.getMutable(ambientMusicEntity).playing = true
}

export function stopAmbientMusic() {
  AudioSource.getMutable(ambientMusicEntity).playing = false
}

export function playBoardMusic() {
  stopAmbientMusic()
  if (musicMuted) return
  AudioSource.getMutable(boardMusicEntity).playing = true
}

export function stopBoardMusic() {
  AudioSource.getMutable(boardMusicEntity).playing = false
}

export function playFightMusic() {
  if (musicMuted) return
  AudioSource.getMutable(fightMusicEntity).playing = true
}

export function stopFightMusic() {
  AudioSource.getMutable(fightMusicEntity).playing = false
}

export function playTickingSound() {
  AudioSource.getMutable(tickingEntity).playing = true
}

export function stopTickingSound() {
  AudioSource.getMutable(tickingEntity).playing = false
}

export function playBoardEndSound() {
  // playSound() always emits a CRDT PUT, so repeated calls reliably retrigger from the start
  // (unlike toggling `playing` directly, which can collapse same-tick writes and no-op).
  AudioSource.playSound(boardEndEntity, BOARD_END_CLIP, true)
}

export function playTimeoutSound() {
  AudioSource.playSound(timeoutEntity, TIMEOUT_CLIP, true)
}

export function playPrizeSound() {
  AudioSource.playSound(prizeEntity, PRIZE_CLIP, true)
}

export function playMatchSound() {
  AudioSource.playSound(matchEntity, MATCH_CLIP, true)
}

export function playCountdownSound() {
  AudioSource.playSound(countdownEntity, COUNTDOWN_CLIP, true)
}

export function playFailSound() {
  AudioSource.playSound(failEntity, FAIL_CLIP, true)
}

export function playLoseAChanceSound() {
  AudioSource.playSound(loseAChanceEntity, LOSE_A_CHANCE_CLIP, true)
}

export function playLoserFallSound() {
  AudioSource.playSound(loserFallEntity, LOSER_FALL_CLIP, true)
}

export function playPointsCountSound() {
  AudioSource.playSound(pointsCountEntity, POINTS_COUNT_CLIP, true)
}

export function playRoundLostSound() {
  AudioSource.playSound(roundLostEntity, ROUND_LOST_CLIP, true)
}

export function playRoundWonSound() {
  AudioSource.playSound(roundWonEntity, ROUND_WON_CLIP, true)
}

export function playFightWonSound() {
  AudioSource.playSound(fightWonEntity, FIGHT_WON_CLIP, true)
}

// Creates every audio entity the game uses. Called once from setupGame().
export function setupAudio() {
  ambientMusicEntity = engine.addEntity()
  Transform.create(ambientMusicEntity)
  AudioSource.create(ambientMusicEntity, { audioClipUrl: AMBIENT_MUSIC_CLIP, playing: true, loop: true, volume: 1, global: true })

  boardMusicEntity = engine.addEntity()
  Transform.create(boardMusicEntity)
  AudioSource.create(boardMusicEntity, { audioClipUrl: BOARD_MUSIC_CLIP, playing: false, loop: true, volume: 1, global: true })

  fightMusicEntity = engine.addEntity()
  Transform.create(fightMusicEntity)
  AudioSource.create(fightMusicEntity, { audioClipUrl: FIGHT_MUSIC_CLIP, playing: false, loop: true, volume: 1, global: true })

  boardEndEntity = engine.addEntity()
  Transform.create(boardEndEntity)
  AudioSource.create(boardEndEntity, { audioClipUrl: BOARD_END_CLIP, playing: false, loop: false, volume: 0.8, global: true })

  prizeEntity = engine.addEntity()
  Transform.create(prizeEntity)
  AudioSource.create(prizeEntity, { audioClipUrl: PRIZE_CLIP, playing: false, loop: false, volume: 0.8, global: true })

  matchEntity = engine.addEntity()
  Transform.create(matchEntity)
  AudioSource.create(matchEntity, { audioClipUrl: MATCH_CLIP, playing: false, loop: false, volume: 0.8, global: true })

  countdownEntity = engine.addEntity()
  Transform.create(countdownEntity)
  AudioSource.create(countdownEntity, { audioClipUrl: COUNTDOWN_CLIP, playing: false, loop: false, volume: 0.5, global: true })

  failEntity = engine.addEntity()
  Transform.create(failEntity)
  AudioSource.create(failEntity, { audioClipUrl: FAIL_CLIP, playing: false, loop: false, volume: 0.8, global: true })

  timeoutEntity = engine.addEntity()
  Transform.create(timeoutEntity)
  AudioSource.create(timeoutEntity, { audioClipUrl: TIMEOUT_CLIP, playing: false, loop: false, volume: 0.8, global: true })

  tickingEntity = engine.addEntity()
  Transform.create(tickingEntity)
  AudioSource.create(tickingEntity, { audioClipUrl: TICKING_CLIP, playing: false, loop: true, volume: 0.6, global: true })

  loseAChanceEntity = engine.addEntity()
  Transform.create(loseAChanceEntity)
  AudioSource.create(loseAChanceEntity, { audioClipUrl: LOSE_A_CHANCE_CLIP, playing: false, loop: false, volume: 0.8, global: true })

  loserFallEntity = engine.addEntity()
  Transform.create(loserFallEntity)
  AudioSource.create(loserFallEntity, { audioClipUrl: LOSER_FALL_CLIP, playing: false, loop: false, volume: 0.8, global: true })

  pointsCountEntity = engine.addEntity()
  Transform.create(pointsCountEntity)
  AudioSource.create(pointsCountEntity, { audioClipUrl: POINTS_COUNT_CLIP, playing: false, loop: false, volume: 0.6, global: true })

  roundLostEntity = engine.addEntity()
  Transform.create(roundLostEntity)
  AudioSource.create(roundLostEntity, { audioClipUrl: ROUND_LOST_CLIP, playing: false, loop: false, volume: 0.8, global: true })

  roundWonEntity = engine.addEntity()
  Transform.create(roundWonEntity)
  AudioSource.create(roundWonEntity, { audioClipUrl: ROUND_WON_CLIP, playing: false, loop: false, volume: 0.8, global: true })

  fightWonEntity = engine.addEntity()
  Transform.create(fightWonEntity)
  AudioSource.create(fightWonEntity, { audioClipUrl: FIGHT_WON_CLIP, playing: false, loop: false, volume: 0.8, global: true })
}

export function toggleMusicMuted() {
  musicMuted = !musicMuted
}
