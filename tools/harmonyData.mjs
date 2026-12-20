// Regenerate with node tools/harmonyData.mjs --generate after changing a
// library loop. Normal builds verify the committed data without Chrome.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const output = 'src/harmonyData.json'
const checksum = 'tools/harmonyData.sha256'
const catalog = JSON.parse(readFileSync('src/collection.json', 'utf8')).sounds.filter(
  (s) => s.key && s.beats && s.kind !== 0,
)
const readLoop = (file) => readFileSync('public/sounds/' + file.slice(1) + '.ogg')
assert.equal(catalog.length, 123)
assert.equal(new Set(catalog.map((s) => s.file)).size, catalog.length)
for (const { file, beats } of catalog) {
  assert.match(file, /^@[0-9a-f]{12}$/)
  assert(Number.isInteger(beats) && beats > 0)
}

// Two Hann windows per beat. Measure the equal-tempered semitones using
// Goertzel at 8 kHz, retaining local peaks rather than adjacent bins of
// the same note. No key or preferred chord is baked into this profile.
export function profile(channels, beats) {
  const coeff = Array.from(
    { length: 94 },
    (_, i) => 2 * Math.cos((2 * Math.PI * 440 * 2 ** ((i - 69) / 12)) / 8000),
  )
  const step = channels[0].length / beats
  const size = Math.floor(Math.min(3200, step * 0.85))
  const window = Float32Array.from({ length: size }, (_, i) => Math.sin((Math.PI * i) / size) ** 2)
  const frame = new Float32Array(size)
  const energy = new Float64Array(coeff.length)
  const rows = Array.from({ length: beats }, () => Array(24).fill(0))
  for (let j = 0; j < beats * 2; j++) {
    const start = Math.round(((j + 0.5) * step - size) / 2)
    // Sum channel powers to retain panned notes and avoid phase cancellation.
    energy.fill(0)
    for (const samples of channels) {
      for (let i = 0; i < size; i++) frame[i] = (samples[start + i] ?? 0) * window[i]
      for (let n = 30; n <= 93; n++) {
        let u = 0,
          v = 0
        const k = coeff[n]
        for (let i = 0; i < size; i++) {
          const next = frame[i] + k * u - v
          v = u
          u = next
        }
        energy[n] += Math.max(0, u * u + v * v - k * u * v)
      }
    }
    for (let n = 30; n <= 93; n++) energy[n] = Math.sqrt(energy[n] / channels.length)
    const peak = Math.max(...energy)
    if (peak < 0.05) continue
    const row = rows[Math.floor(j / 2)]
    for (let n = 31; n < 93; n++) {
      const w = energy[n] / peak
      if (w <= 0.06 || energy[n] < energy[n + 1] || energy[n] <= energy[n - 1]) continue
      row[n % 12] += w
      if (n < 54) row[12 + (n % 12)] += w
    }
  }
  // Keep the relative weight of bass and upper notes across all beats.
  const scale = 255 / Math.max(1, ...rows.flat())
  return rows.map((row) => row.map((v) => Math.round(v * scale)))
}

function digest(data, load) {
  assert.equal(Object.keys(data).length, catalog.length, 'Fel antal tonprofiler.')
  const hash = createHash('sha256').update(profile.toString().replaceAll('\r\n', '\n'))
  for (const { file, beats, key, bpm } of catalog) {
    const rows = data[file]
    assert(Array.isArray(rows) && rows.length === beats, file)
    for (const row of rows) {
      assert(Array.isArray(row) && row.length === 24, file)
      assert(
        row.every((x) => Number.isInteger(x) && x >= 0 && x <= 255),
        file,
      )
    }
    const audio = createHash('sha256').update(load(file)).digest('hex')
    hash.update(JSON.stringify([file, beats, key, bpm, audio, rows]))
  }
  return hash.digest('hex')
}

export function check(data, load = readLoop) {
  assert.equal(
    digest(data, load),
    readFileSync(checksum, 'utf8').trim(),
    'Fel kontrollsumma för tonprofiler.',
  )
}

async function generate() {
  const { chromium } = await import('playwright-core')
  const browser = await chromium.launch({ channel: 'chrome' })
  const data = {}
  try {
    const page = await browser.newPage()
    await page.context().setOffline(true)
    await page.addScriptTag({ content: profile.toString() })
    for (const { file, beats } of catalog) {
      data[file] = await page.evaluate(
        async ({ bytes, beats }) => {
          const ctx = (window.off ??= new OfflineAudioContext(1, 1, 8000))
          const audio = await ctx.decodeAudioData(Uint8Array.fromBase64(bytes).buffer)
          const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i))
          return window.profile(channels, beats)
        },
        { bytes: readLoop(file).toString('base64'), beats },
      )
    }
  } finally {
    await browser.close()
  }
  const hash = digest(data, readLoop)
  const lines = Object.entries(data).map(([file, rows]) => JSON.stringify(file) + ':' + JSON.stringify(rows))
  writeFileSync(output, '{\n' + lines.join(',\n') + '\n}\n')
  writeFileSync(checksum, hash + '\n')
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const command = process.argv[2]
  assert(
    process.argv.length === 3 && ['--check', '--generate'].includes(command),
    'Välj --check eller --generate.',
  )
  if (command === '--generate') await generate()
  check(JSON.parse(readFileSync(output, 'utf8')))
  console.log(catalog.length + ' tonprofiler verifierade mot lokala ljud.')
}
