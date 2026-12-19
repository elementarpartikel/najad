import { renderPattern, type PatternJob } from './pattern'
import { matchTempo, type StretchJob } from './stretch'

// One job in flight per worker. Structured clone keeps cached input usable
// by other clips. Only the worker's result transfers ownership.
const copyLimit = 12 * 1024 * 1024
function queue<Job, Result>(create: () => Worker) {
  let worker: Worker | undefined
  let pending = Promise.resolve()
  let idle: number | undefined
  function stop() {
    worker?.terminate()
    worker = undefined
  }
  async function run(job: () => Job, signal?: AbortSignal) {
    signal?.throwIfAborted()
    clearTimeout(idle)
    let timer: number | undefined
    let abort: (() => void) | undefined
    try {
      const thread = (worker ??= create())
      return await new Promise<Result>((resolve, reject) => {
        abort = () => reject(signal!.reason)
        signal?.addEventListener('abort', abort, { once: true })
        timer = window.setTimeout(() => reject(Error('Ljudbearbetningen svarade inte')), 12000)
        thread.onmessage = (e) => resolve(e.data)
        thread.onmessageerror = reject
        thread.onerror = (e) => {
          e.preventDefault()
          reject(e)
        }
        thread.postMessage(job())
      })
    } catch {
      stop()
      signal?.throwIfAborted()
      // The caller can still render locally if the worker could not load.
      return undefined
    } finally {
      clearTimeout(timer)
      if (abort) signal?.removeEventListener('abort', abort)
      if (worker) worker.onmessage = worker.onerror = worker.onmessageerror = null
      idle = window.setTimeout(stop, 30000)
    }
  }
  return (job: () => Job, signal?: AbortSignal) => {
    const result = pending.then(() => run(job, signal))
    pending = result.then(
      () => {},
      () => {},
    )
    return result
  }
}

const synth = queue<PatternJob, Float32Array<ArrayBuffer>>(
  () => new Worker(new URL('./pattern.worker.ts', import.meta.url), { type: 'module' }),
)
const stretch = queue<StretchJob, Float32Array<ArrayBuffer>[]>(
  () => new Worker(new URL('./stretch.worker.ts', import.meta.url), { type: 'module' }),
)
export async function renderQueued(job: PatternJob, signal?: AbortSignal) {
  signal?.throwIfAborted()
  if (job.signals.reduce((size, s) => size + s.byteLength, 0) > copyLimit) return renderPattern(job)
  return (await synth(() => job, signal)) ?? renderPattern(job)
}
export async function stretchQueued(input: AudioBuffer, seconds: number, signal?: AbortSignal, pitch = 0) {
  signal?.throwIfAborted()
  const { sampleRate: rate, numberOfChannels } = input
  const size = Math.round(seconds * rate)
  if (!pitch && Math.abs(size - input.length) < 8) return input
  if (Math.max(size, input.length) * numberOfChannels * 4 > copyLimit)
    return matchTempo(input, seconds, pitch)
  const channels = await stretch(
    () => ({
      src: Array.from({ length: numberOfChannels }, (_, ch) => input.getChannelData(ch)),
      size,
      rate,
      pitch,
    }),
    signal,
  )
  if (!channels) return matchTempo(input, seconds, pitch)
  const output = new AudioBuffer({ length: size, sampleRate: rate, numberOfChannels })
  channels.forEach((channel, ch) => output.copyToChannel(channel, ch))
  return output
}
