import { detectPulse } from './pulse'
import { chroma, frameSeconds } from './chroma'
import type { Song } from './music'

type Request = { channels: Float32Array[]; rate: number; project: Pick<Song, 'meter' | 'bpm'> }
self.onmessage = ({ data }: MessageEvent<Request>) => {
  const { channels, rate, project } = data
  const pulse = detectPulse(channels, rate, project)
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
