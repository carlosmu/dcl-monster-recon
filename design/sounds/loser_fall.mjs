// Synthesizes the candidates for the fight's loser falling off the screen. Run: node design/sounds/loser_fall.mjs
// The game uses B (card), copied to assets/audio/loser_fall.wav.
// Time 0 is the crash. In step with FightClash.tsx: the fall takes 1 s (CLASH_FALL_S), drops as t^2 and
// the card turns over 3 times, so it passes edge-on 6 times.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RATE = 44100
const FALL_S = 1
const HALF_TURNS = 6
const TAU = 2 * Math.PI
const OUT = dirname(fileURLToPath(import.meta.url))

function makeNoise(seed) {
  let s = seed
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 2147483648 - 1
  }
}

// Band-pass (state variable filter), its center moving with time
function makeBand(q) {
  let low = 0
  let band = 0
  return (x, hz) => {
    const g = Math.tan((Math.PI * Math.min(hz, RATE * 0.4)) / RATE)
    const k = 1 / q
    const v1 = (band + g * (x - low)) / (1 + g * (g + k))
    const v2 = low + g * v1
    band = 2 * v1 - band
    low = 2 * v2 - low
    return v1 * k
  }
}

// An oscillator that keeps its phase as the pitch moves
function makeOsc(wave) {
  let phase = 0
  return (hz) => {
    phase = (phase + hz / RATE) % 1
    return wave(phase)
  }
}
const sine = (p) => Math.sin(TAU * p)
const pulse = (p) => (p < 0.25 ? 1.5 : -0.5)
const hit = (t, start, decay) => (t < start ? 0 : Math.min(1, (t - start) / 0.002) * Math.exp(-(t - start) / decay))
// 1 as the card passes edge-on, 0 as it's flat
const edge = (t) => Math.abs(Math.sin((Math.PI * HALF_TURNS * t) / FALL_S))

function render(name, seconds, makeVoice) {
  const voice = makeVoice()
  const n = Math.round(seconds * RATE)
  const data = new Float64Array(n)
  for (let i = 0; i < n; i++) data[i] = Math.tanh(voice(i / RATE)) * Math.min(1, (n - 1 - i) / (0.03 * RATE))
  const peak = data.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
  const wav = Buffer.alloc(44 + n * 2)
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34)
  wav.write('data', 36); wav.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round((data[i] / peak) * 0.89 * 32767), 44 + i * 2) // peaks at -1 dB
  writeFileSync(join(OUT, name), wav)
}

// A: cartoon. A bonk, a slide whistle going down that wobbles with the turns, a far bump at the end.
render('loser_fall_a_cartoon.wav', 1.4, () => {
  const bonk = makeOsc(sine), whistle = makeOsc(sine), octave = makeOsc(sine), bump = makeOsc(sine)
  const noise = makeNoise(1), air = makeBand(3), click = makeBand(1)
  return (t) => {
    const fall = Math.min(1, t / FALL_S)
    const hz = 1500 * (260 / 1500) ** (fall ** 1.3) * (1 + 0.05 * Math.sin(TAU * HALF_TURNS * t))
    const level = Math.min(1, Math.max(0, t - 0.05) / 0.04) * (1 - 0.65 * fall) * (t < FALL_S ? 1 : Math.exp(-(t - FALL_S) / 0.015))
    const n = noise()
    return (
      0.9 * bonk(190 + 260 * Math.exp(-t / 0.025)) * hit(t, 0, 0.07) + 0.8 * click(n, 1800) * hit(t, 0, 0.015) +
      level * (0.42 * whistle(hz) + 0.07 * octave(hz * 2) + 0.25 * air(n, hz)) +
      0.4 * bump(60 + 60 * Math.exp(-Math.max(0, t - 1.08) / 0.03)) * hit(t, 1.08, 0.07)
    )
  }
})

// B: card. A slap, a flap of air each time the card passes edge-on, duller as it goes, a soft thud.
render('loser_fall_b_card.wav', 1.45, () => {
  const body = makeOsc(sine), thud = makeOsc(sine)
  const slapNoise = makeNoise(2), airNoise = makeNoise(3)
  const slap = makeBand(0.8), air = makeBand(1.6), rumble = makeBand(0.8), dust = makeBand(0.8)
  return (t) => {
    const fall = Math.min(1, t / FALL_S)
    const e = edge(t) ** 2.5
    const tail = t < FALL_S ? 1 : Math.exp(-(t - FALL_S) / 0.03)
    const a = airNoise()
    return (
      0.9 * body(85 + 150 * Math.exp(-t / 0.03)) * hit(t, 0, 0.09) + 1.6 * slap(slapNoise(), 2200) * hit(t, 0, 0.03) +
      tail * (1 - 0.6 * fall) * (2.2 * e * air(a, (2600 - 1900 * fall) * (0.6 + 0.6 * e)) + 0.5 * Math.min(1, t / 0.1) * rumble(a, 500 - 250 * fall)) +
      0.35 * thud(50 + 50 * Math.exp(-Math.max(0, t - 1.1) / 0.03)) * hit(t, 1.1, 0.09) + 0.35 * dust(a, 350) * hit(t, 1.1, 0.06)
    )
  }
})

// C: arcade. A noise crash, then a pulse wave going down in steps, two notes per half turn, and a low blip.
render('loser_fall_c_arcade.wav', 1.35, () => {
  const lead = makeOsc(pulse), sub = makeOsc(pulse), blip = makeOsc(pulse)
  const noise = makeNoise(4)
  let held = 0
  let count = 0
  return (t) => {
    if (count++ % 8 === 0) held = noise()
    const step = Math.min(HALF_TURNS * 2 - 1, Math.floor((t / FALL_S) * HALF_TURNS * 2))
    const inStep = t - (step * FALL_S) / (HALF_TURNS * 2)
    const note = 84 - 3 * step + (step % 2 ? 5 : 0)
    const hz = 440 * 2 ** ((note - 69) / 12) * (1 - 0.6 * Math.min(inStep, 0.09))
    const level = t < FALL_S ? (1 - 0.6 * t) * Math.exp(-inStep / 0.07) * Math.min(1, t / 0.03) : 0
    return (
      0.6 * held * hit(t, 0, 0.06) + level * (0.3 * lead(hz) + 0.14 * sub(hz / 2)) +
      0.3 * blip(98 - 45 * Math.min(1, Math.max(0, t - 1.05) / 0.12)) * hit(t, 1.05, 0.07)
    )
  }
})
