import { renderPattern, type PatternJob } from './pattern'

// A single worker and one in-flight job bound copies of sample data. Keep
// decoded input buffers on the main thread for reuse and transfer the result.
let worker: Worker | undefined
let pending = Promise.resolve()
let idle: number | undefined
function stop() {
  worker?.terminate()
  worker = undefined
}
async function run(job: PatternJob, signal?: AbortSignal) {
  signal?.throwIfAborted()
  if (job.signals.reduce((size, s) => size + s.byteLength, 0) > 12 * 1024 * 1024) return renderPattern(job)
  clearTimeout(idle)
  let timer: number | undefined
  let abort: (() => void) | undefined
  try {
    const thread = (worker ??= new Worker(new URL('./pattern.worker.ts', import.meta.url), {
      type: 'module',
    }))
    return await new Promise<Float32Array<ArrayBuffer>>((resolve, reject) => {
      abort = () => reject(signal!.reason)
      signal?.addEventListener('abort', abort, { once: true })
      timer = window.setTimeout(() => reject(Error('Syntesen svarade inte')), 12000)
      thread.onmessage = (e) => resolve(e.data)
      thread.onmessageerror = reject
      thread.onerror = (e) => {
        e.preventDefault()
        reject(e)
      }
      thread.postMessage(job)
    })
  } catch {
    stop()
    signal?.throwIfAborted()
    return renderPattern(job)
  } finally {
    clearTimeout(timer)
    if (abort) signal?.removeEventListener('abort', abort)
    if (worker) worker.onmessage = worker.onerror = worker.onmessageerror = null
    idle = window.setTimeout(stop, 30000)
  }
}
export function renderQueued(job: PatternJob, signal?: AbortSignal) {
  const result = pending.then(() => run(job, signal))
  pending = result.then(
    () => {},
    () => {},
  )
  return result
}
