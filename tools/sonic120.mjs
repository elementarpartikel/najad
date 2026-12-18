// Run from tools/offline.mjs after Vite copied the assets. The release
// must match the pinned Sonic Pi sources without any network requests.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

const dir = 'dist/sonic/'
const pack = JSON.parse(readFileSync(dir + 'sources.json', 'utf8'))
const meta = JSON.parse(readFileSync('src/sonic.json', 'utf8'))
const commit = 'f4ea2710e19212138a50f590373894f1341fe656'
const source = 'https://github.com/sonic-pi-net/sonic-pi/blob/' + commit + '/'
assert.equal(pack.commit, commit)
assert.equal(pack.license, 'CC0-1.0')
assert.equal(pack.evidence, source + 'LICENSE.md#samples')
assert.equal(pack.credits, source + 'etc/samples/README.md')
assert.equal(pack.sounds.length, 39)
const files = pack.sounds.map((s) => s.file).sort()
assert.deepEqual(readdirSync(dir).sort(), [...files, 'sources.json'].sort())
assert.deepEqual(Object.keys(meta).map((id) => id + '.flac').sort(), files)
assert.equal(new Set(pack.sounds.map((s) => s.sha256)).size, files.length, 'Dubblett i Sonic Pi')
for (const s of pack.sounds) {
  assert.match(s.file, /^[a-z0-9_]+\.flac$/)
  assert.equal(s.license, 'CC0-1.0', s.file)
  assert.equal(s.url, source + 'etc/samples/' + s.file)
  assert.ok(s.author && s.origin.startsWith('https://freesound.org/people/' + s.author + '/sounds/'))
  const b = readFileSync(dir + s.file)
  assert.equal(createHash('sha256').update(b).digest('hex'), s.sha256, s.file)
  // The blob id comes from GitHub's file list at the pinned revision.
  const blob = createHash('sha1').update('blob ' + b.length + '\0').update(b).digest('hex')
  assert.equal(blob, s.blob, s.file)
  // Sample rate and total frames are packed into the first FLAC STREAMINFO block.
  assert.equal(b.toString('ascii', 0, 4), 'fLaC')
  const rate = b.readUIntBE(18, 3) >>> 4
  const frames = b.readUIntBE(21, 5) % 2 ** 36
  assert.ok(rate === 44100 && frames > 0, s.file)
  const { duration, bars } = meta[s.file.slice(0, -5)]
  assert.equal(duration, frames / rate, s.file)
  assert.ok(
    bars.length === 48 && bars.some((x) => x > 0) && bars.every((x) => Number.isInteger(x) && x >= 0 && x <= 100),
    s.file,
  )
  if (s.file === 'loop_tabla.flac') {
    assert.equal(s.bpm, 90)
    assert.equal(s.beats, 16)
    assert.ok(Math.abs((s.beats * 60) / s.bpm - duration) < 0.01)
  }
}
