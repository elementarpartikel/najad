// Keep the worker independent of the instrument bank in music.ts. The spelling
// is checked against music.roots in the transposition test.
const roots = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
export const frameSeconds = 0.1
const size = 2048
const hann = Float32Array.from({ length: size }, (_, i) => Math.sin((Math.PI * i) / size) ** 2)
const cos = Float32Array.from({ length: size / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / size))
const sin = Float32Array.from({ length: size / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / size))
const reversed = new Uint16Array(size)
for (let i = 1; i < size; i++) reversed[i] = (reversed[i >> 1] >> 1) + (i % 2) * (size / 2)

// Downsample just this window with a low-pass filter to prevent high
// frequencies folding into the pitch range. Load in bit-reversed FFT order.
function windowed(input: Float32Array, out: Float32Array, start: number, step: number, kernel: Float32Array) {
  for (let i = 0; i < size; i++, start += step) {
    let value = 0
    const end = Math.min(input.length - start, kernel.length)
    for (let j = Math.max(0, -start); j < end; j++) value += kernel[j] * input[start + j]
    out[reversed[i]] = value * hann[i]
  }
}

// One complex FFT for both channels. Adding the powers at +f and -f cancels
// cross terms, preserving notes even when the channels are in opposite phase.
function spectrum(re: Float32Array, im: Float32Array, power: Float32Array) {
  for (let half = 1; half < size; half *= 2) {
    const stride = size / (2 * half)
    for (let base = 0; base < size; base += 2 * half) {
      for (let i = base, k = 0; i < base + half; i++, k += stride) {
        const j = i + half
        const x = re[j] * cos[k] + im[j] * sin[k]
        const y = im[j] * cos[k] - re[j] * sin[k]
        re[j] = re[i] - x
        im[j] = im[i] - y
        re[i] += x
        im[i] += y
      }
    }
  }
  for (let i = 1; i < size / 2; i++) {
    power[i] = re[i] ** 2 + im[i] ** 2 + re[size - i] ** 2 + im[size - i] ** 2
  }
}

function pitches(power: Float32Array, hz: number, level: number) {
  const row = Array<number>(24).fill(0)
  let peak = 0
  let total = 0
  const low = Math.round(28 / hz)
  const high = Math.round(1600 / hz)
  for (let i = low; i <= high; i++) {
    peak = Math.max(peak, power[i])
    total += power[i]
  }
  // Require a narrow peak above the noise. Compare it to the input level
  // in this hop so a neighbouring chord cannot fill a pause through overlap.
  if (!(peak > 0.01 && peak > 0.04 * total && peak > level * 0.002 && peak < level * 20)) return row
  const peaks: { frequency: number; weight: number }[] = []
  for (let i = low; i <= high; i++) {
    const value = power[i]
    if (value < peak * 0.016 || value < power[i - 1] || value <= power[i + 1]) continue
    // A short transient, or only the tail of the preceding note in a noisy
    // pause, spreads its energy across many bins even at a local maximum.
    let nearby = 0
    for (let j = i - 4; j <= i + 4; j++) nearby += power[j]
    if (value < nearby * 0.32) continue
    // Interpolate a Hann peak from the amplitudes in its three nearest bins.
    const left = Math.sqrt(power[i - 1])
    const right = Math.sqrt(power[i + 1])
    const offset = (2 * (right - left)) / (left + 2 * Math.sqrt(value) + right)
    const frequency = (i + offset) * hz
    const weight = Math.sqrt(value / peak)
    // Weak integer multiples of a stronger fundamental are usually overtones.
    if (
      peaks.some((p) => {
        const multiple = Math.round(frequency / p.frequency)
        return (
          multiple >= 2 &&
          weight < 0.6 * p.weight &&
          Math.abs(frequency - multiple * p.frequency) < Math.max(1.5, 0.012 * frequency)
        )
      })
    )
      continue
    peaks.push({ frequency, weight })
    const midi = Math.round(69 + 12 * Math.log2(frequency / 440))
    row[midi % 12] += weight
    if (midi < 54) row[12 + (midi % 12)] += weight
  }
  return row
}

function estimateKey(rows: number[][]) {
  const sounding = rows.filter((row) => row.some((value) => value > 0))
  if (sounding.length < 5) return { uncertain: true }
  const tones = Array<number>(12).fill(0)
  const bass = Array<number>(12).fill(0)
  for (const row of sounding) {
    const total = row.slice(0, 12).reduce((a, b) => a + b)
    for (let i = 0; i < 12; i++) {
      tones[i] += row[i] / total / sounding.length
      bass[i] += row[i + 12] / total / sounding.length
    }
  }
  const strong = tones.filter((n) => n > 0.055).length
  if (strong < 3) return { uncertain: true }
  const candidates = []
  for (const [root, name] of roots.entries()) {
    for (const minor of [false, true]) {
      const scale = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]
      const third = (root + (minor ? 3 : 4)) % 12
      const fifth = (root + 7) % 12
      if (Math.min(tones[root], tones[third], tones[fifth]) < 0.04) continue
      // Reward scale coverage and the tonic triad. Allow the raised seventh
      // in minor. Opening and closing chords help separate relative keys.
      let fit = scale.reduce((n, step) => n + tones[(root + step) % 12], 0)
      if (minor) fit += 0.75 * tones[(root + 11) % 12]
      let score = fit + 0.5 * tones[root] + 0.3 * (tones[third] + tones[fifth]) + 0.3 * bass[root]
      for (const row of [sounding[0], sounding[sounding.length - 1]]) {
        score += 0.06 * Math.min(row[root], row[third], row[fifth])
      }
      candidates.push({ key: name + (minor ? 'm' : ''), score, fit })
    }
  }
  const [first, second] = candidates.sort((a, b) => b.score - a.score)
  if (!first || first.fit < 0.8) return { uncertain: true }
  const margin = first.score - (second?.score ?? 0)
  return { key: first.key, uncertain: strong < 5 || first.fit < 0.9 || margin < 0.07 }
}

export function chroma(
  channels: Float32Array[],
  rate: number,
): {
  rows: number[][]
  key?: string
  uncertain: boolean
} {
  const [left, right] = channels
  if (!left || !Number.isFinite(rate) || rate < 4000) return { rows: [], uncertain: true }
  const step = Math.max(1, Math.floor(rate / 5500))
  const kernel = Float32Array.from({ length: 4 * step + 1 }, (_, i) => {
    const x = Math.PI * (i / step - 2)
    return ((x ? Math.sin(0.7 * x) / x : 0.7) * (0.5 + 0.5 * Math.cos(x / 2))) / step
  })
  const re = new Float32Array(size)
  const im = new Float32Array(size)
  const power = new Float32Array(size / 2)
  const hop = rate * frameSeconds
  const rows: number[][] = []
  for (let frame = 0; frame * hop < left.length; frame++) {
    let energy = 0
    const end = Math.min(left.length, Math.round((frame + 1) * hop))
    for (const input of channels) {
      for (let i = Math.round(frame * hop); i < end; i++) energy += input[i] ** 2
    }
    if (!energy) {
      rows.push(Array<number>(24).fill(0))
      continue
    }
    const start = Math.round((frame + 0.5) * hop) - (size / 2 + 2) * step
    windowed(left, re, start, step, kernel)
    if (right) windowed(right, im, start, step, kernel)
    else im.fill(0)
    spectrum(re, im, power)
    rows.push(pitches(power, rate / step / size, (energy / hop) * (size / 2) ** 2))
  }
  return { rows, ...estimateKey(rows) }
}
