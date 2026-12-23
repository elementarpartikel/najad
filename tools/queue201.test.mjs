import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const old = process.env.NAJAD_QUEUE_BASELINE === '1'
const root = old ? '/checks/src-0200/src/' : '/src/'
const { renderQueued } = await server.ssrLoadModule(root + 'patternQueue.ts')
const { renderPattern } = await server.ssrLoadModule(root + 'pattern.ts')
const jobs = []
globalThis.window = { setTimeout: (fn, delay) => setTimeout(fn, delay).unref() }
globalThis.Worker = class {
  postMessage(job) {
    jobs.push({ job, worker: this })
  }
  terminate() {
    this.terminated = true
  }
}
const pattern = (n) => ({
  sound: { kind: 1, beats: 1, notes: [[0, n, 1]] },
  barSteps: 16,
  bpm: 120,
  signals: [],
})
function reply(i) {
  const { job, worker } = jobs[i]
  assert(!worker.terminated)
  worker.onmessage({ data: renderPattern(job) })
}
const tick = () => new Promise((resolve) => setImmediate(resolve))
test('En ledig arbetstråd får mönstret före ljudenhetens konstruktion. Nästa jobb väntar på svaret.', async () => {
  for (const n of [48, 60]) {
    const before = jobs.length
    const a = renderQueued(pattern(n))
    const b = renderQueued(pattern(n + 1))
    assert.equal(jobs.length - before, old ? 0 : 1)
    await tick()
    assert.equal(jobs.length - before, 1)
    reply(before)
    assert.deepEqual(await a, renderPattern(pattern(n)))
    await tick()
    assert.equal(jobs.length - before, 2)
    reply(before + 1)
    assert.deepEqual(await b, renderPattern(pattern(n + 1)))
  }
})
test('Ett avbrott stoppar bara eget jobb. En trasig arbetstråd lämnar över till lokal syntes.', async () => {
  const abort = new AbortController()
  const a = renderQueued(pattern(55), abort.signal)
  const b = renderQueued(pattern(57))
  const c = renderQueued(pattern(60))
  await tick()
  const first = jobs.at(-1)
  abort.abort()
  await assert.rejects(a, { name: 'AbortError' })
  await tick()
  assert(first.worker.terminated)
  assert.notEqual(jobs.at(-1).worker, first.worker)
  jobs.at(-1).worker.onerror({ preventDefault() {} })
  assert.deepEqual(await b, renderPattern(pattern(57)))
  await tick()
  reply(jobs.length - 1)
  assert.deepEqual(await c, renderPattern(pattern(60)))
})
