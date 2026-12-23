import type { Sound } from './music'
import type { SynthPatch } from './synth'
export type PatternJob = {
  sound: Sound
  bpm: number
  barSteps?: number
  signals: Float32Array[]
  zones?: { gain: number; offset: number; root: number; index: number }[]
}
// Match the closest visible pad. A late attack in the final cell belongs to this loop.
export function drumCell(step: number, total: number) {
  return Math.min(Math.round(step), Math.ceil(total) - 1)
}
// Both the editor and playback use the last visible pad before a bar line.
export function drumColumn(x: number, steps: number, total: number) {
  return drumCell(x, Math.min(total, (Math.floor(x / steps) + 1) * steps))
}
// Only the onset wraps. A sample tail must never bleed into the start of the clip.
export function struckAt(step: number, s: Sound, barSteps = 16) {
  if (s.kind !== 0 || !s.swing || drumColumn(step, barSteps, (s.beats ?? Infinity) * 4) % 2 !== 1) return step
  const hit = step + (s.swing ?? 0) * 0.5
  return s.beats ? hit % (4 * s.beats) : hit
}
export const drumGain = (s: Sound, n: number, v = 1) => (s.drumLevels?.[n] ?? 1) * v
// A centred kit stays mono. A panned kit transfers both channels in one
// planar buffer, preserving the original worker queue and its memory cap.
export const stereoKit = (s: Sound) =>
  s.kind === 0 && !!s.drumPan && !!s.notes?.some(([, n, , v]) => !!s.drumPan?.[n] && drumGain(s, n, v) > 0)
// One-pole low-pass shared with the live Web Audio filter.
export const toneCoefficient = (tone = 1, rate = 44100) =>
  tone === 1 ? 1 : 1 - Math.exp((-2 * Math.PI * 200 * 100 ** tone) / rate)
