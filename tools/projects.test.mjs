import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
import { waitUntil } from './waitUntil.mjs'

// Exercise the real TypeScript archive codec in memory. Browser tests cover the database.
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const load = (name) => server.ssrLoadModule('/src/' + name)
const { fresh, track, clip, library, tempo } = await load('music.ts')
const { arrange, newSection } = await load('arrange.ts')
const { projectReducer, projectState, fitCycle } = await load('projectState.ts')
const { valueAt } = await load('curves.ts')
const { normalizeStored, checkLimits, safeName, maxAudio } = await load('projectLimits.ts')
globalThis.indexedDB = { open: () => ({}) }
const { archive, openArchive, LargeProject, selectedTracks } = await load('storage.ts')
const { plans, planSong } = await load('plans.ts')
const { grades, gradeOf } = await load('grades.ts')
const roundtrip = async (song) => openArchive(await archive(song))
test('Inbyggda klipp, lektioner och exempel kan sparas och läsas tillbaka', async () => {
  for (const song of [fresh(true), ...plans.map(planSong)]) await roundtrip(song)
  for (const name of [
    'Sista-bussen.najad',
    ...plans.map((p) => 'pilot/' + grades[gradeOf(p.exercise)] + ' - ' + p.title + '.najad'),
  ])
    await roundtrip(await openArchive(new Blob([readFileSync(name)])))
  const { clips, arrangements, presets } = await load('bank.ts')
  const instruments = library.filter((s) => s.notes)
  const combined = [...library, ...clips, ...arrangements, ...presets].filter((s) => s.notes)
  console.log(instruments.length, 'inbyggda ljud med toner', combined.length, 'med upprepningar')
  assert(instruments.length >= 228)
  assert.deepEqual(new Set(combined), new Set(instruments))
  const loops = library.filter((s) => s.file?.match(/\d+ BPM/))
  assert.equal(loops.length, 11)
  for (const sound of loops) assert.equal(sound.bpm, Number(sound.file.match(/(\d+) BPM/)[1]))
  const sounds = [...instruments, ...loops]
  const song = {
    ...fresh(),
    tracks: [
      track(
        0,
        sounds.map((s) => clip(s, 0, 100)),
      ),
    ],
  }
  const out = await roundtrip(song)
  assert.equal(out.tracks[0].clips.length, sounds.length)
})
test('Loopområdet håller för avrundning, oåtkomliga klipp och automation stoppas före lagring', async () => {
  const start = 0.2768
  const end = start + 0.25 - start
  assert(end < 0.25)
  const s = { ...fresh(), cycle: fitCycle({ start: 0, end }) }
  assert.equal((await roundtrip(s)).cycle.end, 0.25)
  assert.throws(() => checkLimits({ ...s, cycle: { start: 0, end } }))
  const t = track(0, [{ ...clip({ file: 'test', seconds: 1 }, 0, 100), offset: 60000 }])
  assert.throws(() => checkLimits(tempo({ ...s, tracks: [t] }, 200)), /förskjutning/)
  const a = newSection(0, 1),
    b = newSection(1, 1)
  const song = {
    ...s,
    sections: [a],
    tracks: [
      {
        ...track(0),
        automation: {
          Volym: {
            points: [
              [0, 0],
              [3.9999, 0],
              [4, 1],
              [99999, 1],
            ],
          },
        },
      },
    ],
  }
  const copy = arrange(song, [a, b], true, { source: a.id, id: b.id })
  assert.throws(() => checkLimits(copy), /automation/)
  const points = copy.tracks[0].automation.Volym.points
  points.at(-1)[1] = 0.25
  const repaired = normalizeStored(copy)
  checkLimits(repaired)
  assert.equal(normalizeStored(repaired), repaired)
  assert.throws(() => checkLimits(copy), /automation/)
  for (const beat of [0, 4, 8, 90000, 99999.9, 100000])
    assert.ok(
      Math.abs(valueAt(points, beat) - valueAt(repaired.tracks[0].automation.Volym.points, beat)) < 1e-12,
    )
  assert.equal(points.find(([x]) => x === 3.9999)[1], 0)
  assert.equal(points.find(([x]) => x === 7.9999)[1], 0)
  copy.tracks[0].automation.Volym.points = [
    [99997, 0.05],
    [100000, 0],
    [100001, 1],
  ]
  const boundary = normalizeStored(copy)
  checkLimits(boundary)
  assert.deepEqual(boundary.tracks[0].automation.Volym.points, [
    [99997, 0.05],
    [100000, 0],
  ])
})
test('Minskning av gamla projekt är tillåten, export och fortsatt tillväxt spärras', async () => {
  const s = { ...fresh(), tracks: Array.from({ length: 130 }, () => track(0)) }
  const smaller = { ...s, tracks: s.tracks.slice(1) }
  checkLimits(smaller, s)
  assert.throws(() => checkLimits(s, smaller))
  await assert.rejects(archive(smaller))
  const old = track(
    0,
    Array.from({ length: 2002 }, (_, i) => clip(library[0], i, 100)),
  )
  const long = { ...fresh(), tracks: [old] }
  checkLimits({ ...long, tracks: [{ ...old, clips: old.clips.slice(1) }] }, long)
  const picked = selectedTracks(long, new Set([old.id]), new Map([[old.id, 1]]))
  assert.equal((await roundtrip(picked)).tracks[0].clips[0].start, 2000)
  const s1 = {
    ...fresh(),
    tracks: [track(6, [clip({ file: 'a', seconds: 1 }, 0, 100)])],
    assets: { a: { size: maxAudio + 2 } },
  }
  const s2 = { ...s1, assets: { a: { size: maxAudio + 1 } } }
  checkLimits(s2, s1)
  assert.throws(() => checkLimits(s1, s2))
  const payload = new TextEncoder().encode(JSON.stringify({ song: s, index: [] }))
  const header = new Uint8Array([78, 65, 74, 49, 0, 0, 0, 0])
  new DataView(header.buffer).setUint32(4, payload.length, true)
  await assert.rejects(openArchive(new Blob([header, payload])), LargeProject)
  assert.equal(safeName('...'), 'Najad')
  assert.equal(safeName(' .Min sång'), 'Min sång')
})
test('Borttaget ljud finns kvar endast i ångrahistoriken, även samplerljud bevaras', () => {
  const sample = new Blob(['sample']),
    recording = new Blob(['take'])
  const s = {
    ...fresh(),
    tracks: [
      track(2, [clip({ sampler: { file: 'a' }, beats: 4 }, 0, 100)]),
      track(6, [clip({ file: 'b', seconds: 1 }, 0, 100)]),
    ],
    assets: { a: sample, b: recording },
  }
  const change = (state, song) => projectReducer(state, { type: 'commit', song, key: '', at: 10 })
  let next = change(projectState(s), { ...s, tracks: s.tracks.slice(0, 1) })
  assert.deepEqual(Object.keys(next.song.assets), ['a'])
  assert.equal(projectReducer(next, { type: 'undo' }).song.assets.b, recording)
  for (let n = 0; n < 41; n++) next = change(next, { ...next.song, title: String(n) })
  assert(next.past.every((p) => !p.assets.b && p.assets.a === sample))
})

