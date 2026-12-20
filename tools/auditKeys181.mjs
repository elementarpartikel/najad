import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'

// Offline audit, separate from the app's tone estimators. Compare spectra at
// the original speed, before any project pitch shift or tempo compensation.
const old = process.argv.includes('--old')
const source = old ? 'checks/src-0180' : 'src'
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
const { library } = await server.ssrLoadModule('/' + source + '/music.ts').finally(() => server.close())
const sounds = library.filter((s) => s.file)
const melodic = library.filter((s) => s.key && s.notes && s.kind !== 0)
const drums = library.filter((s) => s.key && s.notes && s.kind === 0)
assert.equal(melodic.length, 72)
assert.equal(drums.length, old ? 24 : 0)
for (const sound of melodic) {
  assert.equal(sound.key, 'Am', sound.name)
  assert(sound.notes.length > 0)
  for (const [, m] of sound.notes) assert([0, 2, 4, 5, 7, 9, 11].includes(m % 12), sound.name)
}
console.log(
  melodic.length +
    ' melodiska notmönster inom A-moll/C-dur. ' +
    drums.length +
    ' märkta trummönster undantagna eftersom tonerna anger trumrader.',
)
const bass = sounds.filter((s) => s.key && !s.beats)
assert.deepEqual(
  bass.map((s) => [s.file, s.key]),
  [['sonic:glitch_bass_g', 'G']],
)

const loops = sounds.filter((s) => s.beats && s.key && s.kind !== 0)
assert.equal(loops.length, 123)
const names = 'C Db D Eb E F Gb G Ab A Bb B'.split(' ')
const rate = 8192
const n = 4096
const cos = Float64Array.from({ length: n }, (_, i) => Math.cos((2 * Math.PI * i) / n))
const sin = Float64Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * i) / n))

function addSpectrum(data, start, energy) {
  const re = new Float64Array(n),
    im = new Float64Array(n)
  for (let i = 0, j = 0; i < n; i++) {
    re[j] = ((data[start + i] ?? 0) * (1 - cos[i])) / 2
    let bit = n / 2
    while (j & bit) {
      j ^= bit
      bit >>= 1
    }
    j |= bit
  }
  for (let h = 1; h < n; h *= 2)
    for (let k = 0; k < n; k += 2 * h)
      for (let i = 0; i < h; i++) {
        const j = k + i,
          u = (i * n) / (2 * h)
        const x = re[j + h] * cos[u] + im[j + h] * sin[u],
          y = im[j + h] * cos[u] - re[j + h] * sin[u]
        re[j + h] = re[j] - x
        im[j + h] = im[j] - y
        re[j] += x
        im[j] += y
      }
  for (let i = 0; i < energy.length; i++) energy[i] += re[i] ** 2 + im[i] ** 2
}

function analyze(channels) {
  const pitches = Array(128).fill(0)
  const cents = Array(128).fill(0)

  for (let start = -n / 4; start < channels[0].length - n / 4; start += n / 4) {
    const power = new Float64Array(n / 2)
    for (const a of channels) addSpectrum(a, start, power)
    const max = Math.max(...power)
    let fundamental
    for (let i = 15; i < 1000; i++) {
      if (power[i] < max * 0.01 || power[i] <= power[i - 1] || power[i] <= power[i + 1]) continue
      const x = Math.log(power[i - 1]),
        y = Math.log(power[i]),
        z = Math.log(power[i + 1])
      const freq = ((i + (0.5 * (x - z)) / (x - 2 * y + z)) * rate) / n
      const p = 69 + 12 * Math.log2(freq / 440),
        m = Math.round(p)
      const w = Math.sqrt(power[i]) * Math.min(1, 500 / freq)
      if (!fundamental && power[i] > 0.06 * max) fundamental = freq
      if (
        fundamental &&
        freq > 1.8 * fundamental &&
        Math.abs(freq / fundamental - Math.round(freq / fundamental)) < 0.035
      )
        continue
      pitches[m] += w
      cents[m] += w * (p - m) * 100
    }
  }
  const tones = Array(12).fill(0)
  pitches.forEach((v, i) => (tones[i % 12] += v))
  const total = tones.reduce((x, y) => x + y)
  const notes = pitches
    .map((w, i) => ({
      n: names[i % 12] + (Math.floor(i / 12) - 1),
      pct: Math.round((100 * w) / total),
      c: Math.round(cents[i] / w),
    }))
    .filter((a) => a.pct >= 3)
    .sort((a, b) => b.pct - a.pct)
  assert(total > 0)
  return { notes, tones: tones.map((x) => (x / total) * 100) }
}

