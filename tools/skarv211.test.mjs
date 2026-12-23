import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
const old = process.env.NAJAD_COMPARE_0210 === '1'
const root = old ? '/checks/src-0210/src/' : '/src/'
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
globalThis.indexedDB = { open: () => ({}) }
const load = (name) => server.ssrLoadModule(root + name + '.ts')
const { fresh, track, clip, uid, tempo } = await load('music')
const { archive, openArchive } = await load('storage')
const { assembleTakes, takeOptions } = await load('comp')
const { arrange, newSection } = await load('arrange')
const near = (x, y) => assert(Math.abs(x - y) < 1e-8, x + ' ≠ ' + y)
const restore = async (p) => openArchive(await archive(p))
function project() {
  const p = { ...fresh(), bpm: 80, sections: [newSection(1, 1)] }
  for (const n of [1, 2]) {
    const file = 'user-' + uid()
    p.assets[file] = new Blob(['Tagning ' + n], { type: 'audio/wav' })
    p.tracks.push(
      track(5, [
        clip({ name: 'Inspelning ' + n, kind: 5, category: 'Eget ljud', file, seconds: 10 }, 0, p.bpm),
      ]),
    )
  }
  return p
}
function combined(p, overlap = 0.1) {
  const [a, b] = takeOptions(p)
  const parts = [
    { source: a, from: 1, to: 2.5 },
    { source: b, from: 1, to: 2.5 + overlap },
  ]
  return assembleTakes(parts, p.bpm, overlap).result
}
test('Duplicera en låtdel med Tagningar i Form får samma taktankare som en inklistrad kopia', async () => {
  for (const overlap of [0, 0.1]) {
    const p = project(),
      t = combined(p, overlap)
    const part = p.sections[0],
      copy = { ...part, id: uid() }
    const s = { ...p, tracks: [t] }
    const duplicate = arrange(s, [part, copy], true, { source: part.id, id: copy.id })
    const input = await restore(duplicate)
    const anchors = input.tracks[0].clips.map((c) => c.start)
    near(anchors[2], 4)
    const q = tempo(input, 60),
      [a, b, c, d] = q.tracks[0].clips
    near(a.start, 0)
    near(c.start, old ? 3 : 4)
    near(b.start - a.start, 1.5 - overlap)
    near(d.start - c.start, 1.5 - overlap)
    assert.equal(c.comp === a.comp, old)
    assert.equal(c.comp, d.comp)
    assert.equal(a.comp, b.comp)
    assert.deepEqual(c.mix, a.mix)
    assert.deepEqual(d.mix, b.mix)
    assert.deepEqual(Object.keys(q.assets).sort(), Object.keys(p.assets).sort())
    assert.deepEqual(arrange(s, [part, copy], false, { source: part.id, id: copy.id }).tracks, s.tracks)
  }
})
test('Ett nytt tempo får inte limma ihop två redigerade tagningar över en borttagen del', async () => {
  for (const fast of [120, 160, 200]) {
    const p = project(),
      t = combined(p, 0)
    const [a, b] = t.clips
    near(b.start, 2)
    const moved = { ...t, clips: [{ ...b, start: 4 }, a] }
    const changed = tempo({ ...p, tracks: [moved] }, fast)
    const q = await restore(changed)
    near(q.tracks[0].clips[0].start, 4)
    const again = tempo(q, 80)
    near(again.tracks[0].clips[0].start, old && fast >= 160 ? (4 * 80) / fast : 4)
    near(again.tracks[0].clips[1].start, 0)
    near(again.tracks[0].clips[1].len, 2)
    near(again.tracks[0].clips[0].offset, b.offset)
  }
})

test('Två snitt i samma fil håller ihop även när en annan kopia klingar över snittet', async () => {
  const p = project()
  const src = p.tracks[0].clips[0]
  const first = { ...src, len: 2 }
  const next = { ...src, id: uid(), start: 2, offset: 2, len: 2 }
  const unrelated = { ...src, id: uid(), start: 1, offset: 6, len: 1.75 }
  for (const extra of [[], [unrelated]]) {
    const q = await restore({ ...p, tracks: [track(5, [next, ...extra, first])] })
    const changed = tempo(q, 120).tracks[0].clips
    near(changed[0].start, old && extra.length ? 2 : 3)
    near(changed.at(-1).len, 3)
    if (extra.length) near(changed[1].start, 1)
  }
})
test('Ett slutet mellanrum mellan fria snitt förblir tillfälligt även med en längre följd', async () => {
  for (const [fast, starts] of [
    [160, [0, 2, 3, 4]],
    [120, [0, 2, 3, 4]],
    [160, [0, 1, 2, 3]],
    [160, [0, 1.5, 2.5, 3.5]],
    [60, [0, 1, 2, 2.25]],
  ]) {
    const p = project(),
      source = p.tracks[0].clips[0]
    const slices = starts.map((start, offset) => ({ ...source, id: uid(), start, offset, len: 1 })).reverse()
    const changed = tempo({ ...p, tracks: [track(5, slices)] }, fast)
    const file = await archive(changed)
    const header = new Uint8Array(await file.slice(0, 8).arrayBuffer())
    const n = new DataView(header.buffer).getUint32(4, true)
    const version = JSON.parse(await file.slice(8, 8 + n).text()).song.version
    const collided = (fast === 160 && starts[1] === 2) || fast === 60
    assert.equal(version, collided && !old ? 2 : 1)
    const q = await openArchive(file)
    const actual = tempo(q, 80).tracks[0].clips.reverse()
    for (const [i, c] of actual.entries()) {
      near(c.start, old && collided ? i : starts[i])
      near(c.offset, i)
      near(c.len, 1)
    }
    if (collided && !old) {
      assert(!actual[0].comp)
      const right = actual.slice(fast === 60 ? 3 : 1)
      assert(right[0].comp && right.every((c) => c.comp === right[0].comp))
    }
  }
})
test('En fristående kopia får inte ta över ett inre snitt när ändpunkterna råkar sammanfalla', async () => {
  const p = project(),
    source = p.tracks[0].clips[0]
  for (const [pos, before] of [
    [3.5, 3.75],
    [3.55, 4],
    [4.55, 2],
  ]) {
    const cuts = [
      [0, 1, 0],
      [1, 1, 1],
      [2, 1, 2],
      [pos, 0.25, 1.75],
    ].map(([start, len, offset]) => ({ ...source, id: uid(), start, len, offset }))
    const q = await restore(tempo({ ...p, tracks: [track(5, cuts)] }, 160))
    const actual = tempo(q, 80).tracks[0].clips
    const collision = pos === 3.5
    near(actual[2].start, old ? before : 2)
    near(actual[3].start, pos)
    assert.equal(!!actual[0].comp, !old && collision)
    assert(!actual[3].comp)
  }
})
