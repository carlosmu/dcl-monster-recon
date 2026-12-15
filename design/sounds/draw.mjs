// Synthesizes the sound of a drawn round or fight. Run: node design/sounds/draw.mjs
// Two equal wooden notes on the same pitch: neither up (won) nor down (lost).
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const RATE = 44100
const SECONDS = 0.75
const NOTES_AT_S = [0, 0.17]
const TAU = 2 * Math.PI
// Each partial of a note: [Hz, level, decay in seconds]. A4 and the E below it, then the bar's overtone.
const PARTIALS = [[440, 1, 0.14], [329.63, 0.7, 0.16], [1760, 0.3, 0.03]]

const n = Math.round(SECONDS * RATE)
const data = new Float64Array(n)
for (const at of NOTES_AT_S) {
  const start = Math.round(at * RATE)
  for (let i = start; i < n; i++) {
    const t = (i - start) / RATE
    const attack = Math.min(1, t / 0.002)
    for (const [hz, level, decay] of PARTIALS) data[i] += attack * level * Math.sin(TAU * hz * t) * Math.exp(-t / decay)
  }
}
for (let i = 0; i < n; i++) data[i] *= Math.min(1, (n - 1 - i) / (0.03 * RATE))
const peak = data.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
const wav = Buffer.alloc(44 + n * 2)
wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8)
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22)
wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34)
wav.write('data', 36); wav.writeUInt32LE(n * 2, 40)
for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round((data[i] / peak) * 0.89 * 32767), 44 + i * 2) // peaks at -1 dB
writeFileSync(fileURLToPath(new URL('../../assets/audio/draw.wav', import.meta.url)), wav)
