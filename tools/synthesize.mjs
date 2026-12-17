// Original Najad oscillator patches. Render at build time, then decode only
// the requested register on the device. Nothing is fetched from a sample service.
import fs from 'node:fs'
export const target = process.argv.includes('--dev') ? 'public' : 'dist'
const rate = 24000,
  tau = 2 * Math.PI
const { sin, cos, exp, tanh } = Math
const patches = [
  (a, t) => sin(a + 2.7 * exp(-5 * t) * sin(2 * a)) + 0.17 * sin(a * 3.01),
  (a, t) => sin(a) + 0.38 * sin(a * 1.004) + 0.38 * sin(a * 0.996) + 0.28 * sin(2 * a + 0.5 * sin(4 * t)),
  (a, t) => sin(a) + 0.44 * sin(a * 2.013) * exp(-1.7 * t) + 0.18 * sin(a * 5.31) * exp(-4 * t),
  (a, t) => tanh(1.45 * sin(a) + 0.5 * sin(2 * a) + 0.3 * exp(-6 * t) * sin(4 * a)),
  (a, t) => sin(a) + 0.53 * sin(2 * a + 1.6 * exp(-6 * t) * sin(3 * a)) + 0.22 * sin(a * 0.998),
  (a, t) => sin(a + sin(a * 2.02) * 0.8) * (0.74 + 0.26 * cos(t * 31)) + 0.18 * sin(3 * a),
  (a, t) => sin(a + 3.1 * exp(-11 * t) * sin(2.998 * a)) + 0.28 * sin(2.004 * a),
  (a, t) => sin(a) + 0.6 * sin(a * 1.503) * exp(-t) + 0.26 * sin(a * 2.01),
  (a, t) => tanh(3 * sin(a) + 1.2 * sin(2 * a) * sin(13 * t)) + 0.23 * sin(4 * a),
  (a, t) => sin(a + 2 * exp(-18 * t) * sin(5.3 * a)) + 0.4 * sin(2 * a) + 0.15 * sin(3 * a),
  (a, t) => sin(a + 0.09 * sin(t * 33)) + 0.31 * sin(3 * a) + 0.16 * sin(5 * a) + 0.08 * sin(7 * a),
  (a, t) => sin(a) + 0.58 * sin(a * 2.71) * exp(-2 * t) + 0.34 * sin(a * 4.43) * exp(-3 * t),
]
const attack = [0.004, 0.18, 0.002, 0.006, 0.003, 0.035, 0.002, 0.11, 0.015, 0.001, 0.04, 0.003]
const decay = [1.6, 0.42, 1.4, 0.85, 1.6, 0.68, 3.8, 0.4, 0.58, 4.2, 0.56, 2.1]
fs.mkdirSync(target + '/timbres', { recursive: true })
for (const [i, patch] of patches.entries())
  for (const note of [48, 60, 72]) {
    const root = i === 3 || i === 4 ? note - 12 : note
    const freq = 440 * 2 ** ((root - 69) / 12)
    const length = rate * (decay[i] > 3 ? 1 : 2)
    const bytes = Buffer.alloc(44 + length * 2)
    bytes.write('RIFF')
    bytes.writeUInt32LE(bytes.length - 8, 4)
    bytes.write('WAVEfmt ', 8)
    bytes.writeUInt32LE(16, 16)
    bytes.writeUInt16LE(1, 20)
    bytes.writeUInt16LE(1, 22)
    bytes.writeUInt32LE(rate, 24)
    bytes.writeUInt32LE(rate * 2, 28)
    bytes.writeUInt16LE(2, 32)
    bytes.writeUInt16LE(16, 34)
    bytes.write('data', 36)
    bytes.writeUInt32LE(length * 2, 40)
    const samples = new Float32Array(length)
    let peak = 0.01
    for (let j = 0; j < length; j++) {
      const t = j / rate
      const value =
        patch(tau * freq * t, t) *
        Math.min(1, t / attack[i], (length - 1 - j) / (rate * 0.22)) *
        exp(-decay[i] * t)
      samples[j] = value
      peak = Math.max(peak, Math.abs(value))
    }
    samples.forEach((v, j) => bytes.writeInt16LE(Math.round((22000 * v) / peak), 44 + 2 * j))
    fs.writeFileSync(target + '/timbres/' + i + '-' + root + '.wav', bytes)
  }
