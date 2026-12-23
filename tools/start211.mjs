import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Each of the three versions runs twice in each position in a series.
// Keep adjacent comparisons and all samples, including cold outliers.
const current = JSON.parse(readFileSync('package.json')).version
const n5 = process.argv.includes('--n5')
const review = n5 || process.argv.includes('--review')
const instrument = process.argv.includes('--instrument')
const panel = process.argv.includes('--panel')
const review231 = process.argv.includes('--review231')
const versions = instrument
  ? [panel ? '0.24.0' : '0.23.0', current]
  : review231
    ? ['0.22.1', '0.23.0', current]
    : n5
      ? ['0.22.0', '0.22.1', current]
      : review
        ? ['0.21.1', '0.22.0', current]
        : ['0.20.2', process.argv.includes('--mixer') ? '0.21.1' : '0.21.0', current]
for (const v of versions) {
  const folder = v === current ? 'dist' : 'checks/version-' + v.replaceAll('.', '')
  assert(readFileSync(folder + '/pilot.html', 'utf8').includes('Najad Studio · ' + v))
}
const order = instrument ? ['01', '10', '01', '10', '01', '10'] : ['012', '120', '201', '210', '102', '021']
const keys = [
  'firstJobMs',
  'contextMs',
  'clickToRunningMs',
  'lastDecodeMs',
  'lastResultMs',
  'clickToStartMs',
  'clickToSignalMs',
  'repeatMs',
  'heap',
  'repeatHeap',
]
const median = (values) => {
  const sorted = values.toSorted((x, y) => x - y)
  return (sorted[Math.floor((values.length - 1) / 2)] + sorted[Math.floor(values.length / 2)]) / 2
}
const rows = []
function stats(group) {
  return versions.map((version) => {
    const values = group.filter((r) => r.version === version)
    return {
      version,
      n: values.length,
      ...Object.fromEntries(keys.map((k) => [k, median(values.map((v) => v[k]))])),
      min: Math.min(...values.map((r) => r.clickToSignalMs)),
      max: Math.max(...values.map((r) => r.clickToSignalMs)),
    }
  })
}
for (const [run, list] of [order, order.toReversed()].entries()) {
  for (const [block, sequence] of list.entries()) {
    for (const key of sequence) {
      const v = versions[Number(key)]
      execFileSync(
        process.execPath,
        [
          'tools/bench.mjs',
          '--production',
          '--large',
          ...(instrument ? ['--instrument'] : review231 ? ['--review231'] : review ? ['--review'] : []),
          ...(v === current ? [] : ['--from=' + v]),
        ],
        { timeout: 220000 },
      )
      const row = JSON.parse(
        readFileSync(
          (instrument
            ? 'checks/instrument-bench-'
            : review231
              ? 'checks/231-bench-'
              : review
                ? 'checks/review-bench-'
                : 'checks/bench-') +
            v +
            '-12-production.json',
        ),
      )
      assert.equal(row.version, v)
      assert.equal(row.clips, 144)
      for (const trial of [row, row.repeat]) {
        assert.equal(trial.sources, instrument ? 120 : 144)
        if (instrument) assert.equal(trial.pools.length, 2)
        assert.equal(trial.bufferBytes, rows[0]?.bufferBytes ?? row.bufferBytes)
      }
      assert.equal(row.decodedBytes, rows[0]?.decodedBytes ?? row.decodedBytes)
      Object.assign(row, {
        series: run + 1,
        block: block + 1,
        repeatMs: row.repeat.clickToSignalMs,
        repeatHeap: row.repeat.heap,
      })
      for (const name of keys) assert(Number.isFinite(row[name]), name + ' saknas')
      rows.push(row)
      writeFileSync(
        (panel
          ? 'checks/start-panel-'
          : instrument
            ? 'checks/start-instrument-'
            : review231
              ? 'checks/start231-'
              : 'checks/start211-') +
          current +
          '.json',
        JSON.stringify(rows, null, 2),
      )
      console.log(
        run + 1,
        block + 1,
        v,
        row.firstJobMs,
        row.clickToRunningMs,
        row.clickToStartMs,
        row.clickToSignalMs,
        row.repeatMs,
      )
    }
  }
  console.log('Serie', run + 1, JSON.stringify(stats(rows.filter((r) => r.series === run + 1))))
}
console.log('Totalt', JSON.stringify(stats(rows)))
const differences = versions.slice(0, -1).map((v) => {
  const measures = (version) => rows.filter((r) => r.version === version).map((r) => r.clickToSignalMs)
  const before = measures(v)
  const delta = measures(current).map((t, i) => t - before[i])
  return {
    from: v,
    to: current,
    slower: delta.filter((x) => x > 0).length,
    faster: delta.filter((x) => x < 0).length,
    medianDeltaMs: median(delta),
  }
})
console.log('Skillnad inom varje grupp', differences)
console.log('Aktiva buffertar och avkodade byte', rows[0].bufferBytes, rows[0].decodedBytes)
