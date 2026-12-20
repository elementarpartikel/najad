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
const { fresh, clip, track } = await load('music')
const { hasLegacy, musicCopy } = await load('legacy')
globalThis.indexedDB = { open: () => ({}) }
const { archive, openArchive, selectedTracks, LargeProject } = await load('storage')

const lesson = {
  code: 'A15',
  id: 'legacy',
  done: [0],
  task: { title: 'Refräng', focus: 'Ljud', steps: ['Lyssna'], minutes: 15, exercise: 23 },
  practised: true,
  response: 'Gammalt svar',
  feedback: 'Tidigare kommentar',
}
function oldArchive(song) {
  const { assets, ...state } = song
  const index = Object.entries(assets).map(([id, blob]) => [id, blob.size, blob.type])
  const payload = Buffer.from(JSON.stringify({ song: state, appVersion: '0.14.1', index }))
  const intro = Buffer.from('NAJ1....')
  intro.writeUInt32LE(payload.length, 4)
  return new Blob([intro, payload, ...Object.values(assets)])
}

test('Äldre data känns igen vid läsning och stannar i originalet även när musiken exporteras', async () => {
  const song = fresh(true)
  song.notebook = { lyrics: 'En egen sång', chords: 'Am E', notes: 'Byt bas i bryggan' }
  const file = 'user-' + crypto.randomUUID()
  song.assets[file] = new Blob(['testdata'], { type: 'audio/wav' })
  const sound = { name: 'Klang', kind: 6, category: 'Eget ljud', seconds: 1, file }
  song.tracks.push(track(6, [clip(sound, 0, 100)]))
  assert.equal(musicCopy(song), song)
  const old = await openArchive(oldArchive({ ...song, lesson }))
  assert(hasLegacy(old))
  assert.deepEqual(old.lesson, lesson)
  const clean = musicCopy(old)
  assert.equal(clean.title, song.title + ' (musikkopia)')
  assert.equal(musicCopy(clean), clean)
  assert.deepEqual(musicCopy({ ...old, title: 'Låt - A15' }).title, 'Musikkopia')
  assert.equal(musicCopy({ ...old, title: lesson.task.title }).title, 'Musikkopia')
  assert.deepEqual(musicCopy({ ...old, title: 'Tidigare kommentar' }).title, 'Musikkopia')
  const exported = await archive(old)
  assert.doesNotMatch(await exported.text(), /lesson|Tidigare kommentar|Gammalt svar|A15/)
  const reopened = await openArchive(exported)
  assert.deepEqual(reopened.notebook, song.notebook)
  assert.deepEqual(reopened.tracks, old.tracks)
  assert.equal(await reopened.assets[file].text(), 'testdata')
  assert.equal(old.title, song.title)
  assert.deepEqual(old.lesson, lesson)
  await assert.rejects(openArchive(oldArchive({ ...song, lesson: { ...lesson, code: 'X'.repeat(17) } })))
  await assert.rejects(
    openArchive(oldArchive({ ...song, lesson: { ...lesson, task: { ...lesson.task, exercise: 24 } } })),
  )
})

test('Äldre urval, kopior och återställda versioner behåller inte en automatisk uppgiftsrubrik', async () => {
  const song = fresh()
  for (const original of [
    'Syntetisk rubrik',
    'Lång rubrik '.repeat(8).trim(),
    'Min låt (kopia)',
    'x'.repeat(80),
    'z'.repeat(59),
  ]) {
    const data = { ...lesson, task: { ...lesson.task, title: original } }
    // The automatic suffixes and cutoffs used by 0.14.1.
    for (const title of [
      original,
      original.slice(0, 90) + ' (kopia)',
      original.slice(0, 84) + ' (urval)',
      original.slice(0, 84) + ' (återställd)',
      original.slice(0, 84) + ' (flikkopia)',
      (original.slice(0, 90) + ' (kopia)').slice(0, 84) + ' (flikkopia)',
      ((original + ' (återställd) (återställd)').slice(0, 84) + ' (urval)').slice(0, 90) + ' (kopia)',
    ]) {
      const old = await openArchive(oldArchive({ ...song, title, lesson: data }))
      const reopened = await openArchive(await archive(old))
      assert.equal(reopened.title, 'Musikkopia', title)
      assert(!hasLegacy(reopened))
      assert.equal(old.title, title)
    }
    const own = { ...song, title: 'Eget intro (kopia)', lesson: data }
    assert.equal(musicCopy(own).title, 'Eget intro (kopia) (musikkopia)')
    assert.equal(musicCopy({ ...song, title: original }).title, original)
  }
})

test('Koder och svar i titeln känns igen oavsett skiftläge och blanksteg', async () => {
  const song = fresh()
  for (const [title, fields] of [
    ['Min låt - b150', { code: 'B150' }],
    ['Min låt - A', { code: 'a' }],
    ['Eko (12)', { code: '12' }],
    ['Min låt - SKÖN BAS', { response: '  Skön  bas  ' }],
    ['Eko - ändra takt', { feedback: 'Ändra takt'.normalize('NFD') }],
    ['REFRÄNG (kopia)', {}],
  ]) {
    const old = await openArchive(oldArchive({ ...song, title, lesson: { ...lesson, ...fields } }))
    const clean = await openArchive(await archive(old))
    assert.equal(clean.title, 'Musikkopia', title)
    assert.equal(old.title, title)
  }
})

test('Tomma svar och korta koder mitt i ord raderar inte egna låttitlar', async () => {
  const song = fresh()
  for (const [title, fields] of [
    ['Sommar på ön', { response: ' ', feedback: '  ' }],
    ['Sommar på ön', { code: 'a' }],
    ['Eko 2021', { code: '1' }],
    ['Sjölåt', { code: 'l' }],
    ['Nattens ljus', { response: 'te' }],
  ]) {
    const old = await openArchive(oldArchive({ ...song, title, lesson: { ...lesson, ...fields } }))
    const clean = await openArchive(await archive(old))
    assert.equal(clean.title, title + ' (musikkopia)', title)
  }
})

test('Null i äldre lesson tillåter en frikopplad musikkopia men andra ogiltiga värden nekas', async () => {
  const song = fresh(true)
  const old = await openArchive(oldArchive({ ...song, lesson: null }))
  assert(hasLegacy(old))
  const clean = await openArchive(await archive(old))
  assert.equal('lesson' in clean, false)
  assert.deepEqual(clean.tracks, old.tracks)
  assert.equal(old.lesson, null)
  for (const value of [false, 0, '', {}])
    await assert.rejects(openArchive(oldArchive({ ...song, lesson: value })))
})

test('Ett urval från ett för stort projekt innehåller bara musik', async () => {
  const song = { ...fresh(), tracks: Array.from({ length: 129 }, () => track(1)), lesson }
  await assert.rejects(openArchive(oldArchive(song)), (e) => {
    assert(e instanceof LargeProject)
    assert(hasLegacy(e.song))
    const selection = selectedTracks(e.song, new Set([song.tracks[0].id]), new Map())
    assert(!hasLegacy(selection))
    assert.deepEqual(selection.tracks, [song.tracks[0]])
    assert(hasLegacy(e.song))
    return true
  })
})
