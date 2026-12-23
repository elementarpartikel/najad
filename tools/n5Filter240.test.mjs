import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { N5Core } from '../src/n5Core.ts'
import { n5Extended } from '../src/n5.ts'
import { warm } from '../src/n5Presets.ts'

const original = {
  ...warm,
  a: { wave: 'sine', octave: 0, fine: 0, level: 1 },
  b: { ...warm.b, level: 0 },
  sub: 0,
  noise: 0,
  amp: { attack: 0.002, decay: 0.01, sustain: 1, release: 0.1 },
  cutoff: 1000,
  resonance: 0,
  envAmount: 0,
  lfoDepth: 0,
}
const sine = n5Extended(original, {})

function play(synth, count, block = count) {
  const out = new Float32Array(count)
  for (let i = 0; i < count; i += block) synth.render(out, i, Math.min(i + block, count))
  return out
}

const rms = (x) => Math.sqrt(x.reduce((sum, y) => sum + y * y, 0) / x.length)
const modes = [0, 0.125, 0.45, 0.5, 0.7, 0.925, 1].map((morph) => ({ morph }))
modes.push({ morph: 0, bandpass: true }, { morph: 1, bandpass: true })

for (const rate of [44100, 48000]) {
  test(`N-5 frekvenssvep LP–bandspärr–HP och separat bandpass vid ${rate} Hz`, () => {
    for (const resonance of [0, 1]) {
      const q = 0.7 + 7 * resonance ** 2
      for (const mode of modes) {
        for (const hz of [80, 200, 400, 800, 1000, 1200, 1600, 3200, 6400]) {
          const synth = new N5Core(rate, { ...sine, resonance, ...mode })
          synth.on(1, 69 + 12 * Math.log2(hz / 440), 1)
          play(synth, rate / 20)
          const amplitude = rms(play(synth, rate / 20)) * Math.SQRT2
          const r = Math.tan((Math.PI * hz) / rate) / Math.tan((Math.PI * sine.cutoff) / rate)
          const numerator = mode.bandpass
            ? r
            : Math.abs(Math.min(1, 2 - 2 * mode.morph) - r ** 2 * Math.min(1, 2 * mode.morph))
          const expected = ((0.175 / Math.sqrt(Math.max(1, q))) * numerator) / Math.hypot(1 - r ** 2, r / q)
          assert.ok(
            Math.abs(amplitude - expected) < 0.00001,
            JSON.stringify({ hz, q, mode, amplitude, expected }),
          )
        }
      }
    }
  })

  test(`N-5 byter filter under hållna toner utan hopp eller ny fas vid ${rate} Hz`, () => {
    const synth = new N5Core(rate, original)
    synth.on(1, 69, 1)
    let elapsed = rate / 10 + 3
    let last = play(synth, elapsed).at(-1)
    for (const patch of [
      { ...sine, morph: 1 },
      { ...sine, morph: 0.5 },
      { ...sine, bandpass: true },
      original,
    ]) {
      synth.update(patch)
      const out = play(synth, rate / 10 + 7)
      for (const x of out) {
        assert.ok(Math.abs(x - last) < 0.014)
        last = x
      }
      elapsed += out.length
      const reference = new N5Core(rate, patch)
      reference.on(1, 69, 1)
      const steady = play(reference, elapsed)
      assert.deepEqual(out.slice(-1000), steady.slice(-1000))
      assert.equal(synth.mask(), 1)
    }
  })

  test(`N-5 långsam drift håller sig inom åtta cent och kan stängas av vid ${rate} Hz`, () => {
    const synth = new N5Core(rate, sine)
    synth.on(1, 69, 1)
    // Interpolate positive zero crossings so the estimate also works at 44.1 kHz.
    function cents() {
      const out = play(synth, rate / 4)
      const edges = []
      for (let i = 1; i < out.length; i++) {
        if (out[i - 1] < 0 && out[i] >= 0) edges.push(i - out[i] / (out[i] - out[i - 1]))
      }
      const frequency = ((edges.length - 1) * rate) / (edges.at(-1) - edges[0])
      return 1200 * Math.log2(frequency / 440)
    }
    play(synth, rate / 10)
    assert.ok(Math.abs(cents()) < 0.001)
    synth.update({ ...sine, drift: 1 })
    const values = Array.from({ length: 32 }, cents)
    assert.ok(values.every((x) => Math.abs(x) < 8.01))
    assert.ok(Math.max(...values) - Math.min(...values) > 15)
    assert.ok(values.slice(1).every((x, i) => Math.abs(x - values[i]) < 2))
    synth.update(sine)
    play(synth, rate / 10)
    assert.ok(Math.abs(cents()) < 0.001)
  })

  test(`N-5 drift, brus och filter är oberoende av blockstorlek och anslags-id vid ${rate} Hz`, () => {
    function render(id, size, drift) {
      const synth = new N5Core(rate, n5Extended(warm, { morph: 0.27, drift }))
      for (let i = 0; i < 5; i++) synth.on(id + i, 48 + 3 * i, 0.75)
      play(synth, 12345, size)
      synth.off(id + 1)
      synth.on(id + 5, 65, 1)
      synth.update(n5Extended(warm, { bandpass: true, drift }))
      return play(synth, rate, size)
    }
    const a = render(-20, 128, 0.7)
    assert.deepEqual(a, render(50, 487, 0.7))
    const b = render(-20, 128, 0)
    assert.ok(rms(a.map((x, i) => x - b[i])) > 0.005)
  })

  test(`N-5 fem röster med nya filterlägen och extrema reglage vid ${rate} Hz`, () => {
    const synth = new N5Core(rate, sine)
    for (let i = 0; i < 100; i++) {
      synth.update({
        ...sine,
        ...modes[i % modes.length],
        sub: 1,
        noise: 1,
        drift: 1,
        resonance: 1,
        envAmount: i % 2 ? 5 : -5,
        cutoff: i % 2 ? 16000 : 40,
        lfoRate: 12,
        lfoDepth: 1,
        lfoTarget: 'filter',
      })
      synth.on(i, i % 3 ? 127 : 0, 1.5)
      assert.ok(play(synth, 331).every((x) => Math.abs(x) <= 1))
    }
    for (let i = 0; i < 100; i++) synth.off(i)
    play(synth, rate / 10)
    assert.ok(synth.isIdle())
  })
}

// The saved comparison build is local and not required for a clean checkout.
if (existsSync(new URL('../checks/src-0232/src/n5Core.ts', import.meta.url))) {
  test('N-5 v1 och neutral v2 ger exakt samma sampel som 0.23.2', async () => {
    const { N5Core: OldCore } = await import('../checks/src-0232/src/n5Core.ts')
    const { n5Presets: old } = await import('../checks/src-0232/src/n5.ts')
    for (const rate of [44100, 48000]) {
      for (const { patch } of old) {
        function render(Core, p) {
          const synth = new Core(rate, p)
          for (let i = 0; i < 5; i++) synth.on(i, 45 + i * 7, 0.8)
          const start = play(synth, 13721)
          synth.update({ ...p, cutoff: 670, resonance: 0.77 })
          synth.on(6, 55, 1)
          synth.off(3)
          return [start, play(synth, rate)]
        }
        const expected = render(OldCore, patch)
        assert.deepEqual(render(N5Core, patch), expected)
        assert.deepEqual(render(N5Core, n5Extended(patch, {})), expected)
      }
    }
  })
}
