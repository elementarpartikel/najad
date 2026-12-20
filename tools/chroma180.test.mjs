import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const { chroma, frameSeconds } = await server.ssrLoadModule('/src/chroma.ts')
const { recordedBar } = await server.ssrLoadModule('/src/harmony.ts')
const { roots } = await server.ssrLoadModule('/src/music.ts')
const rate = 44100
const major = [
  [60, 64, 67],
  [55, 59, 62],
  [57, 60, 64],
  [53, 57, 60],
]
const minor = [
  [62, 65, 69],
  [58, 62, 65],
  [55, 58, 62],
  [57, 61, 64],
]

function play(chords, harmonics = 1, seconds = 1, shift = 0) {
  const length = Math.round(rate * seconds)
  const pcm = new Float32Array(length * chords.length)
  for (const [j, notes] of chords.entries()) {
    for (const note of notes) {
      for (let k = 1; k <= harmonics; k++) {
        const w = (2 * Math.PI * 440 * 2 ** ((note + shift - 69) / 12) * k) / rate
        for (let i = 0; i < length; i++) pcm[j * length + i] += (0.09 * Math.sin(i * w)) / k
      }
    }
  }
  return pcm
}

const bar = (result, start = 0, duration = 1) =>
  recordedBar(result.rows, frameSeconds, start, duration, (duration * 120) / 60, result.key)

test('Dur och moll följer tolv transponeringar. Takten vägs från ljudets början.', () => {
  assert.equal(frameSeconds, 0.1)
  for (let n = 0; n < 12; n++) {
    const c = chroma([play(major, 1, 0.6, n)], rate)
    const dm = chroma([play(minor, 1, 0.6, n)], rate)
    assert.equal(c.key, roots[n])
    assert.equal(dm.key, roots[(n + 2) % 12] + 'm')
    assert.equal(c.rows.length, 24)
    assert(c.rows.every((row) => row.length === 24 && row.every((x) => Number.isFinite(x) && x >= 0)))
    assert.equal(bar(c, 1.2, 0.6).best.name, roots[(n + 9) % 12] + 'm')
    assert.equal(bar(dm, 0.6, 0.6).best.name, roots[(n + 10) % 12])
  }
})

test('Stereo i motfas och toner i skilda kanaler överlever. Indata lämnas orörda.', () => {
  const left = play(minor, 5)
  const right = left.map((v) => -v)
  const original = left.slice()
  const result = chroma([left, right], rate)
  assert.equal(result.key, 'Dm')
  assert.equal(result.uncertain, false)
  assert.deepEqual(
    minor.map((_, i) => bar(result, i).best.name),
    ['Dm', 'B♭', 'Gm', 'A'],
  )
  assert.deepEqual(left, original)
  assert.deepEqual(
    right,
    original.map((v) => -v),
  )
  const split = chroma([play([[48, 67]]), play([[64]])], rate)
  assert.equal(split.key, 'C')
  assert(split.uncertain)
  assert(split.rows[4][12] > 0 && split.rows[4][16] === 0 && split.rows[4][19] === 0)
  assert.equal(bar(split).best.name, 'C')
})

test('Septiman finns som alternativ bara när den klingar. En paus behåller sin längd.', () => {
  const bars = [[45, 57, 61, 64, 67], [], [48, 60, 64, 67, 71], [48, 60, 63, 67, 70], major[0]]
  const result = chroma([play(bars, 4)], rate)
  assert.deepEqual(
    bars.map((_, i) => bar(result, i).best?.name),
    ['A', undefined, 'C', 'Cm', 'C'],
  )
  assert.deepEqual(
    bars.map((_, i) => bar(result, i).alternative?.name),
    ['A7', undefined, 'Cmaj7', 'Cm7', undefined],
  )
  assert(result.rows.slice(10, 20).every((row) => row.every((x) => x === 0)))
})

function noise(length) {
  let seed = 180
  return Float32Array.from({ length }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32 - 0.5
  })
}

test('Bakgrundsbrus ger inget ackord i pausen. Snabba ackordbyten kan fortfarande höras.', () => {
  const music = play([major[0], [], major[0]])
  const noisy = noise(music.length).map((value, i) => music[i] + 0.08 * value)
  const result = chroma([noisy], rate)
  assert.deepEqual(
    [0, 1, 2].map((i) => bar(result, i).best?.name),
    ['C', undefined, 'C'],
  )
  const quick = chroma([play(major, 4, 0.2)], rate)
  assert.deepEqual(
    major.map((_, i) => bar(quick, i * 0.2, 0.2).best?.name),
    ['C', 'G', 'Am', 'F'],
  )
})

test('Tystnad, bredbandigt brus, klick, kromatik och en ensam ton ger inga ackord eller tonarter', () => {
  const clicks = Float32Array.from({ length: rate * 4 }, (_, i) => Number(i % (rate / 2) === 0))
  for (const input of [
    new Float32Array(rate + 1),
    noise(rate * 4),
    clicks,
    play([Array.from({ length: 12 }, (_, i) => i + 60)]),
    play([[69]]),
    play([[28]], 10),
    play([[53]], 8),
  ]) {
    const result = chroma([input], rate)
    assert.equal(result.rows.length, Math.ceil(input.length / (rate * frameSeconds)))
    assert.equal(result.key, undefined)
    assert(result.uncertain)
    assert.deepEqual(bar(result, 0, input.length / rate), { uncertain: true })
  }
  const fifth = chroma([play([[60, 67]])], rate)
  assert.equal(fifth.key, undefined)
  assert(bar(fifth).uncertain)
  assert.equal(chroma([play(major, 1, 0.1)], rate).key, undefined)
})

test('Ett ackord som slutar vid ett bråkdelsslag fyller inte nästa tysta takt', () => {
  for (const end of [0.3, 2.4]) {
    const input = new Float32Array(5 * rate)
    input.set(play([major[0]], 1, end))
    const result = chroma([input], rate)
    assert.equal(bar(result, 0, end).best?.name, 'C')
    for (const delta of [-0.001, 0, 0.001]) assert.deepEqual(bar(result, end + delta, 2), { uncertain: true })
  }
})
