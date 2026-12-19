import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const load = (name) => server.ssrLoadModule('/src/' + name + '.ts')
const { fresh, track, clip, find, keyNames, library } = await load('music')
const { patternTitle, editedPattern } = await load('patternTitle')
const {
  adaptLegacy,
  compatibleLoop,
  librarySound,
  loopKey,
  loopShift,
  loopLabel,
  withFirstKey,
  legacySpeed,
} = await load('loopKey')
globalThis.indexedDB = { open: () => ({}) }
const { archive, openArchive } = await load('storage')
const blank = fresh(),
  dm = { ...blank, tonality: 'D moll' }
const marimba = find('Marimba Groove'),
  rain = find('Rain Neon'),
  beat = find('Boom Bap')
const withSounds = (p, ...sounds) => ({
  ...p,
  tracks: [
    track(
      3,
      sounds.map((s, i) => clip(s, 8 * i, p.bpm)),
    ),
  ],
})

test('Ackordsymboler följer tonerna, bevarar egna namn och släpper inaktuella förslag', () => {
  const notes = (...pitches) => pitches.map((n) => [0, n, 4, 1])
  const original = { name: 'Cmaj7/E', category: 'Ackord', notes: notes(52, 55, 59, 60), beats: 4 }
  assert.equal(patternTitle(original, dm), 'Fmaj7/A')
  const shown = { ...original, name: 'Fmaj7/A' }
  assert.equal(patternTitle(editedPattern(original, shown, dm), blank), original.name)
  const changed = { ...shown, notes: notes(51, 55, 59, 60) }
  assert.equal(editedPattern(original, changed, dm).name, 'Redigerade ackord')
  assert.equal(editedPattern(original, { ...changed, name: 'Mina ackord' }, dm).name, 'Mina ackord')
  const melody = { ...original, category: 'Synth', name: 'Melodi', key: 'C', pack: 'Test' }
  const reordered = editedPattern(melody, { name: melody.name, notes: notes(59, 52, 60, 55) }, dm)
  assert.equal(reordered.key, 'C')
  assert.equal(reordered.pack, 'Test')
  assert.equal(editedPattern(melody, { ...melody, notes: notes(52, 52, 59, 60) }, dm).key, undefined)
})

test('Första tonartsvalet skyddar musik, trummor och uttryckliga inställningar', () => {
  const fromD = withFirstKey(blank, rain)
  assert.equal(fromD.tonality, 'D moll')
  assert.equal(loopShift(librarySound(marimba, fromD), fromD), 5)
  const fromC = withFirstKey(withSounds(blank, beat), marimba)
  assert.equal(fromC.tonality, 'C dur')
  assert.equal(loopShift(librarySound(rain, fromC), fromC), -5)
  assert.equal(loopLabel(librarySound(rain, fromC), fromC), 'Am')
  for (const p of [
    dm,
    { ...blank, tonality: 'Ingen tonart' },
    { ...blank, autoLoops: false },
    withSounds(blank, find('Aurora')),
    withSounds(blank, rain),
  ]) {
    assert.equal(withFirstKey(p, marimba), p)
  }
  assert.equal(librarySound(beat, dm), beat)
  assert.equal(compatibleLoop(marimba, dm), false)
  assert.equal(compatibleLoop(rain, dm), true)
  assert.equal(compatibleLoop({ ...rain, key: 'F' }, dm), true)
  assert.equal(compatibleLoop(beat, dm), false)
  assert.equal(loopShift(librarySound(marimba, { ...dm, autoLoops: false }), dm), 0)
})

test('Samtliga tonartsmärkta ljudloopar följer 24 skalor med högst sex halvtoner', () => {
  const loops = library.filter(loopKey)
  assert(loops.length >= 123)
  const chromatic = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
  for (const s of loops) {
    const minor = s.key.endsWith('m')
    const root = chromatic.indexOf(s.key.replace(/m$/, ''))
    assert(root >= 0)
    for (const [i, tonality] of keyNames.slice(1).entries()) {
      const p = { ...blank, tonality }
      const next = librarySound(s, p)
      const delta = loopShift(next, p)
      assert(Math.abs(delta) <= 6)
      const target = (i + (i >= 12 ? 3 : 0)) % 12
      assert.equal((root + (minor ? 3 : 0) + delta + 12) % 12, target)
      assert.equal(compatibleLoop(s, p), delta === 0)
      assert.equal(loopLabel(next, p).endsWith('m'), minor)
      assert.equal(loopShift(s, p), 0)
      assert.equal(s.loopPitch, undefined)
    }
  }
})

test('Samma ljud i Auto, manuellt och i äldre klipp finns kvar efter filutbyte', async () => {
  const wet = find('Marimba Groove · Dotted Rain')
  const sources = [
    wet,
    marimba,
    librarySound(marimba, dm),
    ...[-12, 0, 12].map((loopPitch) => ({ ...marimba, loopPitch })),
  ]
  const song = withSounds({ ...dm, autoLoops: false }, ...sources)
  const read = await openArchive(await archive(song))
  assert.equal(read.autoLoops, false)
  const get = (p) => p.tracks[0].clips.map((c) => c.sound)
  assert.deepEqual(
    get(read).map((s) => loopShift(s, read)),
    [0, 0, 5, -12, 0, 12],
  )
  assert(legacySpeed(get(read)[0], 100))
  const next = adaptLegacy(read)
  assert(!legacySpeed(get(next)[0], 100))
  assert.deepEqual(
    get(next).map((s) => s.loopPitch),
    ['auto', 'auto', 'auto', -12, 0, 12],
  )
  assert.equal(get(read)[0].loopPitch, undefined)
  assert.deepEqual(read.assets, {})
})

test('Felaktiga tonhöjder och manipulerade trummor avvisas vid sparning', async () => {
  for (const loopPitch of ['5', 'Auto', null, true, 2.1, 13, -13])
    await assert.rejects(archive(withSounds(dm, { ...marimba, loopPitch })))
  for (const s of [beat, find('Aurora')])
    await assert.rejects(archive(withSounds(dm, { ...s, key: 'D', loopPitch: 'auto' })))
  await assert.rejects(archive({ ...dm, autoLoops: 1 }))
})
