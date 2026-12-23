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
const load = (name) => server.ssrLoadModule('/src/' + name + '.ts')
const { fresh, clip, track, timedClips } = await load('music')
const { cutSelection, adjusted, portion, backing, replaceRecording, takeStart } = await load('clipEdit')
const { mixAt } = await load('clipMix')
const { archive, openArchive } = await load('storage')
const { checkLimits, normalizeStored } = await load('projectLimits')
const { arrange } = await load('arrange')
const { compact } = await load('projectState')
const file = 'user-00000000-0000-0000-0000-000000000022'
const asset = new Blob([new Uint8Array([5, 4, 3])], { type: 'audio/wav' })
const original = clip({ file, seconds: 10, name: 'Klipp', kind: 5, category: 'Tagning' }, 2, 120, 10)
const c = { ...original, offset: 1, mix: { db: -4, fadeIn: 3, fadeOut: 1 } }
const project = (clips = [c]) => ({
  ...fresh(),
  bpm: 120,
  tracks: [track(5, clips)],
  assets: { [file]: asset },
})
const close = (a, b) => assert(Math.abs(a - b) < 1e-8, a + ' / ' + b)
test('Dela och trimma är reversibla och delar källa, id och toningar', () => {
  const parts = cutSelection(c, 1.25, 8.5, 120, true)
  const [trim] = cutSelection(c, 1.25, 8.5, 120, false)
  assert.equal(parts[0].id, c.id)
  assert.equal(trim.id, c.id)
  assert.equal(new Set(parts.map((p) => p.id)).size, 3)
  assert.deepEqual({ ...parts[1], id: c.id }, trim)
  for (const p of parts) {
    assert.equal(p.sound, c.sound)
    close(p.offset, c.offset + p.start - c.start)
    for (const n of [0, 0.5, 1])
      close(mixAt(p, (p.len * n) / 2, 120), mixAt(c, (p.start - c.start + p.len * n) / 2, 120))
  }
  assert.deepEqual(portion(trim, -1.25, 10, 120), c)
  assert.throws(() => cutSelection(c, 1e-8, 8, 120, true))
  assert.throws(() => cutSelection(c, 5, 4, 120, false))
  assert.equal(adjusted(trim, 'db', 4).mix.left, trim.mix.left)
  assert.equal(adjusted(trim, 'fadeIn', 2).mix.left, undefined)
  assert.equal(compact(project(parts)).assets[file], asset)
})
test('Övertoning efter inklistring vid nytt tempo, snitt i Form och klippförlyssning', () => {
  const a = { ...c, comp: 'a', len: 4, mix: { db: 0, fadeIn: 0, fadeOut: 0.1 } }
  const b = { ...c, id: 'b', comp: 'a', start: 5.8, len: 5, mix: { db: 0, fadeIn: 0.1, fadeOut: 0 } }
  const [second, first] = timedClips([b, a], 2)
  close(first.start + first.len - second.start, 0.4)
  close(second.start, 9.6)
  const song = project()
  const section = (id) => ({ id, name: id, color: 1, bars: 1, lyrics: '', chords: '' })
  const parts = [section('a'), section('b'), section('c')]
  const result = arrange({ ...song, sections: parts }, [parts[1], parts[0], parts[2]], true)
  for (const p of result.tracks[0].clips)
    close(mixAt(p, 0.1, 120), mixAt(c, (p.offset - c.offset) / 2 + 0.1, 120))
})
test('Ersättning bevarar tidigare tagning i kompet även när den inte är vald som A eller B', () => {
  const rendered = { ...c.sound, file: 'user-rendered', category: 'Egen sång', seconds: 1 }
  const old = { ...c, start: c.start + 0.4, takeLead: 0.2, comp: 'fras' }
  const next = replaceRecording(old, rendered, 120)
  const ordinary = replaceRecording(
    { ...c, id: 'plain', sound: { ...c.sound, category: 'Eget ljud' } },
    rendered,
    120,
  )
  const p = project([next])
  p.tracks.push(track(5, [ordinary]))
  assert.equal(next.sound.category, 'Tagning')
  assert.equal(next.sound.file, rendered.file)
  assert.equal(next.id, old.id)
  assert.equal(next.comp, old.comp)
  assert.deepEqual(next.mix, old.mix)
  assert.equal(next.offset, 0)
  assert.equal(next.len, 2)
  assert.equal(ordinary.sound.category, 'Egen sång')
  assert.equal(ordinary.takeLead, undefined)
  assert.deepEqual(
    backing(p, c.start, []).tracks.map((t) => t.clips.length),
    [0, 1],
  )
  assert.deepEqual(
    backing(p, c.start + 1, []).tracks.map((t) => t.clips.length),
    [1, 1],
  )
})
test('Ny tagning läser inte tystade källor och ändrar aldrig spåren', () => {
  const p = project()
  const other = { ...c, id: 'other', start: 3 }
  const rest = { ...c, id: 'rest', start: 7 }
  p.tracks.push(track(5, [other]), track(5, [rest]))
  p.tracks[0].solo = true
  p.groups = [{ tracks: [p.tracks[0].id, p.tracks[1].id], solo: true }]
  const delayed = { ...c, start: c.start + 0.4, takeLead: 0.2 }
  close(takeStart(delayed, p.bpm), c.start)
  p.tracks[0].clips = [delayed]
  const monitor = backing(p, c.start, [other])
  assert.equal(monitor.tracks[0].solo, false)
  assert.equal(monitor.groups[0].solo, false)
  assert.equal(p.tracks[0].solo, true)
  assert.equal(p.groups[0].solo, true)
  assert.deepEqual(
    monitor.tracks.map((t) => t.clips.length),
    [0, 0, 1],
  )
  assert.deepEqual(
    p.tracks.map((t) => t.clips.length),
    [1, 1, 1],
  )
  assert(p.tracks.every((t) => !t.mute))
  assert.equal(monitor.tracks[2], p.tracks[2])
})
const header = async (blob) =>
  JSON.parse(
    await blob.slice(8, 8 + new DataView(await blob.slice(0, 8).arrayBuffer()).getUint32(4, true)).text(),
  )
