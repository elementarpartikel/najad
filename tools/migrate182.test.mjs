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
const { fresh } = await load('music')
const { musicCopy } = await load('legacy')
globalThis.indexedDB = { open: () => ({}) }
const { archive, openArchive } = await load('storage')

// 0.14.1 lessonSong stored the template id but did not include task.title.
const templates = [
  ['beat', 'Bygg ett beat'],
  ['pop', 'Fyra popackord'],
  ['voice', 'Sjung en refräng'],
  ['story', 'Berätta med ljud'],
  ['form', 'Vers och refräng'],
  ['mix', 'Mixa en ensemble'],
]

test('Alla äldre mallnamn känns igen med enbart id, även efter kopiering och filutbyte', async () => {
  for (const [id, title] of templates) {
    const song = { ...fresh(), title, lesson: { id, done: [] } }
    const copy = musicCopy(song)
    assert.equal(copy.title, 'Musikkopia', id)
    assert.equal('lesson' in copy, false)
    assert.equal(song.title, title)
    assert.equal(song.lesson.id, id)
    const renamed = { ...song, title: title.toUpperCase() + ' (kopia) (urval)' }
    const file = await openArchive(await archive(renamed))
    assert.equal(file.title, 'Musikkopia')
    assert.equal('lesson' in file, false)
  }
})

test('Egna namn och dagens mallar utan äldre metadata behålls', () => {
  for (const [id, title] of templates) {
    const song = { ...fresh(), title }
    assert.equal(musicCopy(song), song)
    const lesson = { id, done: [] }
    const own = title + ' i juli'
    assert.equal(musicCopy({ ...song, title: own, lesson }).title, own + ' (musikkopia)')
    for (const other of ['unknown', '__proto__', 'constructor', id === 'beat' ? 'pop' : 'beat'])
      assert.equal(musicCopy({ ...song, lesson: { ...lesson, id: other } }).title, title + ' (musikkopia)')
    const custom = { ...lesson, task: { title: 'Annat namn' } }
    assert.equal(musicCopy({ ...song, lesson: custom }).title, title + ' (musikkopia)')
  }
})
