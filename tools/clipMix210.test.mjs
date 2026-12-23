import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mixAt, mixCorners, sliceMix, validMix } from '../src/clipMix.ts'

const flat = { db: 0, fadeIn: 0, fadeOut: 0 }
const check = (v, target) => assert(Math.abs(v - target) < 1e-10, v + ' ≠ ' + target)

test('Endast giltiga klippnivåer, toningar och snitt godtas', () => {
  for (const [field, a, b] of [
    ['db', -60, 12],
    ['fadeIn', 0, 300],
    ['fadeOut', 0, 300],
    ['left', 0, 120000],
    ['right', 0, 120000],
  ]) {
    for (const value of [a, b, (a + b) / 2]) assert(validMix({ ...flat, [field]: value }))
    for (const value of [a - 1e-9, b + 1e-9, NaN, Infinity, -Infinity, '0', false, null, [], {}])
      assert(!validMix({ ...flat, [field]: value }))
  }
  for (const bad of [null, [], {}, 0, '0', { ...flat, stereo: true }, { ...flat, db: undefined }])
    assert(!validMix(bad))
})

test('Äldre klipp och tystare eller starkare klipp med linjära toningar', () => {
  assert.equal(mixAt({ len: 1 }, 0, 50), 1)
  assert.equal(sliceMix({ len: 3 }, 1, 2, 60), undefined)
  for (const db of [-60, 0, 12]) {
    const c = { len: 8, mix: { db, fadeIn: 1, fadeOut: 2 } }
    const gain = 10 ** (db / 20)
    assert.deepEqual(mixCorners(c, 120), [1, 2])
    check(mixAt(c, 0, 120), 0)
    check(mixAt(c, 0.5, 120), gain / 2)
    check(mixAt(c, 1.5, 120), gain)
    check(mixAt(c, 3.5, 120), gain / 4)
    check(mixAt(c, 4, 120), 0)
    check(mixAt(c, 7, 60), gain / 2)
  }
})

test('Överlappande toningar på samma klipp får en enda topp', () => {
  const c = { len: 3, mix: { ...flat, fadeIn: 2, fadeOut: 4 } }
  assert.deepEqual(mixCorners(c, 60), [1])
  check(mixAt(c, 0.5, 60), 0.25)
  check(mixAt(c, 1, 60), 0.5)
  check(mixAt(c, 2, 60), 0.25)
})

test('Upprepade snitt behåller originalets kurva och utökning återställer den', () => {
  const crop = (c, start, len, bpm) => ({ ...c, len, mix: sliceMix(c, start, len, bpm) })
  for (const bpm of [50, 93, 120, 200])
    for (const fadeIn of [0, 1.3, 10])
      for (const fadeOut of [0, 2.4, 12]) {
        const c = Object.freeze({ len: 10, mix: Object.freeze({ db: -9, fadeIn, fadeOut }) })
        const first = crop(c, 1.5, 8, bpm)
        const second = crop(first, 0.75, 4, bpm)
        const restored = crop(second, -2.25, 10, bpm)
        const expanded = crop(second, -4, 13, bpm)
        assert.deepEqual(expanded.mix, c.mix)
        assert(validMix(second.mix))
        for (let n = 0; n <= 80; n++) {
          const start = (2.25 * 60) / bpm
          const t = (n * 3) / bpm
          check(mixAt(second, t, bpm), mixAt(c, t + start, bpm))
          check(mixAt(restored, t, bpm), mixAt(c, t, bpm))
        }
      }
})
