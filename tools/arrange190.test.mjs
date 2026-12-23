import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const old = process.env.NAJAD_COMPARE_0183 === '1'
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const load = (name) => server.ssrLoadModule((old ? '/checks/src-0183/src/' : '/src/') + name + '.ts')
const { markBars, arrange, newSection, layout } = await load('arrange')
const { fresh, clip, track, meters, barLength } = await load('music')
const { projectState, projectReducer } = await load('projectState')
const { checkLimits } = await load('projectLimits')
globalThis.indexedDB = { open: () => ({}) }
const { archive, openArchive } = await load('storage')

function fixture(meter = '4/4') {
  const song = { ...fresh(), meter }
  const bar = barLength(song)
  const sound = {
    kind: 1,
    category: 'Prov',
    name: 'Bas',
    beats: 4,
    notes: [
      [0, 40, 4],
      [8, 41, 4],
    ],
  }
  const t = track(1, [{ ...clip(sound, 0, 100, bar * 2), offset: 1.25 }])
  t.automation = {
    Volym: {
      points: [
        [0, 0.1],
        [bar - 0.00005, 0.9],
        [bar, 0.3],
        [bar + 1, 0.5],
      ],
    },
  }
  song.tracks = [t]
  song.sections = [{ ...newSection(1, 1), lyrics: 'Text', chords: 'Em' }]
  return song
}
function duplicate(song, music = true) {
  const [a] = song.sections
  const b = { ...a, id: 'copy' }
  return arrange(song, [a, b], music, { source: a.id, id: b.id })
}

test('Kopian slutar vid delgränsen även när samma mönster fortsätter i nästa takt', async () => {
  for (const meter of meters) {
    const song = fixture(meter)
    const bar = barLength(song)
    const before = structuredClone(song)
    assert.equal(duplicate(song, false).tracks, song.tracks)
    const next = duplicate(song)
    const { clips } = next.tracks[0]
    assert.deepEqual(
      clips.map((c) => [c.start, c.len, c.offset]),
      old
        ? [
            [0, bar, 1.25],
            [bar, bar * 2, 1.25],
          ]
        : [
            [0, bar, 1.25],
            [bar, bar, 1.25],
            [bar * 2, bar, bar + 1.25],
          ],
    )
    assert.equal(new Set(clips.map((c) => c.id)).size, clips.length)
    assert.deepEqual(song, before)
    assert.deepEqual(next.sections[1], { ...song.sections[0], id: 'copy' })
    if (old) continue
    const state = projectReducer(projectState(song), { type: 'commit', song: next, key: '', at: 1 })
    const undo = projectReducer(state, { type: 'undo' })
    assert.deepEqual(undo.song, song)
    assert.deepEqual(projectReducer(undo, { type: 'redo' }).song, next)
    const edited = structuredClone(next)
    edited.tracks[0].clips[1].sound = { ...clips[1].sound, notes: [[0, 35, 8]] }
    edited.sections[1].lyrics = 'Annan text'
    const reopened = await openArchive(await archive(edited))
    for (const i of [0, 2])
      assert.deepEqual(reopened.tracks[0].clips[i].sound.notes, song.tracks[0].clips[0].sound.notes)
    assert.deepEqual(reopened.sections, edited.sections)
    assert.deepEqual(reopened.tracks[0].automation, next.tracks[0].automation)
  }
})

test('Automationspunkt tätt före en delgräns följer både original och kopia', () => {
  const points = duplicate(fixture()).tracks[0].automation.Volym.points
  assert.equal(points.find(([x]) => x === 3.99995)?.[1], old ? undefined : 0.9)
  assert.equal(points.find(([x]) => x === 3.99995 + 4)?.[1], 0.9)
  assert.equal(points.find(([x]) => x === 4)?.[1], 0.1)
  assert.equal(points.find(([x]) => x === 8)?.[1], 0.3)
})

test('Flytt får inte kapa en för kort klippdel', () => {
  const song = fixture()
  song.sections.push(newSection(2, 1))
  const c = song.tracks[0].clips[0]
  c.len = 4.0000005
  checkLimits(song)
  const move = () => arrange(song, [...song.sections].reverse(), true)
  if (old)
    assert.deepEqual(
      move().tracks[0].clips.map((c) => c.len),
      [4],
    )
  else assert.throws(move, /kort klipp/)
  c.len = 4.000002
  assert.deepEqual(
    move().tracks[0].clips.map((c) => c.len),
    [c.len - 4, 4],
  )
})

test('Hela takter i och efter en låtdel skyddar text, musiken och andra delar', { skip: old }, () => {
  for (const meter of meters) {
    const song = fixture(meter)
    const bar = barLength(song)
    const marked = markBars(song, 4, 7, 2)
    assert.equal(marked.tracks, song.tracks)
    assert.deepEqual(
      layout(marked).map((x) => [x.start, x.end]),
      [
        [0, bar],
        [bar, 3 * bar],
        [3 * bar, 7 * bar],
      ],
    )
    const a = marked.sections[2]
    a.lyrics = 'Bevarad refräng'
    a.chords = 'Am | F'
    const before = structuredClone(marked)
    for (const first of [4, 5]) {
      const { sections } = markBars(marked, first, 6, 1)
      assert.equal(sections[2].id, a.id)
      assert.equal(sections[2].lyrics, a.lyrics)
      assert.equal(sections[2].chords, a.chords)
      assert(sections.slice(3).every((s) => !s.lyrics && !s.chords))
      assert.equal(new Set(sections.map((s) => s.id)).size, sections.length)
    }
    assert.throws(() => markBars(marked, 3, 5, 1), /delgräns/)
    assert.deepEqual(marked, before)
  }
})

test('Ingen delvis infogning vid gränsen för delar, takter, klipp eller automation', { skip: old }, () => {
  const song = fixture()
  assert.throws(() => markBars(song, 1, 65, 2), /64/)
  assert.throws(() => markBars(song, 1.5, 2, 2), /hela/)
  assert.throws(() => markBars(song, 4097, 4097, 2), /64/)
  assert.equal(markBars(fresh(), 4033, 4096, 1).sections.length, 64)
  for (const field of ['clips', 'automation']) {
    const t = track(1)
    if (field === 'clips')
      t.clips = Array.from({ length: 2000 }, (_, i) => ({ ...song.tracks[0].clips[0], id: 'id' + i, len: 4 }))
    else t.automation = { Volym: { points: Array.from({ length: 4096 }, (_, i) => [i, 0.25]) } }
    const full = { ...song, tracks: [...song.tracks, t] }
    const before = structuredClone(full)
    checkLimits(full)
    assert.throws(() => duplicate(full), /klipp eller automationspunkter/)
    assert.deepEqual(full, before)
  }
})
