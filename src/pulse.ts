import type { Song } from './music'

type Attack = { time: number; strength: number }
type Pulse = { bpm?: number; offset?: number; uncertain: boolean }

// Sum energies, not samples. A kick and a high transient should each be able
// to rise above sustained midrange notes, even in antiphase stereo.
function attacks(channels: Float32Array[], rate: number) {
  const hop = Math.round(rate * 0.005)
  const length = Math.ceil(channels[0].length / hop)
  const low = new Float64Array(length + 1)
  const mid = new Float64Array(length + 1)
  const high = new Float64Array(length + 1)
  const bassGain = 1 - Math.exp((-2 * Math.PI * 130) / rate)
  const trebleGain = 1 - Math.exp((-2 * Math.PI * 1200) / rate)
  for (const channel of channels) {
    let lowPass = 0
    let bass = 0
    let smooth = 0
    let residual = 0
    for (let i = 0; i < length; i++) {
      const end = Math.min((i + 1) * hop, channel.length)
      let l = 0
      let m = 0
      let h = 0
      for (let j = i * hop; j < end; j++) {
        lowPass += bassGain * (channel[j] - lowPass)
        bass += bassGain * (lowPass - bass)
        smooth += trebleGain * (channel[j] - smooth)
        const rest = channel[j] - smooth
        residual += trebleGain * (rest - residual)
        l += bass * bass
        m += (smooth - lowPass) ** 2
        h += (rest - residual) ** 2
      }
      low[i + 1] += l
      mid[i + 1] += m
      high[i + 1] += h
      // Avoid subnormal filter tails in long silent gaps.
      if (Math.abs(lowPass) < 1e-20) lowPass = 0
      if (Math.abs(bass) < 1e-20) bass = 0
      if (Math.abs(smooth) < 1e-20) smooth = 0
      if (Math.abs(residual) < 1e-20) residual = 0
    }
  }
  for (let i = 1; i <= length; i++) {
    low[i] += low[i - 1]
    mid[i] += mid[i - 1]
    high[i] += high[i - 1]
  }

  // Compare the next 20 ms with the previous 30 ms at every boundary.
  // Require a rise over 120 ms windows too. Otherwise the beating of
  // sustained low notes can look like repeated attacks.
  const rise = (band: Float64Array, i: number) => {
    const before = (band[i] - band[Math.max(0, i - 6)]) / 6
    const after = (band[Math.min(length, i + 4)] - band[i]) / 4
    const past = band[i] - band[Math.max(0, i - 24)]
    const future = band[Math.min(length, i + 24)] - band[i]
    return future > 1.8 * past ? Math.max(0, Math.sqrt(after) - 1.25 * Math.sqrt(before)) : 0
  }
  const envelope = new Float32Array(length)
  let peak = 0
  for (let i = 0; i < length; i++) {
    envelope[i] = rise(low, i) + rise(mid, i) + rise(high, i)
    peak = Math.max(peak, envelope[i])
  }
  if (!Number.isFinite(peak) || !peak) return []
  const threshold = Math.max(peak * 0.08, 0.0002 * Math.sqrt(hop * channels.length))
  const hits: Attack[] = []
  for (let i = 0; i < length; i++) {
    if (envelope[i] < threshold) continue
    // Keep only the strongest attack within 60 ms, breaking ties towards
    // the end of a plateau so a single impulse lands on its actual frame.
    let best = i
    for (let j = Math.max(0, i - 12); j <= Math.min(length - 1, i + 12); j++) {
      if (envelope[j] >= envelope[best]) best = j
    }
    if (best === i) hits.push({ time: (i * hop) / rate, strength: envelope[i] / peak })
  }
  return hits
}

const tolerance = 0.045

