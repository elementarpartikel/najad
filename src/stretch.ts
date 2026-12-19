// Tempo matching for pitched loops. Find correlated overlap points in the left
// channel and reuse the exact same shifts in both channels to keep stereo phase.
export function matchTempo(input: AudioBuffer, seconds: number, pitch = 0) {
  const size = Math.round(seconds * input.sampleRate)
  if (!pitch && Math.abs(size - input.length) < 8) return input
  const output = new AudioBuffer({
    length: size,
    sampleRate: input.sampleRate,
    numberOfChannels: input.numberOfChannels,
  })
  const src = Array.from({ length: input.numberOfChannels }, (_, ch) => input.getChannelData(ch))
  const dst = src.map((_, ch) => output.getChannelData(ch))
  stretchChannels(src, dst, input.sampleRate, pitch)
  return output
}

export type StretchJob = { src: Float32Array[]; size: number; rate: number; pitch: number }

// Pitch the original once, then match the resulting audio to the requested
// duration. A short windowed sinc limits aliasing on upward shifts. Share the
// fractional phases between channels and keep trigonometry out of the hot loop.
function resample(channels: Float32Array[], pitch: number) {
  const speed = 2 ** (pitch / 12)
  const cutoff = Math.min(1, 1 / speed)
  const taps = 16,
    phases = 128
  const kernel = new Float32Array(taps * phases)
  for (let j = 0; j < phases; j++) {
    let total = 0
    for (let k = 0; k < taps; k++) {
      const x = k - (taps / 2 - 1) - j / phases
      const t = Math.PI * x
      const weight = (x ? Math.sin(t * cutoff) / t : cutoff) * (0.5 + 0.5 * Math.cos((2 * t) / taps))
      kernel[j * taps + k] = weight
      total += weight
    }
    for (let k = 0; k < taps; k++) kernel[j * taps + k] /= total
  }
  return channels.map((input) => {
    const output = new Float32Array(Math.max(1, Math.round(input.length / speed)))
    for (let i = 0; i < output.length; i++) {
      const pos = Math.round(i * speed * phases)
      const start = Math.floor(pos / phases) - (taps / 2 - 1)
      const phase = (pos % phases) * taps
      const end = Math.min(taps, input.length - start)
      let sum = 0
      for (let k = Math.max(0, -start); k < end; k++) sum += input[start + k] * kernel[phase + k]
      output[i] = sum
    }
    return output
  })
}

export function stretchChannels(src: Float32Array[], dst: Float32Array[], rate: number, pitch = 0) {
  if (pitch) src = resample(src, pitch)
  const input = src[0],
    size = dst[0].length
  if (input.length === size) {
    src.forEach((data, i) => dst[i].set(data))
    // At an exact octave and matching tempo the resampler alone did the
    // entire transformation. Its new boundaries still need a clean wrap.
    if (pitch) fadeLoopEdges(dst, rate)
    return
  }
  const hop = 1024,
    radius = 440
  const fade = Float32Array.from({ length: hop }, (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * i) / hop))
  for (let offset = 0; offset < size; offset += hop) {
    const length = Math.min(2 * hop, size - offset)
    const maxStart = Math.max(0, input.length - length)
    const center = Math.min(maxStart, Math.round((offset * input.length) / size))
    let start = center,
      best = -Infinity
    if (offset && length >= hop && input.length >= hop) {
      const score = (at: number, stride: number) => {
        let dot = 0,
          power = 1e-10
        for (let i = 0; i < hop; i += stride) {
          const x = dst[0][offset + i],
            y = src[0][at + i]
          dot += x * y
          power += x * x + y * y
        }
        return (2 * dot) / power - (0.06 * Math.abs(at - center)) / radius
      }
      const lo = Math.max(0, center - radius),
        hi = Math.min(maxStart, center + radius)
      for (let at = lo; at <= hi; at += 8) {
        const value = score(at, 16)
        if (value > best) {
          best = value
          start = at
        }
      }
      const coarse = start
      best = -Infinity
      for (let at = Math.max(lo, coarse - 7); at <= Math.min(hi, coarse + 7); at++) {
        const value = score(at, 4)
        if (value > best) {
          best = value
          start = at
        }
      }
    }
    for (let ch = 0; ch < src.length; ch++) {
      for (let i = 0; i < length; i++) {
        const f = i < hop && offset ? fade[i] : 1
        dst[ch][offset + i] =
          dst[ch][offset + i] * (1 - f) + src[ch][Math.min(start + i, input.length - 1)] * f
      }
    }
  }
  fadeLoopEdges(dst, rate)
}

function fadeLoopEdges(dst: Float32Array[], rate: number) {
  const size = dst[0].length
  // The final grain can end at any phase. Bring both edges of a sustained
  // loop to zero together, without copying an attack into the preceding pass.
  // Leave one-shots with a silent tail (and their initial transient) alone.
  const edge = Math.min(Math.floor(size / 2), Math.round(rate * 0.003))
  if (edge > 1 && dst.some((data) => data.subarray(-edge).some((n) => Math.abs(n) > 0.00003))) {
    for (let i = 0; i < edge; i++) {
      const gain = 0.5 - 0.5 * Math.cos((Math.PI * i) / (edge - 1))
      for (const data of dst) {
        data[i] *= gain
        data[size - 1 - i] *= gain
      }
    }
  }
}
