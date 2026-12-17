import { stretchChannels, type StretchJob } from './stretch'

self.onmessage = ({ data: { src, size, rate } }: { data: StretchJob }) => {
  const dst = src.map(() => new Float32Array(size))
  stretchChannels(src, dst, rate)
  self.postMessage(dst, { transfer: dst.map((channel) => channel.buffer) })
}
