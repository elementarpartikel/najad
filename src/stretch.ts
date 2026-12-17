// Tempo matching for pitched loops. Find correlated overlap points in the left
// channel and reuse the exact same shifts in both channels to keep stereo phase.
export function matchTempo(input: AudioBuffer, seconds: number) {
  const size = Math.round(seconds * input.sampleRate)
  if (Math.abs(size - input.length) < 8) return input
  const output = new AudioBuffer({
    length: size,
    sampleRate: input.sampleRate,
    numberOfChannels: input.numberOfChannels,
  })
  const src = Array.from({ length: input.numberOfChannels }, (_, ch) => input.getChannelData(ch))
  const dst = src.map((_, ch) => output.getChannelData(ch))
  stretchChannels(src, dst, input.sampleRate)
  return output
}

export type StretchJob = { src: Float32Array[]; size: number; rate: number }
export function stretchChannels(src: Float32Array[], dst: Float32Array[], rate: number) {
  const input = src[0],
    size = dst[0].length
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
