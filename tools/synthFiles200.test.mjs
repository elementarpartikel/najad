import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
globalThis.indexedDB = { open: () => ({}) }
const load = (file) => server.ssrLoadModule('/src/' + file + '.ts')
const { archive, openArchive, remember } = await load('storage')
const { normalizeStored, checkLimits, missingPatchNotice } = await load('projectLimits')
const { fresh, clip, track, names, library } = await load('music')
const { synthVoice, synthPresets, synthRanges } = await load('synth')
const base = synthPresets[0].patch
const sound = {
  name: 'Syntprov',
  category: 'Bas',
  kind: 1,
  notes: [[1, 60, 2, 0.8]],
  beats: 4,
  voice: synthVoice,
  synth: base,
}
const project = (...sounds) => ({
  ...fresh(),
  tracks: [
    track(
      1,
      sounds.map((s, i) => clip(s, i * 4, 100, 4)),
    ),
  ],
})
function file(song, appVersion = '0.20.0') {
  const json = new TextEncoder().encode(JSON.stringify({ song, appVersion, index: [] }))
  const header = new Uint8Array([78, 65, 74, 49, 0, 0, 0, 0])
  new DataView(header.buffer).setUint32(4, json.length, true)
  return new Blob([header, json])
}

test('Alla syntklanger och melodiska ljudkategorier kan delas utan profil eller ljudfiler', async () => {
  const sounds = synthPresets.map(({ patch }, i) => ({
    ...sound,
    kind: (i % (names.length - 1)) + 1,
    synth: patch,
  }))
  const song = project(...sounds)
  const blob = await archive(song)
  assert.equal(await blob.slice(0, 4).text(), 'NAJ1')
  const restored = await openArchive(blob)
  assert.deepEqual(restored.tracks, song.tracks)
  assert.deepEqual(restored.assets, {})
  assert.equal(normalizeStored(song), song)
  const ordinary = fresh(true)
  assert.deepEqual(await openArchive(await archive(ordinary)), await openArchive(file(ordinary, '0.19.1')))
})

test('Ett tätt NAJ1-projekt delar bara identiska klanger', async () => {
  const dense = { ...sound, notes: Array.from({ length: 512 }, () => [0, 64, 1]) }
  const changed = { ...dense, synth: { ...base, attack: base.attack + 1 } }
  const song = project(...Array(200).fill(dense), changed)
  const blob = await archive(song)
  assert.equal(JSON.parse(await blob.slice(8).text()).sharedSounds, true)
  const clips = (await openArchive(blob)).tracks[0].clips
  assert.equal(clips[0].sound, clips[199].sound)
  assert.deepEqual(clips[200].sound.synth, changed.synth)
})

test('Ogiltiga syntdata stoppas vid import och skrivning. Lokal läsning undantar enbart saknad klang', async () => {
  const bad = [
    { voice: undefined },
    { voice: 'Najad Synth 2' },
    { kind: 0 },
    { notes: undefined },
    { file: library.find((s) => s.file).file },
    { sampler: {} },
    { synth: undefined },
    { synth: null },
    { synth: { ...base, wave: 'custom' } },
    { synth: { ...base, version: 2 } },
    { synth: { ...base, extra: true } },
    { synth: { ...base, ratio: 1.25 } },
  ]
  for (const [key, [min, max]] of Object.entries(synthRanges))
    for (const value of [min - 1, max + 1, undefined, String(min), NaN, Infinity])
      bad.push({ synth: { ...base, [key]: value } })
  for (const change of bad) {
    const song = project({ ...sound, ...change })
    // Only the missing patch from an old local edit has a recovery path.
    if ('synth' in change && change.synth === undefined) assert(missingPatchNotice(normalizeStored(song)))
    else assert.throws(() => normalizeStored(song), /syntklang/)
    assert.throws(() => checkLimits(song), /syntklang/)
    await assert.rejects(archive(song), /syntklang/)
    await assert.rejects(openArchive(file(song)), /syntklang/)
    await assert.rejects(remember(song, 'prov', 'Ogiltig'), /syntklang/)
  }
  const future = project({ ...sound, voice: 'Okänt', synth: undefined })
  await assert.rejects(openArchive(file(future, '99.0.0')), /Uppdatera/)
})

test('Bara den förlorade klangen får en klassisk ersättare i lokala låtar och versioner', async () => {
  for (const kind of [1, 2, 3, 7, 8, 11]) {
    const broken = { ...sound, kind, tone: 0.4, level: 0.65 }
    delete broken.synth
    const song = project(sound, broken, broken)
    const snapshot = structuredClone(song)
    const result = normalizeStored(song)
    assert.match(missingPatchNotice(result), /Klangdata saknas/)
    assert.equal(result.tracks[0].clips[0], song.tracks[0].clips[0])
    for (const c of result.tracks[0].clips.slice(1)) {
      const expected = { ...broken }
      delete expected.voice
      assert.deepEqual(c.sound, expected)
    }
    assert.deepEqual(song, snapshot)
    assert.equal(missingPatchNotice(song), '')
    const copy = await openArchive(await archive(result))
    assert.deepEqual(copy.tracks, result.tracks)
    assert.equal(missingPatchNotice(copy), '')
    await assert.rejects(openArchive(file(song)), /syntklang/)
  }
})
test('Ofullständig syntmarkör kan inte dölja en annan felaktig klang eller ljudtyp', () => {
  const broken = { ...sound, synth: undefined }
  for (const problem of [
    { kind: 0 },
    { sampler: {} },
    { file: 'fil' },
    { kind: 99 },
    { notes: undefined },
    { synth: null },
    { synth: { ...base, version: 2 } },
  ])
    assert.throws(() => normalizeStored(project(broken, { ...broken, ...problem })), /syntklang/)
})