// Relative keys are a single family. A leading tone in minor, a borrowed
// chord, a sustained dominant or inharmonic bell can contradict a scale
// without disproving its key. Never overwrite metadata based on this score.
function family(key) {
  key = key.replace('C#', 'Db').replace('C♯', 'Db')
  const minor = key.endsWith('m')
  const root = names.indexOf(key.replace(/m$/, '').replace('♭', 'b'))
  assert(root >= 0, key)
  return (root + (minor ? 3 : 0)) % 12
}
function fit(tones, root) {
  return [0, 2, 4, 5, 7, 9, 11].reduce((sum, d) => sum + tones[(root + d) % 12], 0)
}
assert.equal(family('C'), family('Am'))
assert.equal(family('Dm'), family('F'))
// Out-of-phase test on literal A major and minor. Ensure discrimination
// between adjacent thirds even when both share the same root.
for (const [third, expected] of [
  [60, 0],
  [61, 1],
]) {
  const data = Float32Array.from({ length: rate }, (_, i) =>
    [57, third, 64].reduce((s, m) => s + Math.sin((2 * Math.PI * 440 * 2 ** ((m - 69) / 12) * i) / rate), 0),
  )
  const { tones } = analyze([data, data.map((v) => -v)])
  assert(tones[expected] > 25 && tones[1 - expected] < 3)
}
// The Sonic Pi bass has strong partials around D3 and B3. Compare the
// periodicity of the sustained sound with G1 (49 Hz) rather than assuming
// the loudest partial is the fundamental.
function checkBass(data) {
  const stable = []
  for (let start = 0; start + 1024 < data.length; start += 512) {
    let best = 0,
      hz = 0
    for (let lag = 75; lag <= 270; lag++) {
      let sum = 0,
        power = 0
      for (let i = 0; i < 750; i++) {
        const a = data[start + i],
          b = data[start + i + lag]
        power += a * a + b * b
        sum += a * b
      }
      if (power > 0 && (2 * sum) / power > best) {
        best = (2 * sum) / power
        hz = rate / lag
      }
    }
    if (best > 0.85) stable.push(hz)
  }
  assert(stable.length > 10)
  const middle = stable.sort((a, b) => a - b)[Math.floor(stable.length / 2)]
  assert.equal(Math.round(69 + 12 * Math.log2(middle / 440)), 31)
  console.log('Sonic Pi Bas G, median i stabila segment ' + middle.toFixed(1) + ' Hz (G1).')
}
const results = []
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.context().setOffline(true)
  for (const { file, name, key } of [...bass, ...loops]) {
    const sonic = file === bass[0].file
    if (!sonic) assert.match(file, /^@[0-9a-f]{12}$/)
    const bytes = readFileSync(
      sonic ? 'public/sonic/glitch_bass_g.flac' : 'public/sounds/' + file.slice(1) + '.ogg',
    ).toString('base64')
    const audio = await page.evaluate(
      async ({ bytes, rate }) => {
        const ac = (window.ac ??= new OfflineAudioContext(2, 1, rate))
        const b = await ac.decodeAudioData(Uint8Array.fromBase64(bytes).buffer)
        return Array.from({ length: b.numberOfChannels }, (_, i) =>
          new Uint8Array(b.getChannelData(i).buffer).toBase64(),
        )
      },
      { bytes, rate },
    )
    const channels = audio.map((data) => {
      const buf = Buffer.from(data, 'base64')
      return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4)
    })
    if (sonic) checkBass(channels[0])
    else results.push({ file, name, key, ...analyze(channels) })
  }
} finally {
  await browser.close()
}
// Measured fingerprints, checked independently of the catalog key. Require
// the audible third for the two mode changes. The intervals in Slow Weight
// establish a root and fifth, not a major/minor distinction.
const probes = [
  ['Bell Motif', 'C', 'C#', [1, 5, 8], [0, 7]],
  ['Slow Weight', 'D', 'Eb', [3, 10], [2, 9]],
  ['Cathedral', 'A', 'Am', [9, 0, 4], [1]],
  ['Low Choir', 'D', 'Dm', [2, 5, 9], [6]],
  ['Rain Neon', 'Dm', 'Dm', [2, 5, 9], [6]],
  ['Marimba Groove', 'C', 'C', [0, 4, 7], [3]],
]
for (const [name, before, after, peaks, other] of probes) {
  const pair = results.filter((s) => s.name === name || s.name.startsWith(name + ' · '))
  assert.equal(pair.length, 2, name)
  for (const row of pair) {
    const { tones } = row
    assert.equal(row.key, old ? before : after, row.name)
    const min = Math.min(...peaks.map((i) => tones[i])),
      max = Math.max(...other.map((i) => tones[i]))
    assert(min > 5 && min > max + 2, row.name + ' ' + tones.map(Math.round))
  }
}
let ambiguous = 0
for (const { name, key, tones, notes } of results) {
  const scores = names.map((_, i) => fit(tones, i))
  const actual = scores[family(key)],
    high = Math.max(...scores)
  const suspects = high - actual > 14
  if (suspects) ambiguous++
  if (
    process.argv.includes('--details') ||
    suspects ||
    probes.some(([k]) => name === k || name.startsWith(k + ' · '))
  ) {
    const best = scores
      .map((value, i) => (value >= high - 1 ? names[i] + '/' + names[(i + 9) % 12] + 'm' : ''))
      .filter(Boolean)
    const strongest = notes.slice(0, 6).map(({ n, pct, c }) => n + ' ' + pct + '% (' + c + ' cent)')
    console.log(
      [
        name,
        key,
        Math.round(actual) + '%',
        best.join(', ') + ' ' + Math.round(high) + '%',
        strongest.join(', '),
      ].join(' | '),
    )
  }
}
console.log(
  results.length +
    ' ljud granskade offline. ' +
    ambiguous +
    ' har en annan skalgrupp med över 14 procentenheters försprång. Detta är granskningssignaler, inte automatiska rättelser.',
)