test('Sonic Pi, 39 unika filer, två instrument och åtta redigerbara komp', async () => {
  const sonic = library.filter((s) => s.pack === 'Sonic Pi')
  assert.equal(sonic.length, 49)
  assert.equal(new Set(sonic.filter((s) => s.file).map((s) => s.file)).size, 39)
  assert.equal(sonic.filter((s) => s.preset).length, 2)
  assert.equal(sonic.filter((s) => s.notes && !s.preset).length, 8)
  const loop = sonic.find((s) => s.file === 'sonic:loop_tabla')
  assert.equal(loop.beats, 16)
  assert.equal(loop.bpm, 90)
  for (const s of sonic) assert.equal(library.filter((sound) => sound.name === s.name).length, 1)
  const restored = await roundtrip({ ...fresh(), tracks: sonic.map((s) => track(s.kind, [clip(s, 0, 100)])) })
  assert.deepEqual(
    restored.tracks.map((t) => t.clips[0].sound.name),
    sonic.map((s) => s.name),
  )
})
test('Eget ljud i flera trumrader följer urval och historik, felaktig mix och saknat ljud nekas', async () => {
  const id = 'user-' + crypto.randomUUID()
  const original = track(6, [
    clip({ kind: 6, name: 'Klick', category: 'Eget ljud', seconds: 0.2, file: id }, 0, 100),
  ])
  const sound = {
    ...library.find((s) => s.name === 'Kit Tabla'),
    drums: [id, '', '', '', id],
    drumPan: [-1, 0, 0.2, 0, 1],
  }
  const song = (s) => ({
    ...fresh(),
    assets: { [id]: new Blob(['klick']) },
    tracks: [original, track(0, [clip(s, 0, 100)])],
  })
  const all = song(sound)
  const part = selectedTracks(all, new Set([all.tracks[1].id]), new Map())
  assert.equal(await (await roundtrip(part)).assets[id].text(), 'klick')
  const empty = projectReducer(projectState(part), { type: 'commit', song: { ...part, tracks: [] }, at: 100 })
  assert.deepEqual(empty.song.assets, {})
  assert.equal(projectReducer(empty, { type: 'undo' }).song.assets[id], all.assets[id])
  for (const drumPan of [
    [0, 0, 0, 0, 1.1],
    [0, 0, 0, 0],
    [0, '0', 0, 0, 0],
  ]) {
    await assert.rejects(roundtrip(song({ ...sound, drumPan })))
  }
  await assert.rejects(roundtrip({ ...part, assets: {} }))
})

