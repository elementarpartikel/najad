import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Each invocation launches a separate Chrome process with a new offline test profile.
// Balance launch order, including the version which opened a pair last time.
const current = JSON.parse(readFileSync('package.json')).version
const base = process.argv.includes('--takes') ? '0.20.2' : '0.20.0'
const versions = process.argv.includes('--initial') ? ['0.19.1', '0.20.0'] : [base, current]
const rows = []
for (const index of [0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0]) {
  const version = versions[index]
  execFileSync(
    process.execPath,
    ['tools/bench.mjs', '--large', '--production', ...(version === current ? [] : ['--from=' + version])],
    { timeout: 150000 },
  )
  const row = JSON.parse(readFileSync('checks/bench-' + version + '-12-production.json'))
  assert.equal(row.version, version)
  assert.equal(row.clips, 144)
  for (const sample of [row, row.repeat]) {
    assert.equal(sample.sources, 144)
    assert.equal(sample.bufferBytes, rows[0]?.bufferBytes ?? row.bufferBytes)
  }
  rows.push(row)
  writeFileSync('checks/start201-' + versions[1] + '.json', JSON.stringify(rows, null, 2))
  console.log(
    version,
    row.clickToRunningMs,
    row.clickToStartMs,
    row.clickToSignalMs,
    row.repeat.clickToSignalMs,
  )
}
function median(data) {
  const a = data.sort((x, y) => x - y)
  return (a[2] + a[3]) / 2
}
for (const v of versions) {
  const r = rows.filter((t) => t.version === v)
  console.log(v, {
    job: median(r.map((t) => t.firstJobMs)),
    start: median(r.map((t) => t.clickToStartMs)),
    running: median(r.map((t) => t.clickToRunningMs)),
    afterRunning: median(r.map((t) => t.clickToStartMs - t.clickToRunningMs)),
    signal: median(r.map((t) => t.clickToSignalMs)),
    repeat: median(r.map((t) => t.repeat.clickToSignalMs)),
    heap: median(r.map((t) => t.heap)),
    repeatHeap: median(r.map((t) => t.repeat.heap)),
    buffers: r[0].bufferBytes,
    decoded: r[0].decodedBytes,
  })
}
