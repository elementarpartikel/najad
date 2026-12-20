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
function bestGrid(hits: Attack[]) {
  const span = hits[hits.length - 1].time - hits[0].time
  const energy = hits.reduce((sum, hit) => sum + hit.strength ** 2, 0)
  // Use fractional candidates on longer selections to limit phase drift.
  const steps = Math.ceil(span / 3)
  const phases = new Float64Array(120)
  const scores = new Float64Array(201)
  let best = { score: 0, bpm: 0, phase: 0 }
  for (let n = 50 * steps; n <= 200 * steps; n++) {
    const bpm = n / steps
    const period = 60 / bpm
    const bins = Math.round(period / 0.01)
    const width = period / bins
    phases.fill(0)
    for (const { time, strength } of hits) {
      const center = (time % period) / width
      for (let j = Math.ceil(center - tolerance / width); j <= center + tolerance / width; j++) {
        const distance = ((j - center) * width) / tolerance
        phases[(j + bins) % bins] += strength * (1 - distance * distance)
      }
    }
    const norm = Math.sqrt((1 + span / period) * energy)
    for (let j = 0; j < bins; j++) {
      const score = phases[j] / norm
      if (score > best.score) best = { score, bpm, phase: j * width }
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
export function detectPulse(channels: Float32Array[], rate: number): Pulse {
  const none = { uncertain: true }
  if (!channels.length || !Number.isFinite(rate) || rate < 1000) return none
  const hits = attacks(channels, rate)
  if (hits.length < 4) return none
  const grid = bestGrid(hits)
  if (grid.score < 0.5) return none
  const period = 60 / grid.bpm
  const matched = hits.filter(({ time }) => {
    const beat = Math.round((time - grid.phase) / period)
    return Math.abs(time - grid.phase - beat * period) < tolerance
  })
  if (matched.length < 4 || (matched.length < 7 && grid.score < 0.68)) return none
  const bpm = Math.round(grid.bpm)
  const offset = matched[0].time
  const span = matched[matched.length - 1].time - offset
  const drift = (Math.abs(bpm - grid.bpm) * span) / bpm
  const uncertain = grid.ambiguous || grid.score < 0.75 || matched.length < 7 || drift > tolerance
  return { bpm, offset, uncertain }
}
