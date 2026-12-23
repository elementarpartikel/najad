import { test } from 'node:test'
import assert from 'node:assert/strict'
import { N5Core } from '../src/n5Core.ts'
import { n5Presets } from '../src/n5.ts'

const warm = n5Presets[0].patch
const single = {
  ...warm,
  a: { ...warm.a, fine: 0, level: 1, wave: 'sine' },
  b: { ...warm.b, level: 0 },
  sub: 0,
  noise: 0,
  amp: { attack: 0.002, decay: 0.01, sustain: 1, release: 0.1 },
  cutoff: 16000,
  envAmount: 0,
  resonance: 0,
  lfoDepth: 0,
}
const rms = (samples) => Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length)
function play(core, n) {
  const out = new Float32Array(n)
  core.render(out, 0, n)
  return out
}
function magnitude(samples, hz, rate = 48000) {
  let re = 0,
    im = 0
  samples.forEach((value, i) => {
    const phase = (2 * Math.PI * hz * i) / rate
    re += value * Math.cos(phase)
    im += value * Math.sin(phase)
  })
  return (2 * Math.hypot(re, im)) / samples.length
}

test('N-5 ger samma brus, LFO och toner i olika block och med andra anslags-id', () => {
  for (const rate of [44100, 48000]) {
    function render(id, size) {
      const synth = new N5Core(rate, warm)
      const samples = new Float32Array(24002).fill(2)
      function part(begin, end) {
        for (let i = begin; i < end; i += size) synth.render(samples, i, Math.min(end, i + size))
      }
      synth.on(id, 57, 1)
      part(1, 1111)
      synth.on(id + 1, 60, 0.5)
      part(1111, 8992)
      synth.off(id)
      synth.update({ ...warm, lfoTarget: 'filter', cutoff: 370 })
      part(8992, 24001)
      assert.equal(samples[0], 2)
      assert.equal(samples.at(-1), 2)
      assert.ok(rms(samples.subarray(2000, 24000)) > 0.01)
      return samples
    }
    assert.deepEqual(render(0, 128), render(72, 24000))
  }
})

test('N-5 använder först ledig plats, sedan svagaste släppta rösten', () => {
  const s = new N5Core(48000, single)
  s.on(1, 69, 1)
  play(s, 500)
  s.off(1)
  for (let id = 2; id <= 5; id++) s.on(id, 69, id === 4 ? 0.1 : 1)
  play(s, 500)
  assert.equal(s.mask(), 31)
  s.off(4)
  s.on(6, 69, 1)
  s.off(4)
  play(s, 4800)
  assert.equal(s.mask(), 30)
  s.off(6)
  play(s, 4800)
  assert.equal(s.mask(), 22)
})

test('N-5 stjäl äldsta hållna tonen mjukt och ignorerar sent släpp vid omtag', () => {
  const s = new N5Core(48000, single)
  for (let i = 0; i < 5; i++) s.on(i + 1, 69, i === 2 ? 0.1 : 0.6)
  const last = play(s, 1120).at(-1)
  assert.ok(Math.abs(last) > 0.1)
  s.on(6, 69, 1)
  s.off(1)
  assert.ok(Math.abs(play(s, 1)[0] - last) < 0.025)
  s.on(7, 69, 1)
  s.off(2)
  play(s, 5000)
  assert.equal(s.mask(), 31)
  s.off(6)
  play(s, 4800)
  assert.equal(s.mask(), 30)
  for (let id = 3; id <= 7; id++) s.off(id)
  assert.ok(rms(play(s, 4799)) > 0.01)
  assert.equal(s.isIdle(), false)
  assert.equal(play(s, 1)[0], 0)
  assert.equal(s.isIdle(), true)
  assert.equal(rms(play(s, 100)), 0)
})

test('N-5 har stämd A, B och sub, och viker inte ned sågtandens tredje delton', () => {
  const s = new N5Core(48000, { ...single, b: { wave: 'sine', octave: 1, fine: 0, level: 0.5 }, sub: 0.7 })
  s.on(1, 69, 1)
  play(s, 2000)
  const tone = play(s, 4800)
  for (const [hz, level] of [
    [220, 0.7],
    [440, 1],
    [880, 0.5],
  ]) {
    assert.ok(Math.abs(magnitude(tone, hz) - level * 0.175) < 0.001)
  }
  const saw = new N5Core(48000, { ...single, a: { ...single.a, wave: 'sawtooth' } })
  saw.on(0, 69 + 12 * Math.log2(9000 / 440), 1)
  play(saw, 2000)
  const high = play(saw, 4800)
  assert.ok(magnitude(high, 9000) > 0.06)
  assert.ok(magnitude(high, 21000) < 1e-5)
})

