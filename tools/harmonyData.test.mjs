import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { check, profile } from './harmonyData.mjs'

const data = JSON.parse(readFileSync('src/harmonyData.json', 'utf8'))
const rain = '@8a270a8d70f7'

test('Alla märkta loopar är kopplade till rätt ljud och tonprofil', () => {
  check(data)
  const rows = Object.values(data)
  assert.equal(rows.flat().length, 1968)
  for (const loop of rows) {
    assert(loop.flat().some(Boolean))
    for (const row of loop) assert(row.slice(12).every((v, i) => v <= row[i]))
  }
})

test('Ändrad fil, skadad rad och utbytt profil stoppar bygget', () => {
  const altered = structuredClone(data)
  altered[rain][0].pop()
  assert.throws(() => check(altered), /8a270a8d70f7/)
  const swapped = { ...data, [rain]: data[rain].toReversed() }
  assert.throws(() => check(swapped), /Fel kontrollsumma/)
  assert.throws(
    () =>
      check(data, (file) =>
        file === rain ? Buffer.from('fel ljud') : readFileSync('public/sounds/' + file.slice(1) + '.ogg'),
      ),
    /Fel kontrollsumma/,
  )
})

test('Tystnad, högerpanorerad A2 och A4 i motfas', () => {
  const silence = new Float32Array(8000)
  assert.deepEqual(profile([silence], 1), [Array(24).fill(0)])
  const tone = (hz) => silence.map((_, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / 8000))
  const [bass] = profile([silence, tone(110)], 1)
  assert.equal(bass[9], 255)
  assert.equal(bass[21], 255)
  const a = tone(440)
  const [high] = profile([a, a.map((v) => -v)], 1)
  assert.equal(high[9], 255)
  assert.equal(high[21], 0)
})

test('Rain Neon har tydliga tonvikter för Dm, B♭, Gm och A över fyra takter', () => {
  const expected = [
    [2, 5, 9],
    [2, 5, 10],
    [2, 7, 10],
    [1, 4, 9],
  ]
  for (const [bar, notes] of expected.entries()) {
    const beats = data[rain].slice(bar * 4, bar * 4 + 4)
    const totals = beats.reduce((a, b) => a.map((v, i) => v + b[i]))
    const order = Array.from({ length: 12 }, (_, i) => i).sort((a, b) => totals[b] - totals[a])
    assert.deepEqual(
      order.slice(0, 3).sort((a, b) => a - b),
      notes,
    )
  }
})