// Fold attacks onto one beat. A strong match needs both regular attacks
// and few vacant beats, otherwise double tempo would always score as well.
function bestGrid(hits: Attack[], compound: boolean) {
  const span = hits[hits.length - 1].time - hits[0].time
  const energy = hits.reduce((sum, hit) => sum + hit.strength ** 2, 0)
  // Use fractional candidates on longer selections to limit phase drift.
  const steps = Math.ceil(span / 3)
  // BPM in Najad counts quarter notes. The two accents in 6/8 are three
  // eighth notes apart. Search in project BPM before rounding, so e.g.
  // 125 BPM survives a dotted-quarter pulse of 83 1/3 per minute.
  const unit = compound ? 90 : 60
  const phases = new Float64Array(unit * 2)
  const scores = new Float64Array(201)
  let best = { score: 0, bpm: 0, phase: 0, period: 0, weak: false, even: false }
  for (let n = 50 * steps; n <= 200 * steps; n++) {
    const bpm = n / steps
    const period = unit / bpm
    const bins = compound ? 3 * Math.round(period / 0.03) : Math.round(period / 0.01)
    const width = period / bins
    phases.fill(0)
    for (const { time, strength } of hits) {
      const center = (time % period) / width
      for (let j = Math.ceil(center - tolerance / width); j <= center + tolerance / width; j++) {
        const distance = ((j - center) * width) / tolerance
        phases[(j + bins) % bins] += strength * (1 - distance * distance)
      }
    }
    // Match [accent, weak, weak] against each possible eighth-note phase.
    // Equal subdivisions or isolated clicks alone don't establish the meter.
    const weight = compound ? 0.35 : 0
    const norm = Math.sqrt((1 + span / period) * energy * (1 + 2 * weight ** 2))
    for (let j = 0; j < bins; j++) {
      const a = phases[j]
      const b = compound ? phases[(j + bins / 3) % bins] : 0
      const c = compound ? phases[(j + (2 * bins) / 3) % bins] : 0
      const score = (a + weight * (b + c)) / norm
      if (score > best.score) {
        const weak = compound && (Math.min(b, c) < a * 0.08 || Math.max(b, c) > a * 0.8)
        best = { score, bpm, phase: j * width, period, weak, even: Math.min(b, c) > a * 0.8 }
      }
      scores[Math.round(bpm)] = Math.max(scores[Math.round(bpm)], score)
    }
  }
  const ambiguous = scores.some(
    (s, bpm) => Math.abs(bpm - best.bpm) > best.bpm * 0.04 && s > 0.9 * best.score,
  )
  return { ...best, ambiguous }
}

// Offset is the first supported pulse in seconds from the selection start.
// Neither the meter nor the location of a bar line can be inferred here.
export function detectPulse(
  channels: Float32Array[],
  rate: number,
  project?: Pick<Song, 'meter' | 'bpm'>,
): Pulse {
  const none = { uncertain: true }
  if (!channels.length || !Number.isFinite(rate) || rate < 1000) return none
  const hits = attacks(channels, rate)
  if (hits.length < 4) return none
  const grid = bestGrid(hits, project?.meter === '6/8')
  if (grid.score < 0.5) return none
  const period = grid.period
  const matched = hits.filter(({ time }) => {
    const beat = Math.round((time - grid.phase) / period)
    return Math.abs(time - grid.phase - beat * period) < tolerance
  })
  if (matched.length < 4 || (matched.length < 7 && grid.score < 0.68)) return none
  // In a fast waltz the loudest pulse may be one downbeat per bar. Only
  // offer triple tempo if both intervening quarters recur in the recording.
  let waltz = false
  if (project?.meter === '3/4' && Math.round(grid.bpm * 3) <= 200) {
    const subdivisions = [0, 0, 0]
    for (const { time } of hits) {
      const step = Math.round(((time - grid.phase) * 3) / period)
      if (Math.abs(time - grid.phase - (step * period) / 3) < tolerance)
        subdivisions[(step + 3) % 3]++
    }
    waltz = Math.min(subdivisions[1], subdivisions[2]) >= matched.length / 2
  }
  const exact = waltz ? grid.bpm * 3 : grid.bpm
  const bpm = Math.round(exact)
  // With even eighths the tiny difference between phase scores is arbitrary.
  // Keep the first aligned attack rather than skipping one or two eighths.
  const offset = grid.even
    ? hits.find(({ time }) => {
        const eighth = Math.round(((time - grid.phase) * 3) / period)
        return Math.abs(time - grid.phase - (eighth * period) / 3) < tolerance
      })!.time
    : matched[0].time
  const span = matched[matched.length - 1].time - offset
  const drift = (Math.abs(bpm - exact) * span) / bpm
  // A strong periodic signal can also be the downbeat or a subdivision of
  // the existing tempo. Keep it available for audition without preselecting it.
  const alias = project && [1 / 3, 1 / 2, 2 / 3, 3 / 2, 2, 3].some(
    (factor) => Math.abs(grid.bpm - project.bpm * factor) <= grid.bpm * 0.01,
  )
  const uncertain =
    !!alias || waltz || grid.weak || grid.ambiguous || grid.score < 0.75 || matched.length < 7 || drift > tolerance
  return { bpm, offset, uncertain }
}
