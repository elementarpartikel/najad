import { renderPattern, type PatternJob } from './pattern'
self.onmessage = ({ data }: { data: PatternJob }) => {
  const result = renderPattern(data)
  self.postMessage(result, { transfer: [result.buffer] })
}
