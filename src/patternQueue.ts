import { renderPattern, type PatternJob } from './pattern'

// A single worker and one in-flight job bound copies of sample data. Keep
// decoded input buffers on the main thread for reuse and transfer the result.
let worker: Worker | undefined
let disabled = false
let pending = Promise.resolve()
let idle: number | undefined
function stop() {
  worker?.terminate()
  worker = undefined
}
async function run(job: PatternJob) {
  if (disabled || job.signals.reduce((size, s) => size + s.byteLength, 0) > 12 * 1024 * 1024)
    return renderPattern(job)
  clearTimeout(idle)
  try {
    const thread = (worker ??= new Worker(new URL('./pattern.worker.ts', import.meta.url), {
      type: 'module',
    }))
    return await new Promise<Float32Array<ArrayBuffer>>((resolve, reject) => {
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
    disabled = true
    return renderPattern(job)
  } finally {
    idle = window.setTimeout(stop, 30000)
  }
}
export function renderQueued(job: PatternJob) {
  const result = pending.then(() => run(job))
  pending = result.then(
    () => {},
    () => {},
  )
  return result
}