// Each pattern is rendered once per tempo. Playback and WAV export share the same samples.
// Interpolate one shared sine table. The tonal loops otherwise evaluate
// multiple transcendental functions for each sample of each note.
const cycleSize = 8192
const wavetable = Float32Array.from({ length: cycleSize + 1 }, (_, i) =>
  Math.sin((i * 2 * Math.PI) / cycleSize),
)
function sine(phase: number) {
  const base = Math.floor(phase),
    i = base & (cycleSize - 1)
  return wavetable[i] + (wavetable[i + 1] - wavetable[i]) * (phase - base)
}
// A whole-number FM ratio repeats exactly once per carrier cycle. Build its
// sine series only when the waveform changes. All four waves are odd.
const tableSize = 1024
const stride = cycleSize / tableSize
const harmonics = 64
const tables = new Map<number, Float32Array<ArrayBuffer>>()
let shape = ''
const spectrum = new Float64Array(harmonics + 1)
function analyseWave(p: SynthPatch) {
  spectrum.fill(0)
  for (let j = 1; j < tableSize / 2; j++) {
    const phase = stride * j
    const angle = phase / cycleSize + (p.fm * sine(phase * p.ratio)) / (2 * Math.PI)
    const x = angle - Math.round(angle)
    const value =
      p.wave === 'sine'
        ? sine(x * cycleSize)
        : p.wave === 'square'
          ? Math.sign(x)
          : p.wave === 'sawtooth'
            ? 2 * x
            : Math.sign(x) * (1 - Math.abs(4 * Math.abs(x) - 1))
    for (let k = 1; k <= harmonics; k++)
      spectrum[k] += value * wavetable[(k * phase) & (cycleSize - 1)] * (4 / tableSize)
  }
}
// One shape, at most 64 tables of 4 KiB each. Leave headroom for the LFO
// and the second oscillator below the 44.1 kHz mix's Nyquist frequency.
export function synthNote(p: SynthPatch, pitch: number) {
  const key = [p.wave, p.fm, p.ratio].join(':')
  if (shape !== key) {
    shape = key
    tables.clear()
    analyseWave(p)
  }
  const hz = 440 * 2 ** ((pitch - 69) / 12)
  const spread = 2 ** (p.detune / 2400)
  const limit = Math.min(harmonics, Math.floor(20000 / hz))
  let table = tables.get(limit)
  if (!table) {
    // Reuse the same lower harmonics. Always add in ascending order to
    // ensure bit-for-bit repeatability regardless of previous notes.
    let nearest = 0
    for (const n of tables.keys()) if (n < limit && n > nearest) nearest = n
    table = tables.get(nearest)?.slice() ?? new Float32Array(tableSize)
    for (let k = nearest + 1; k <= limit; k++) {
      const amplitude = spectrum[k]
      if (Math.abs(amplitude) >= 1e-6)
        for (let j = 1; j < tableSize / 2; j++)
          table[j] += amplitude * wavetable[(k * j * stride) & (cycleSize - 1)]
      if (k % 8 === 0 && k < limit) {
        const partial = table.slice()
        for (let j = 1; j < tableSize / 2; j++) partial[tableSize - j] = -partial[j]
        tables.set(k, partial)
      }
    }
    for (let j = 1; j < tableSize / 2; j++) table[tableSize - j] = -table[j]
    tables.set(limit, table)
  }
  return {
    table,
    low: hz / spread,
    high: hz * spread,
    mix: p.detune ? 0.4 : 0,
  }
}
// Resonant low-pass. Match Web Audio's lowpass biquad, including its dB
// convention for Q. Compensate for gain at high resonance.
export function synthFilter(p: SynthPatch, rate: number) {
  const frequency = Math.min(p.cutoff, 0.49 * rate)
  const gain = 0.25 / Math.max(1, p.resonance ** 0.7)
  const w = (2 * Math.PI * frequency) / rate
  const a = Math.sin(w) / (2 * p.resonance)
  const b = (gain * (1 - Math.cos(w))) / (2 * (1 + a))
  return {
    frequency,
    gain,
    q: 20 * Math.log10(p.resonance),
    b,
    a1: (-2 * Math.cos(w)) / (1 + a),
    a2: (1 - a) / (1 + a),
  }
}
function readTable(table: Float32Array, phase: number) {
  const base = Math.floor(phase)
  const i = base & (tableSize - 1)
  return table[i] + (table[(i + 1) & (tableSize - 1)] - table[i]) * (phase - base)
}
function synthPattern(
  p: SynthPatch,
  notes: NonNullable<Sound['notes']>,
  out: Float32Array<ArrayBuffer>,
  step: number,
  rate: number,
) {
  const attack = (p.attack * rate) / 1000
  const decay = (p.decay * rate) / 1000
  const release = (p.release * rate) / 1000
  const envelope = (j: number) =>
    j < attack ? j / attack : 1 - (1 - p.sustain) * Math.min(1, (j - attack) / decay)
  for (const [x, pitch, len, v = 1] of notes) {
    const pos = Math.round(x * step)
    const gate = len * step
    const count = Math.min(out.length - pos, Math.ceil(gate + release))
    const { table, low, high, mix } = synthNote(p, pitch)
    let phase = 0,
      speed = tableSize / rate
    const held = envelope(gate)
    for (let j = 0; j < count; j++) {
      // AudioBufferSource.detune is sampled once per Web Audio quantum.
      if (p.vibrato && !(j & 127))
        speed = (tableSize / rate) * 2 ** ((p.vibrato * sine((j * p.rate * cycleSize) / rate)) / 1200)
      const env = j < gate ? envelope(j) : held * (1 - (j - gate) / release)
      const value = readTable(table, phase * low)
      out[pos + j] += v * env * (mix ? value + mix * (readTable(table, phase * high) - value) : value)
      phase += speed
    }
  }
  // The filter is linear, so one pass on the sum replaces one per voice.
  const { b, a1, a2 } = synthFilter(p, rate)
  let z1 = 0,
    z2 = 0
  for (let j = 0; j < out.length; j++) {
    const input = out[j] * b
    const y = input + z1
    z1 = 2 * input - a1 * y + z2
    z2 = input - a2 * y
    out[j] = y * Math.min(1, (out.length - 1 - j) / 128)
  }
  return out
}
function sequence({ sound: s, bpm, signals, zones, barSteps }: PatternJob) {
  const rate = 44100,
    step = (rate * 15) / bpm
  const frames = Math.ceil(step * s.beats! * 4)
  const stereo = stereoKit(s)
  const out = new Float32Array(frames * (stereo ? 2 : 1))
  if (s.synth) return synthPattern(s.synth, s.notes!, out, step, rate)
  if (s.sampler) {
    const data = signals[0],
      { root, loop } = s.sampler
    for (const [x, pitch, len, v = 1] of s.notes!) {
      const start = Math.round(x * step),
        speed = 2 ** ((pitch - root) / 12)
      const count = Math.floor(
        Math.min(out.length - start, len * step + rate * 0.04, loop ? Infinity : data.length / speed),
      )
      for (let j = 0; j < count; j++) {
        const at = (j * speed) % data.length,
          i = Math.floor(at),
          f = at - i
        const env = Math.min(1, j / 64, (count - j) / (rate * 0.04))
        out[start + j] += (data[i] * (1 - f) + data[(i + 1) % data.length] * f) * env * v * 0.8
      }
    }
    return out
  }
  if (s.kind === 0) {
    for (const [x, n, , v] of s.notes!) {
      const data = signals[n]
      const pos = Math.min(frames - 1, Math.round(struckAt(x, s, barSteps) * step))
      const level = drumGain(s, n, v) * (!s.voice && !s.drums?.[n] && x % 4 !== 0 ? 0.8 : 1)
      const count = Math.min(data.length, frames - pos)
      // The master track panner already applies equal power to mono.
      const angle = (((s.drumPan?.[n] ?? 0) + 1) * Math.PI) / 4
      const left = stereo ? Math.cos(angle) : 1
      const right = stereo ? Math.sin(angle) : 0
      for (let j = 0; j < count; j++) {
        const value = data[j] * level * Math.min(1, (frames - pos - j) / 120)
        out[pos + j] += value * left
        if (stereo) out[frames + pos + j] += value * right
      }
    }
    return out
  }
  if (zones) {
    s.notes!.forEach(([x, n, len, v = 1], i) => {
      const { gain, offset, root } = zones[i]
      const data = signals[zones[i].index]
      const speed = 2 ** ((n - root) / 12)
      const from = Math.round(offset * rate)
      const release = rate * 0.14
      const count = Math.floor(Math.min((data.length - from - 1) / speed, step * len + release))
      const level = gain * (s.kind === 1 ? 1.12 : 0.72) * v
      const at = Math.round(x * step)
      for (let j = 0; j < count; j++) {
        const index = from + j * speed,
          lo = Math.floor(index),
          frac = index - lo
        const env = Math.min(1, j / 65, (count - j) / release)
        const value = (data[lo] * (1 - frac) + data[lo + 1] * frac) * level * env
        if (at + j >= out.length) break
        out[at + j] += value * Math.min(1, (out.length - at - j) / 128)
      }
    })
    return out
  }
  for (const [x, pitch, len, v = 1] of s.notes!) {
    const pos = Math.round(x * step)
    const freq = 440 * 2 ** ((pitch - 69) / 12),
      d = (len * step) / rate,
      bass = s.kind === 1,
      piano = s.kind === 2
    const release = bass ? 0.065 : piano ? 0.45 : 0.24
    const size = Math.min(out.length - pos, Math.ceil((d + release) * rate))
    const speed = (freq * cycleSize) / rate
    const decay = Math.exp(-(piano ? 2.45 : bass ? 0.65 : 2.1) / rate)
    const fade = Math.exp(-7 / (rate * release))
    const end = Math.floor(d * rate)
    const transition = Math.exp((-(end + 1 - d * rate) * 7) / (rate * release))
    const fmDecay = Math.exp(-5 / rate)
    let amplitude = 1,
      modulation = (1.6 * cycleSize) / (Math.PI * 2)
    for (let j = 0; j < size; j++) {
      const a = speed * j
      const env = Math.min(1, j / (rate * 0.008)) * amplitude
      const note = bass
        ? 0.56 * sine(a) + 0.21 * sine(a * 2) + 0.08 * sine(a * 3)
        : piano
          ? 0.17 * sine(a + modulation * sine(a * 2)) + 0.05 * sine(1.002 * a)
          : 0.22 * sine(a) + 0.13 * sine(a * 1.005) + 0.065 * sine(2 * a)
      amplitude *= decay * (j < end ? 1 : j === end ? transition : fade)
      modulation *= fmDecay
      out[pos + j] += note * env * v * Math.min(1, (out.length - pos - j) / 128)
    }
  }
  return out
}
export function renderPattern(job: PatternJob) {
  const s = job.sound
  const data = sequence(job)
  const a = s.kind === 0 ? 1 : toneCoefficient(s.tone)
  let y = 0
  if (s.tone !== undefined || s.level !== undefined)
    for (let j = 0; j < data.length; j++) {
      y += (data[j] - y) * a
      data[j] = y * (s.level ?? 1)
    }

  return data
}
