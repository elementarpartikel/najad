import test from 'node:test'
import assert from 'node:assert/strict'
import { FilterTake } from '../src/filterTake.ts'
import { filterHz, filterPosition } from '../src/filterScale.ts'
import { valueAt } from '../src/curves.ts'

test('Filtertagning använder låtslag, lämnar inräkning och grannkurvor i fred', () => {
  const old = {
    points: [
      [0, 0.1],
      [4, 0.3],
      [7, 0.6],
      [8, 0.8],
      [10, 1],
    ],
    disabled: true,
  }
  const before = structuredClone(old)
  const take = new FilterTake(4, 16)
  for (const x of [-Infinity, -1, 16, 17]) assert.equal(take.move(x, 1000), false)
  assert.equal(take.finish(16, old, 2000), undefined)
  take.move(4, 40)
  take.move(4.0625, 800)
  take.move(10, 16000)
  const curve = take.finish(12, old, 2000)
  assert.deepEqual(old, before)
  assert.equal(curve.disabled, undefined)
  assert.equal(filterHz(valueAt(curve.points, 5)), 800)
  assert.equal(filterHz(valueAt(curve.points, 6)), 800)
  assert.equal(filterHz(valueAt(curve.points, 6.5)), 16000)
  for (const x of [0, 2, 4, 4.995, 7, 7.005, 9, 10])
    assert(Math.abs(valueAt(curve.points, x) - valueAt(old.points, x)) < 1e-10)
})
test('Tät rörelse ryms i 32 slag och kan avslutas direkt efter ett rattbyte', () => {
  const take = new FilterTake(0.375, 128)
  for (let i = 0; i < 32000; i++) take.move(i / 250, 40 + (i % 15960))
  const { points } = take.finish(128, undefined, 900)
  assert(points.length <= 1027)
  assert(points.every(([x, y], i) => y >= 0 && y <= 1 && (!i || x > points[i - 1][0])))
  assert.deepEqual(points.at(-1), [32.375, filterPosition(900)])
  const one = new FilterTake(0, 4)
  one.move(0, 40)
  assert.deepEqual(one.finish(0, undefined, 16000).points, [
    [0, 0],
    [0.0001, 1],
  ])
})
test('Full kurva och bortre tidsgräns avvisas innan utkastet ändras', () => {
  const old = { points: Array.from({ length: 4096 }, (_, i) => [i, 0.25]) }
  const take = new FilterTake(4100, 16)
  take.move(1, 100)
  assert.throws(() => take.finish(4, old, 1000), /4 096/)
  assert.equal(old.points.length, 4096)
  const late = new FilterTake(99999, 16)
  late.move(0, 640)
  assert.throws(() => late.finish(16, undefined, 900), /100 000/)
  assert.equal(late.finish(4, undefined, 900).points.at(-1)[0], 100000)
})
