// Synthesizes the ticks of the "Board complete!" points counting up. Run: node design/sounds/points_count.mjs
// One clip per part of the score (pairs, time bonus, errors): a tick every 50 ms. It starts again with the
// next part, LEVEL_COMPLETE_STEP (0.35 s) later, right on the last tick, so the parts sound as one run.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const RATE = 44100
const TICKS = 8
const TICK_EVERY_S = 0.05
const TAU = 2 * Math.PI

const n = Math.round(((TICKS - 1) * TICK_EVERY_S + 0.06) * RATE)
const data = new Float64Array(n)
for (let tick = 0; tick < TICKS; tick++) {
  const start = Math.round(tick * TICK_EVERY_S * RATE)
  const hz = tick % 2 === 0 ? 2100 : 1900 // tic, toc
  for (let i = start; i < n; i++) {
    const t = (i - start) / RATE
    const attack = Math.min(1, t / 0.0005)
    data[i] += attack * (Math.sin(TAU * hz * t) * Math.exp(-t / 0.006) + 0.4 * Math.sin(TAU * hz * 2.7 * t) * Math.exp(-t / 0.002))
  }
}
const peak = data.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
const wav = Buffer.alloc(44 + n * 2)
wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8)
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22)
wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34)
wav.write('data', 36); wav.writeUInt32LE(n * 2, 40)
for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round((data[i] / peak) * 0.7 * 32767), 44 + i * 2) // peaks at -3 dB
writeFileSync(fileURLToPath(new URL('../../assets/audio/points_count.wav', import.meta.url)), wav)
