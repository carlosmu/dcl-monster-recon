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
export const DRAW_CLIP = 'assets/audio/fail.mp3'
export const FIGHT_WON_CLIP = 'assets/audio/wingame.mp3'
export let musicMuted = false
// Everything that isn't music: the one-shots below, the chase's ticking and the monster's cackle (prizeChase.ts).
export let sfxMuted = false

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
export let drawEntity: Entity
export let fightWonEntity: Entity

function startMusic(entity: Entity, clip: string) {
  AudioSource.createOrReplace(entity, { audioClipUrl: clip, playing: true, loop: true, volume: 1, global: true })
}

// Stopped by taking its AudioSource away, not with playing = false: the mobile client ignores that one
// when it lands just as the clip is starting over (its player reads as stopped, then loops), and the music
// went on under the next one.
function stopMusic(entity: Entity) {
  AudioSource.deleteFrom(entity)
}

export function playAmbientMusic() {
  if (musicMuted) return
  startMusic(ambientMusicEntity, AMBIENT_MUSIC_CLIP)
}

export function stopAmbientMusic() {
  stopMusic(ambientMusicEntity)
}

export function playBoardMusic() {
  stopAmbientMusic()
  if (musicMuted) return
  startMusic(boardMusicEntity, BOARD_MUSIC_CLIP)
}

export function stopBoardMusic() {
  stopMusic(boardMusicEntity)
}

export function playFightMusic() {
  if (musicMuted) return
  startMusic(fightMusicEntity, FIGHT_MUSIC_CLIP)
}

export function stopFightMusic() {
  stopMusic(fightMusicEntity)
}

// The chase's ticking loop: remembered while muted, so it comes back if unmuted mid-chase.
let tickingOn = false

export function playTickingSound() {
  tickingOn = true
  AudioSource.getMutable(tickingEntity).playing = !sfxMuted
}

export function stopTickingSound() {
  tickingOn = false
  AudioSource.getMutable(tickingEntity).playing = false
}

// Plays a one-shot effect from its start, unless they're muted.
const playedSfx = new Set<Entity>()

function playSfx(entity: Entity, clip: string) {
  if (sfxMuted) return
  playedSfx.add(entity)
  // playSound() always emits a CRDT PUT, so repeated calls reliably retrigger from the start
  // (unlike toggling `playing` directly, which can collapse same-tick writes and no-op).
  AudioSource.playSound(entity, clip, true)
}

export function playBoardEndSound() {
  playSfx(boardEndEntity, BOARD_END_CLIP)
}

export function playTimeoutSound() {
  playSfx(timeoutEntity, TIMEOUT_CLIP)
}

export function playPrizeSound() {
  playSfx(prizeEntity, PRIZE_CLIP)
}

export function playMatchSound() {
  playSfx(matchEntity, MATCH_CLIP)
}

export function playCountdownSound() {
  playSfx(countdownEntity, COUNTDOWN_CLIP)
}

export function playFailSound() {
  playSfx(failEntity, FAIL_CLIP)
}

export function playLoseAChanceSound() {
  playSfx(loseAChanceEntity, LOSE_A_CHANCE_CLIP)
}

export function playLoserFallSound() {
  playSfx(loserFallEntity, LOSER_FALL_CLIP)
}

export function playPointsCountSound() {
  playSfx(pointsCountEntity, POINTS_COUNT_CLIP)
}

export function playRoundLostSound() {
  playSfx(roundLostEntity, ROUND_LOST_CLIP)
}

export function playRoundWonSound() {
  playSfx(roundWonEntity, ROUND_WON_CLIP)
}

export function playDrawSound() {
  playSfx(drawEntity, DRAW_CLIP)
}

export function playFightWonSound() {
  playSfx(fightWonEntity, FIGHT_WON_CLIP)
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

  drawEntity = engine.addEntity()
  Transform.create(drawEntity)
  AudioSource.create(drawEntity, { audioClipUrl: DRAW_CLIP, playing: false, loop: false, volume: 0.8, global: true })

  fightWonEntity = engine.addEntity()
  Transform.create(fightWonEntity)
  AudioSource.create(fightWonEntity, { audioClipUrl: FIGHT_WON_CLIP, playing: false, loop: false, volume: 0.8, global: true })
}

export function toggleMusicMuted() {
  musicMuted = !musicMuted
}

// Muting also cuts the effects still sounding. (Stopped rather than at volume 0: turning the volume back
// up would write `playing: true` again and replay every one-shot.)
export function toggleSfxMuted() {
  sfxMuted = !sfxMuted
  if (sfxMuted) for (const entity of playedSfx) AudioSource.stopSound(entity)
  AudioSource.getMutable(tickingEntity).playing = tickingOn && !sfxMuted
}
