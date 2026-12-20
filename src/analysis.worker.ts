import { detectPulse } from './pulse'
import { chroma, frameSeconds } from './chroma'

self.onmessage = ({ data }: MessageEvent<{ channels: Float32Array[]; rate: number }>) => {
  const { channels, rate } = data
  const pulse = detectPulse(channels, rate)
  postMessage('Söker tonart och ackord…')
  const profile = chroma(channels, rate)
  const peaks = Array.from({ length: 240 }, (_, i) => {
    let peak = 0
    for (const data of channels) {
      const step = data.length / 240
      const end = Math.floor((i + 1) * step)
      for (let j = Math.floor(i * step); j < end; j++) peak = Math.max(peak, Math.abs(data[j]))
    }
    return peak
  })
  postMessage({ ...profile, frameSeconds, pulse, peaks, duration: channels[0].length / rate })
}