test('MIDI respekterar tysta och dämpade rader, accenter och taktslut', async () => {
  const { midi, timelineNotes } = await load('midiFile.tsx')
  const { parseMidi } = await import('midi-file')
  const kit = library.find((s) => s.name === 'Kit Tabla')
  const make = (notes, levels = [1, 0.25, 1, 1, 0]) =>
    track(0, [clip({ ...kit, beats: 4, notes, drumLevels: levels }, 0, 100)])
  const drum = make([
    [0, 4, 1, 1],
    [2, 1, 1, 1],
    [4, 2, 1],
    [8, 2, 1, 1.4],
    [15.999, 3, 1, 1],
  ])
  const p = { ...fresh(), tracks: [drum] }
  const events = async (t) => {
    const data = parseMidi(new Uint8Array(await midi(p, [t]).arrayBuffer()))
    let tick = 0
    return data.tracks[1].flatMap((e) => {
      tick += e.deltaTime
      return e.type === 'noteOn' ? [[tick, e.noteNumber, e.velocity]] : []
    })
  }
  assert.deepEqual(
    timelineNotes(drum, p, true).map((n) => n[3]),
    [0.25, 1, 1.4, 1],
  )
  assert.deepEqual(await events(drum), [
    [240, 42, 23],
    [480, 39, 91],
    [960, 39, 127],
    [1919, 38, 91],
  ])
  assert.deepEqual(
    await events(
      make([
        [0, 2, 1, 91 / 127],
        [4, 1, 1],
        [8, 2, 1, 0.6],
        [8, 2, 1],
      ]),
    ),
    [
      [0, 39, 91],
      [480, 42, 32],
      [960, 39, 127],
    ],
  )
  assert.throws(() => midi(p, [make([[0, 4, 1]])]), /Inga toner/)
})
test('Swing i alla taktarter följer samma kolumn i rutnät, ljud och MIDI', async () => {
  const { timelineNotes } = await load('midiFile.tsx')
  const { renderPattern, drumColumn } = await load('pattern.ts')
  for (const [meter, steps] of Object.entries({ '4/4': 16, '3/4': 12, '6/8': 12, '2/4': 8, '5/4': 20 })) {
    const sound = {
      kind: 0,
      swing: 1,
      beats: steps / 2,
      notes: [
        [steps - 0.01, 0, 1],
        [2 * steps - 0.01, 0, 1],
      ],
    }
    const t = track(0, [clip(sound, 0, 100)])
    const notes = timelineNotes(t, { ...fresh(), meter }, true)
    const pcm = renderPattern({ sound, bpm: 100, barSteps: steps, signals: [Float32Array.of(1)] })
    assert.equal(drumColumn(steps - 0.01, steps, 2 * steps), steps - 1)
    assert.equal(drumColumn(steps, steps, 2 * steps), steps)
    assert.equal(notes.length, 2)
    for (const [i, target] of [steps + 0.49, 0.49].entries()) {
      assert(Math.abs(notes[i][0] - target) < 1e-8)
      assert(pcm[Math.round(target * 6615)] > 0)
    }
  }
})
test('Ett trimmat eget slag delar ljudfil, bevarar utsnitt och har ett särskiljbart namn', async () => {
  const { personalNames, drumSource } = await load('drumSources.ts')
  const { pads } = await load('music.ts')
  const id = 'user-' + crypto.randomUUID(),
    id2 = 'user-' + crypto.randomUUID()
  const file = (file) => ({
    kind: 6,
    name: 'Inspelning',
    category: 'Eget ljud',
    seconds: 55126 / 44100,
    file,
  })
  const ref = id + '@17640:22050'
  const beat = { ...library.find((s) => s.name === 'Kit Tabla'), drums: [ref, id2, '', '', ''] }
  const source = track(6, [{ ...clip(file(id), 0, 120), offset: 0.8, len: 1 }, clip(file(id2), 1, 120)])
  const drums = track(0, [clip(beat, 0, 120)])
  const song = {
    ...fresh(),
    bpm: 120,
    assets: { [id]: new Blob(['a']), [id2]: new Blob(['b']) },
    tracks: [drums, source],
  }
  assert.equal(personalNames(song, pads).get(ref), 'Inspelning · utsnitt')
  assert.deepEqual([...personalNames(song, pads, true).values()], ['Inspelning', 'Inspelning (2)'])
  const copy = await roundtrip(selectedTracks(song, new Set([drums.id]), new Map()))
  assert.equal(Object.keys(copy.assets).length, 2)
  assert.deepEqual(drumSource(copy.tracks[0].clips[0].sound.drums[0]), {
    file: id,
    start: 17640,
    frames: 22050,
  })
  assert.deepEqual(
    [...personalNames(copy, pads, true).values()],
    ['Kit Tabla · Öppen hi-hat', 'Kit Tabla · Hi-hat'],
  )
  for (const invalid of ['@1:0', '@-1:5', '@30000:30000', '@1:99999', '@2:3:4']) {
    beat.drums[0] = id + invalid
    await assert.rejects(roundtrip(song))
  }
  beat.drums[0] = 'sonic:future'
  await assert.rejects(roundtrip(song), /ljud som saknas/)
})

test('Filproven väntar på ett sant svar även när första svaret är falskt', async () => {
  let times = 0
  const page = { evaluate: (fn, arg) => fn(arg) }
  await waitUntil(page, async (n) => ++times === n, 2)
  assert.equal(times, 2)
  await assert.rejects(waitUntil(page, async () => false, null, { timeout: 20 }), /Tidsgräns/)
})
