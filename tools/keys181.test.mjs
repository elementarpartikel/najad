import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'

const corrections = JSON.parse(readFileSync('src/loopCorrections.json', 'utf8'))
const profiles = JSON.parse(readFileSync('src/harmonyData.json', 'utf8'))
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const load = (name) => server.ssrLoadModule('/src/' + name + '.ts')
const { fresh, track, clip, keyNames, library, roots, find } = await load('music')
const {
  adaptLegacy,
  compatibleLoop,
  librarySound,
  loopKey,
  loopShift,
  loopLabel,
  withFirstKey,
  previousAuto,
  withLoopPitch,
} = await load('loopKey')
globalThis.indexedDB = { open: () => ({}) }
const { archive, openArchive } = await load('storage')
const { analyzeHarmony } = await load('harmony')
const cases = [
  ['Bell Motif', 'C', 'C#', 'C♯ dur', 0, 1, [1, 5, 8]],
  ['Slow Weight', 'D', 'Eb', 'E♭ dur', 2, 3, [3, 10]],
  ['Cathedral', 'A', 'Am', 'A moll', 9, 0, [9, 0, 4]],
  ['Low Choir', 'D', 'Dm', 'D moll', 2, 5, [2, 5, 9]],
]
const loops = cases.flatMap(([name, from, to, target, oldRoot, newRoot, notes]) => {
  const versions = library.filter((s) => s.name === name || s.name.startsWith(name + ' · '))
  assert.equal(versions.length, 2)
  return versions.map((sound) => ({ sound, from, to, target, oldRoot, newRoot, notes }))
})
test('Fyra par av ljudfiler har samma rättning för original och effekt, förankrad i tonprofilerna', () => {
  assert.deepEqual(Object.keys(corrections).sort(), loops.map((x) => x.sound.file).sort())
  for (const { sound, from, to, target, notes } of loops) {
    assert.deepEqual(corrections[sound.file], { from, to })
    assert.equal(sound.key, to)
    const p = withFirstKey(fresh(), sound)
    assert.equal(p.tonality, target)
    assert(compatibleLoop(sound, p))
    const row = profiles[sound.file].reduce((a, r) => r.map((v, i) => a[i] + v)).slice(0, 12)
    const weight = row.reduce((a, b) => a + b)
    for (const n of notes) assert(row[n] / weight > 0.06, sound.name + ' ' + roots[n])
  }
})

test('Äldre och ny Auto behåller var sin referens vid byte av låttonart och två filutbyten', async () => {
  const base = fresh()
  const sounds = loops.flatMap(({ sound, from }) => [
    { ...sound, key: from, loopPitch: 'auto' },
    librarySound(sound, base),
    { ...sound, key: from, loopPitch: -3 },
    { ...sound, key: from },
  ])
  const project = {
    ...base,
    tracks: [
      track(
        3,
        sounds.map((s, i) => clip(s, 16 * i, base.bpm)),
      ),
    ],
  }
  const once = await openArchive(await archive(project))
  const twice = await openArchive(await archive(once))
  for (const song of [project, once, twice]) {
    const all = song.tracks[0].clips.map((c) => c.sound)
    const adapted = adaptLegacy(song).tracks[0].clips
    for (const [i, { sound, oldRoot, newRoot }] of loops.entries()) {
      const [old, modern, manual, untouched] = all.slice(i * 4, i * 4 + 4)
      assert(previousAuto(old))
      assert(!previousAuto(modern))
      assert.equal(loopKey(old), loopKey(sound))
      for (const [j, tonality] of [undefined, ...keyNames].entries()) {
        const p = { ...song, tonality }
        const major = (j - 2 + (j >= 14 ? 3 : 0)) % 12
        const shift = (from) => (j < 2 ? 0 : ((major - from + 30) % 12) - 6)
        assert.equal(loopShift(old, p), shift(oldRoot))
        assert.equal(loopShift(modern, p), shift(newRoot))
        assert.equal(loopShift(withLoopPitch(old, 'auto'), p), shift(newRoot))
        assert.equal(loopShift(adapted[i * 4 + 3].sound, p), shift(newRoot))
        assert.equal(loopShift(manual, p), -3)
        assert.equal(loopShift(untouched, p), 0)
        assert.equal(loopLabel(old, p), loopLabel({ ...sound, loopPitch: shift(oldRoot) }, p))
      }
    }
  }
})

test('Ackordförslag för Bell Motif följer ljudet i både tidigare och ny Auto', () => {
  const sound = find('Bell Motif')
  const p = { ...fresh(), tonality: 'C dur' }
  for (const [key, expected] of [
    ['C', 'C♯'],
    ['C#', 'C'],
  ]) {
    const c = clip({ ...sound, key, loopPitch: 'auto' }, 0, p.bpm)
    assert.equal(loopLabel(c.sound, p), expected)
    assert.equal(analyzeHarmony(p, c)[0].best?.name, expected)
  }
})