test('N-5 öppnar filtret utan nytt anslag eller ny fas under en hållen ton', () => {
  const p = { ...single, cutoff: 80, amp: { ...single.amp, attack: 0.3 } }
  const s = new N5Core(48000, p)
  s.on(0, 69, 1)
  const dark = play(s, 17107)
  s.update({ ...p, cutoff: 16000 })
  const light = play(s, 4800)
  assert.ok(rms(light.subarray(480)) > 0.1)
  assert.ok(rms(light) > 12 * rms(dark))
  const reference = new N5Core(48000, single)
  reference.on(0, 69, 1)
  play(reference, 17107)
  const steady = play(reference, 4800)
  assert.ok(rms(steady.map((x, i) => x - light[i]).subarray(2400)) < 1e-5)
})

test('N-5 klarar extrema rattlägen, tonhöjder och snabba klangbyten', () => {
  const s = new N5Core(44100, warm)
  for (let i = 0; i < 100; i++) {
    const osc = { wave: i % 2 ? 'square' : 'sawtooth', octave: i % 2 ? 2 : -2, fine: 50, level: 1 }
    s.update({
      ...single,
      a: osc,
      b: osc,
      sub: 1,
      noise: 1,
      lfoTarget: 'filter',
      lfoDepth: 1,
      lfoRate: 12,
      resonance: 1,
      envAmount: i % 2 ? 5 : -5,
      cutoff: i % 2 ? 16000 : 40,
    })
    s.on(i, i % 3 ? 127 : 0, 1.5)
    assert.ok(play(s, 331).every((x) => Math.abs(x) <= 1))
  }
  for (let i = 0; i < 100; i++) s.off(i)
  play(s, 4410)
  assert.ok(s.isIdle())
})

test('N-5 har separat filterkurva och modulerar valfritt filter eller tonhöjd', () => {
  const slow = { attack: 0.1, decay: 0.1, sustain: 0, release: 0.05 }
  const cutoff = 110
  const s = new N5Core(48000, { ...single, cutoff, filter: slow, envAmount: 4 })
  s.on(1, 69, 1)
  const start = rms(play(s, 480))
  play(s, 4320)
  const peak = rms(play(s, 480))
  play(s, 6000)
  const hold = rms(play(s, 480))
  assert.ok(peak > 0.1 && start < 0.015 && hold < 0.015)
  const vibrato = new N5Core(48000, { ...single, lfoRate: 1, lfoTarget: 'pitch', lfoDepth: 1 })
  vibrato.on(1, 69, 1)
  play(vibrato, 7200)
  const raised = play(vibrato, 9600)
  assert.ok(magnitude(raised, 465) > 0.15 && magnitude(raised, 440) < 0.02)
  const sweep = new N5Core(48000, { ...single, cutoff, lfoRate: 1, lfoTarget: 'filter', lfoDepth: 1 })
  sweep.on(1, 69, 1)
  play(sweep, 7200)
  const bright = play(sweep, 9600)
  assert.ok(magnitude(bright, 440) > 0.14 && magnitude(bright, 465) < 0.02)
  play(sweep, 14400)
  assert.ok(rms(play(sweep, 9600)) < 0.001)
})

// Run alone with NAJAD_BENCH_N5=1. Measures CPU work in Node, not browser
// scheduling, device latency, the mixer, or real-time audio on a Chromebook.
if (process.env.NAJAD_BENCH_N5 === '1')
  test('N-5 kostnad för fem röster vid 48 kHz', () => {
    const rate = 48000
    const p = structuredClone(warm)
    p.amp.release = p.filter.release = 4
    for (const block of [128, 480, 4800, 48000]) {
      const b = new Float32Array(block),
        values = [],
        times = []
      for (let run = 0; run < 5; run++) {
        const s = new N5Core(rate, p)
        for (let i = 0; i < 5; i++) s.on(i, 60 + i * 3, 1)
        const start = performance.now()
        for (let i = 0; i < rate * 5; i += block) {
          if (i === rate) for (let k = 0; k < 5; k++) s.off(k)
          const t = performance.now()
          s.render(b, 0, block)
          if (run) values.push(performance.now() - t)
        }
        if (run) times.push((performance.now() - start) / 5)
        assert.ok(s.isIdle())
      }
      values.sort((a, b) => a - b)
      console.log(
        JSON.stringify({
          block,
          msPerSecond: times,
          p50: values[Math.floor(values.length * 0.5)],
          p95: values[Math.floor(values.length * 0.95)],
          max: values.at(-1),
        }),
      )
    }
  })
