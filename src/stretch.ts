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
  const hop = 1024,
    radius = 440
  const fade = Float32Array.from({ length: hop }, (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * i) / hop))
  for (let offset = 0; offset < size; offset += hop) {
    const center = Math.round((offset * input.length) / size)
    let start = center,
      best = -Infinity
    if (offset && offset + 2 * hop < size) {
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
        hi = Math.min(input.length - 2 * hop, center + radius)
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
      for (let i = 0; i < Math.min(2 * hop, size - offset); i++) {
        const f = i < hop && offset ? fade[i] : 1
        dst[ch][offset + i] = dst[ch][offset + i] * (1 - f) + src[ch][(start + i) % input.length] * f
      }
    }
  }
  return output
}
