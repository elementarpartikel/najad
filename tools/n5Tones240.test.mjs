import { test } from 'node:test'
import assert from 'node:assert/strict'
import { n5Presets, isN5Patch } from '../src/n5.ts'
import { N5Core } from '../src/n5Core.ts'
import { N5Effects } from '../src/n5Effects.ts'

test('N-5 har två kompletta klanger i varje familj och behåller de tre första valen', () => {
  assert.deepEqual(
    n5Presets.slice(0, 3).map((p) => p.name),
    ['Varm stråkklang', 'Kort pluck', 'Bas'],
  )
  assert.equal(n5Presets.length, 12)
  assert.equal(new Set(n5Presets.map((p) => p.name)).size, 12)
  for (const family of ['Bas', 'Pad', 'Lead', 'Pluck', 'Brass', 'Klaviatur'])
    assert.equal(n5Presets.filter((p) => p.family === family).length, 2, family)
  for (const { name, patch } of n5Presets) assert.ok(isN5Patch(JSON.parse(JSON.stringify(patch))), name)
})

function play(patch, rate, pitch) {
  const core = new N5Core(rate, patch)
  const samples = new Float32Array(rate)
  core.on(1, pitch, 1)
  core.render(samples, 0, rate)
  new N5Effects(rate, patch).process(samples, patch)
  return samples
}

// Compare the loudest 100 ms as well as a full second so that a short
// pluck need not sustain like a pad to pass the level check.
function measure(samples) {
  let peak = 0,
    power = 0,
    loudest = 0
  const size = samples.length / 10
  for (let i = 0; i < samples.length; i += size) {
    let sum = 0
    for (let j = i; j < i + size; j++) {
      peak = Math.max(peak, Math.abs(samples[j]))
      sum += samples[j] ** 2
    }
    loudest = Math.max(loudest, sum)
    power += sum
  }
  return {
    peak,
    rms: Math.sqrt(power / samples.length),
    short: Math.sqrt(loudest / size),
  }
}

for (const rate of [44100, 48000]) {
  test(`Effekter startar direkt efter tystnad och mjukt under spel vid ${rate} Hz`, () => {
    const dry = n5Presets[0].patch
    const wet = { ...dry, version: 2, morph: 0, bandpass: false, drift: 0, chorus: 1, room: 1 }
    const input = new Float32Array(4 * rate)
    input[0] = input[3 * rate] = 0.5
    const direct = input.slice()
    new N5Effects(rate, wet).process(direct, wet)
    assert.ok(direct[0] < input[0])
    assert.ok(direct.subarray(2 * rate + 1, 3 * rate).every((x) => x === 0))
    const changed = new N5Effects(rate, dry)
    changed.process(new Float32Array(rate), wet)
    const blocks = input.slice()
    for (let i = 0; i < blocks.length; i += 127) changed.process(blocks.subarray(i, i + 127), wet)
    assert.deepEqual(blocks, direct)
    const active = input.slice()
    new N5Effects(rate, dry, true).process(active, wet)
    assert.ok(active[0] > 0.49 && active[0] < input[0])
    const bypass = input.slice()
    new N5Effects(rate, dry).process(bypass, dry)
    assert.deepEqual(bypass, input)
  })

  test(`N-5 har jämna nivåer och olika ljud inom varje familj vid ${rate} Hz`, (t) => {
    const first = new Map()
    for (const { name, patch, family } of n5Presets) {
      const levels = []
      for (let pitch = 36; pitch <= 84; pitch++) {
        const samples = play(patch, rate, pitch)
        const level = measure(samples)
        const label = `${name}, MIDI ${pitch}, ${JSON.stringify(level)}`
        assert.ok(level.peak < 0.5, label)
        assert.ok(level.rms > 0.02 && level.rms < 0.16, label)
        assert.ok(level.short > 0.04 && level.short < 0.18, label)
        levels.push(level)
        // A high note reaches the moving notch in Norrsken.
        if (pitch === 72 && (patch.morph || patch.bandpass)) {
          const low = play({ ...patch, morph: 0, bandpass: false }, rate, pitch)
          const difference = measure(samples.map((x, i) => x - low[i]))
          assert.ok(difference.rms > 0.005, `${name} låter som lågpass`)
        }
        if (pitch !== 60) continue
        const other = first.get(family)
        if (other) {
          // A gain change or inverted polarity alone does not count as a new sound.
          const dot = samples.reduce((sum, x, i) => sum + x * other.samples[i], 0)
          const similarity = Math.abs(dot / (rate * level.rms * other.rms))
          assert.ok(similarity < 0.85, `${family}, korrelation ${similarity}`)
        } else first.set(family, { samples, rms: level.rms })
      }
      const range = (key) => {
        const values = levels.map((x) => x[key])
        return [Math.min(...values), Math.max(...values)].map((v) => v.toFixed(3)).join('–')
      }
      t.diagnostic(`${name} RMS ${range('rms')}, 100 ms ${range('short')}, topp ${range('peak')}`)
    }
  })
}