test('Filomslag skyddar mot äldre läsare, oförändrade låtar har version 1', async () => {
  for (const item of [original, c, { ...original, comp: 'spår' }]) {
    const p = project([item])
    const blob = await archive(p)
    const h = await header(blob)
    assert.equal(h.song.version, item === original ? 1 : 2)
    const restored = await openArchive(blob)
    assert.equal(restored.version, 1)
    assert.deepEqual(restored.tracks, p.tracks)
    assert.deepEqual(await restored.assets[file].arrayBuffer(), await asset.arrayBuffer())
  }
})
test('Samma strikta kontroll av nivå och tagning lokalt och i fil, även när ljud delas', async () => {
  const own = await archive(project())
  for (const bad of [
    { mix: null },
    { mix: { ...c.mix, db: 13 } },
    { mix: { ...c.mix, left: -1 } },
    { comp: 5 },
    { comp: '' },
  ]) {
    const p = project([{ ...c, ...bad }])
    assert.throws(() => checkLimits(p))
    assert.throws(() => normalizeStored(p))
    await assert.rejects(archive(p))
    const h = await header(own)
    h.sharedSounds = true
    h.song.tracks[0].clips.push({ ...c, id: 'two', sound: 0, ...bad })
    const bytes = Buffer.from(JSON.stringify(h)),
      intro = Buffer.from('NAJ1....')
    intro.writeUInt32LE(bytes.length, 4)
    await assert.rejects(openArchive(new Blob([intro, bytes, asset])), /ogiltig/)
  }
})

if (process.env.NAJAD_COMPARE_0202 === '1')
  test('0.20.2 läser vanlig låt och ger uppdateringsbesked för klippmix', async () => {
    const old = await server.ssrLoadModule('/checks/src-0202/src/storage.ts')
    const restored = await old.openArchive(await archive(project([original])))
    assert.deepEqual(
      restored.tracks,
      project([original]).tracks.map((t) => ({ ...t, id: restored.tracks[0].id })),
    )
    for (const edited of [c, { ...c, mix: undefined, comp: 't' }]) {
      await assert.rejects(old.openArchive(await archive(project([edited]))), /Uppdatera/)
    }
  })
