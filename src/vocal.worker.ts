// Pitch-synchronous overlap-add on an isolated mono vocal. All time positions
// use the original sample rate. Only the pitch detector runs at reduced rate.
type Input = {
  data: Float32Array
  rate: number
  scale: number[]
  strength: number
  gate: number
  speed: number
  harmony: number
  split: boolean
  blend: number
}
function detect(x: Float32Array, at: number, rate: number, diff: Float32Array) {
  const max = diff.length - 1,
    span = max + 6,
    min = Math.floor(rate / 880)
  if (at < 0 || at + span + max >= x.length) return 0
  let power = 0
  for (let j = 0; j < span; j++) power += x[at + j] ** 2
  if (power < span * 0.000002) return 0
  let sum = 0
  diff[0] = 1
  for (let lag = 1; lag <= max; lag++) {
    let d = 0
    for (let j = 0; j < span; j++) {
      const v = x[at + j] - x[at + j + lag]
      d += v * v
    }
    sum += d
    diff[lag] = sum > 1e-10 ? (lag * d) / sum : 1
    const k = lag - 1
    if (k >= min && diff[k] < 0.16 && diff[k + 1] > diff[k]) {
      const a = diff[k - 1],
        b = diff[k],
        c = diff[k + 1]
      const shift = Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / (a - 2 * b + c || 1)))
      return rate / (k + shift)
    }
  }
  return 0
}
// Shift by scale degrees when a key is chosen. In chromatic mode use fixed intervals.
function targetTone(midi: number, scale: number[], strength: number, harmony: number) {
  let delta = 12,
    degree = 0
  for (const [i, pitch] of scale.entries()) {
    const d = pitch + 12 * Math.round((midi - pitch) / 12) - midi
    if (Math.abs(d) < Math.abs(delta)) {
      delta = d
      degree = i
    }
  }
  const next = scale[(degree + harmony + scale.length * 2) % scale.length]
  const difference = next - scale[degree]
  const step = !harmony
    ? 0
    : Math.abs(harmony) === 7
      ? Math.sign(harmony) * 12
      : scale.length === 12
        ? harmony === 4
          ? 7
          : harmony * 2
        : harmony > 0
          ? (difference + 12) % 12
          : -((12 - difference) % 12)
  return midi + delta * strength + step
}
function processVoice({ data, rate, scale, strength, gate, speed, harmony, blend, split }: Input) {
  const dec = 6,
    sr = rate / dec,
    hop = Math.round(rate * 0.015)
  const low = new Float32Array(Math.floor(data.length / dec))
  for (let i = 0; i < low.length; i++) {
    let val = 0
    for (let j = 0; j < dec; j++) val += data[i * dec + j]
    low[i] = val / dec
  }
  const diff = new Float32Array(Math.ceil(sr / 70) + 1)
  const frames = new Float32Array(Math.ceil(data.length / hop))
  let voiced = 0
  for (let f = 0; f < frames.length; f++) {
    const hz = detect(low, Math.floor((f * hop) / dec) - diff.length, sr, diff)
    frames[f] = hz
    if (hz) voiced++
    if (f % 128 === 0) postMessage({ progress: Math.round((70 * f) / frames.length) })
  }
  const out = new Float32Array(data.length)
  // For each consecutive voiced run, advance source marks by the measured
  // period and output marks by the corrected period. Crossfade at boundaries.
  if (!split || !harmony) out.set(data)
  const midiAt = (hz: number) => 69 + 12 * Math.log2(hz / 440)
  const trace: number[][] = []
  const stride = Math.max(1, Math.ceil(frames.length / 400))
  for (let i = 0; i < frames.length; i += stride) {
    const hz = frames[i],
      tone = midiAt(hz || 440)
    trace.push(
      hz ? [tone, targetTone(tone, scale, strength, 0), targetTone(tone, scale, strength, harmony)] : [],
    )
  }
  // Apply harmony after the lead, reusing the analysis and destination buffer.
  // Leave consonants unshifted instead of stacking several copies of them.
  // Keep a full output period on either side even for the lower octave.
  // Reuse a rolling buffer rather than allocating another pair of clip-sized arrays.
  const margin = Math.ceil(2.5 * (diff.length + 1) * dec)
  const size = 2 * margin + 2
  const patch = new Float32Array(size),
    weights = new Float32Array(size)
  function layer(interval: number, amount: number) {
    for (let f = 0; f < frames.length;) {
      if (!frames[f]) {
        f++
        continue
      }
      const start = f
      while (
        f < frames.length &&
        frames[f] &&
        Math.abs(Math.log2(frames[f] / frames[Math.max(start, f - 1)])) < 0.2
      )
        f++
      if (f - start < 3) continue
      const left = start * hop,
        right = Math.min(data.length, f * hop)
      let src = left,
        ratio = 1
      let written = left
      function flush(until: number) {
        while (written < until) {
          const i = written % size
          const fade = Math.min(1, (written - left) / (rate * 0.012), (right - written) / (rate * 0.012))
          if (weights[i] > 0.01) out[written] += amount * fade * (patch[i] / weights[i] - out[written])
          patch[i] = weights[i] = 0
          written++
        }
      }
      for (let dst = left; dst < right;) {
        const idx = Math.min(f - 1, Math.floor(dst / hop))
        const hz = frames[idx],
          period = rate / hz
        const midi = midiAt(hz)
        const target = 2 ** ((targetTone(midi, scale, strength, interval) - midi) / 12)
        ratio = dst === left ? target : ratio + (0.035 + 0.85 * speed) * (target - ratio)
        while (src + period / 2 < dst) src += period
        const center = Math.round(src),
          to = Math.round(dst),
          radius = Math.min(margin - 1, Math.round(period / Math.min(1, ratio)))
        flush(to - margin)
        for (let j = -radius; j <= radius; j++) {
          // Two intact source periods per grain would reproduce the original
          // pitch at exactly -12 semitones. Stretch one period across the octave.
          const pos = center + (interval === -7 ? j / 2 : j)
          if (to + j < left || to + j >= right || pos < 0 || pos > data.length - 1) continue
          const i = (to + j) % size
          const w = 0.5 + 0.5 * Math.cos((Math.PI * j) / radius)
          const sample = Number.isInteger(pos) ? data[pos] : (data[pos - 0.5] + data[pos + 0.5]) * 0.5
          patch[i] += sample * w
          weights[i] += w
        }
        dst += period / ratio
      }
      flush(right)
    }
  }
  if (strength > 0 && (!harmony || blend < 1)) layer(0, 1)
  if (harmony && blend > 0) layer(harmony, blend)
  if (gate > 0) {
    const threshold = 10 ** ((-64 + gate * 40) / 20)
    let energy = 0,
      gain = 0
    for (let i = 0; i < out.length; i++) {
      energy += (out[i] ** 2 - energy) * 0.005
      const level = Math.sqrt(energy) / threshold
      const target = 0.05 + 0.95 * Math.max(0, Math.min(1, (level - 0.35) / 0.8))
      gain += (target - gain) * (target > gain ? 0.015 : 0.00042)
      out[i] *= gain
    }
  }
  postMessage({ out, trace, voiced: Math.round((100 * voiced) / frames.length) }, { transfer: [out.buffer] })
}
self.onmessage = (e: MessageEvent<Input>) => processVoice(e.data)
export {}
