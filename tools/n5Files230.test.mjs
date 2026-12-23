import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { build, createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
globalThis.indexedDB = { open: () => ({}) }
const load = (name) => server.ssrLoadModule('/src/' + name + '.ts')
const { archive, openArchive, remember, selectedTracks } = await load('storage')
const { normalizeStored, checkLimits } = await load('projectLimits')
const { copyTrack, projectState, projectReducer, withTrack } = await load('projectState')
const { fresh, clip, track } = await load('music')
const { n5Presets, n5Limits } = await load('n5')
const { synthVoice, synthPresets } = await load('synth')
const warm = n5Presets[0].patch
const file = 'user-00000000-0000-0000-0000-000000000023'
const asset = new Blob([new Uint8Array([2, 3, 0])], { type: 'audio/wav' })
function project(mixed = false, buses = false) {
  const sound = { name: 'Melodi', category: 'Bas', kind: 1, notes: [[1, 60, 2, 0.8]], beats: 4 }
  const drums = { ...sound, kind: 0, notes: [[0, 0, 1]] }
  const synth = { ...sound, voice: synthVoice, synth: synthPresets[0].patch }
  const audio = clip({ name: 'Tagning', category: 'Röst', kind: 5, file, seconds: 2 }, 12, 100, 2)
  if (mixed) audio.mix = { db: -6, fadeIn: 0.1, fadeOut: 0 }
  const t = track(1, [clip(sound, 0, 100), clip(drums, 4, 100), clip(synth, 8, 100), audio])
  if (buses) t.sends = { room: 0.25, echo: 0.55 }
  return { ...fresh(), tracks: [t], assets: { [file]: asset } }
}
async function header(blob) {
  const intro = new DataView(await blob.slice(0, 8).arrayBuffer())
  assert.equal(intro.getUint32(0), 0x4e414a31)
  return JSON.parse(await blob.slice(8, 8 + intro.getUint32(4, true)).text())
}
function forged(h) {
  const bytes = Buffer.from(JSON.stringify(h))
  const intro = Buffer.from('NAJ1....')
  intro.writeUInt32LE(bytes.length, 4)
  return new Blob([intro, bytes, asset])
}

test('Alla N-5-klanger sparas på tomma spår och med olika typer av klipp', async () => {
  for (const { patch } of n5Presets) {
    for (const p of [{ ...fresh(), tracks: [track(3)] }, project()]) {
      p.tracks[0].instrument = patch
      assert.equal(normalizeStored(p), p)
      const blob = await archive(p)
      assert.equal((await header(blob)).song.version, 4)
      const restored = await openArchive(blob)
      assert.equal(restored.version, 1)
      assert.deepEqual(restored.tracks, p.tracks)
      assert.deepEqual(await (await archive(restored)).arrayBuffer(), await blob.arrayBuffer())
    }
  }
})

test('Två spår med samma notklipp kan ändra klang var för sig och ångras', async () => {
  const p = project()
  const a = p.tracks[0]
  a.instrument = warm
  const first = a.clips.at(-1)
  first.comp = 'tagning'
  a.clips.push({ ...clip(first.sound, 14, p.bpm, 1), comp: first.comp, offset: 2 })
  const b = copyTrack(a)
  assert.notEqual(a.id, b.id)
  assert.notEqual(a.instrument, b.instrument)
  assert.notEqual(a.instrument.a, b.instrument.a)
  assert.notEqual(a.instrument.filter, b.instrument.filter)
  assert.ok(b.clips.at(-1).comp)
  assert.notEqual(b.clips.at(-1).comp, first.comp)
  assert.equal(b.clips.at(-2).comp, b.clips.at(-1).comp)
  for (const [i, c] of a.clips.entries()) assert.notEqual(c.id, b.clips[i].id)
  p.tracks.push(b)
  const changed = { ...warm, cutoff: 753, a: { ...warm.a, fine: 11 } }
  const song = withTrack(p, b.id, { instrument: changed })
  const state = projectReducer(projectState(p), { type: 'commit', song, key: '', at: 1 })
  const undo = projectReducer(state, { type: 'undo' })
  assert.deepEqual(
    undo.song.tracks.map((t) => t.instrument),
    [warm, warm],
  )
  const redo = projectReducer(undo, { type: 'redo' })
  const h = await header(await archive(redo.song))
  h.sharedSounds = true
  h.song.tracks[1].clips.forEach((c, i) => {
    c.sound = i
  })
  const restored = await openArchive(forged(h))
  assert.equal(restored.tracks[0].clips[0].sound, restored.tracks[1].clips[0].sound)
  assert.deepEqual(
    restored.tracks.map((t) => t.instrument),
    [warm, changed],
  )
  assert.deepEqual(selectedTracks(restored, new Set([b.id]), new Map()).tracks, [song.tracks[1]])
  assert.deepEqual(await restored.assets[file].arrayBuffer(), await asset.arrayBuffer())
})

test('Ofullständig, okänd eller ogiltig klang stoppas i fil, lokal låt och historik', async () => {
  const p = project()
  const h = await header(await archive(p))
  h.song.version = 4
  const bad = [
    null,
    [],
    false,
    1,
    {},
    { ...warm, extra: 1 },
    { ...warm, id: 'najad.n6' },
    { ...warm, version: 2 },
    { ...warm, lfoTarget: 'pan' },
    { ...warm, cutoff: '500' },
    { ...warm, a: { ...warm.a, octave: 0.5 } },
    { ...warm, b: { ...warm.b, wave: 'noise' } },
    { ...warm, filter: { ...warm.filter, extra: 1 } },
    { ...warm, amp: null },
  ]
  for (const path of ['', 'a', 'b', 'amp', 'filter']) {
    const obj = path ? warm[path] : warm
    for (const key of Object.keys(obj)) {
      const missing = { ...obj }
      delete missing[key]
      const replace = (value) => (path ? { ...warm, [path]: value } : value)
      bad.push(replace(missing))
      if (!Object.hasOwn(n5Limits, key)) continue
      const [min, max] = n5Limits[key]
      for (const n of [min, max]) {
        p.tracks[0].instrument = replace({ ...obj, [key]: n })
        assert.deepEqual((await openArchive(await archive(p))).tracks, p.tracks)
      }
      for (const n of [min - 1, max + 1, NaN, Infinity]) bad.push(replace({ ...obj, [key]: n }))
    }
  }
  for (const instrument of bad) {
    p.tracks[0].instrument = h.song.tracks[0].instrument = instrument
    assert.throws(() => normalizeStored(p), /spårinstrument/)
    assert.throws(() => checkLimits(p), /spårinstrument/)
    await assert.rejects(archive(p), /spårinstrument/)
    await assert.rejects(remember(p, 'test', 'Ogiltig'), /spårinstrument/)
    await assert.rejects(openArchive(forged(h)), /spårinstrument/)
    await assert.rejects(
      openArchive(forged({ ...h, appVersion: '0.22.1', song: { ...h.song, version: 1 } })),
      /spårinstrument/,
    )
  }
})

if (process.env.NAJAD_COMPARE_0221 === '1') {
  test('0.22.1 läser normala filer. Äldre appar kräver uppdatering för N-5', async () => {
    const old = await server.ssrLoadModule('/checks/src-0221/src/storage.ts')
    const earlier = await server.ssrLoadModule('/checks/src-0211/src/storage.ts')
    for (const mixed of [false, true]) {
      for (const buses of [false, true]) {
        const p = project(mixed, buses)
        const before = await old.archive(p)
        const now = await archive(p)
        assert.deepEqual((await header(before)).song, (await header(now)).song)
        assert.deepEqual((await old.openArchive(now)).tracks, p.tracks)
        assert.deepEqual((await openArchive(before)).tracks, p.tracks)
        p.tracks[0].instrument = warm
        const next = await archive(p)
        for (const reader of [old, earlier]) {
          await assert.rejects(reader.openArchive(next), /Uppdatera/)
          const previous = await reader.archive(p)
          assert.equal((await header(previous)).song.version, reader === old && buses ? 3 : mixed ? 2 : 1)
          assert.deepEqual((await openArchive(previous)).tracks, p.tracks)
        }
      }
    }
  })

  test('IndexedDB via 0.22.1 bevarar instrument, historik och fil. Ett misslyckat försök ersätter inget', async () => {
    const { chromium } = await import('playwright-core')
    const { output } = await build({
      configFile: false,
      logLevel: 'error',
      plugins: [
        {
          name: 'local-n5',
          resolveId: (id) => (id === 'probe' ? id : null),
          load: (id) =>
            id === 'probe'
              ? `import * as now from '/src/storage.ts'
             import * as old from '/checks/src-0221/src/storage.ts'
             window.probe = { now, old }`
              : null,
        },
      ],
      build: {
        write: false,
        copyPublicDir: false,
        outDir: 'checks/lagring230-dist',
        rollupOptions: { input: 'probe', output: { format: 'iife', inlineDynamicImports: true } },
      },
    })
    const browser = await chromium.launch({ channel: 'chrome' })
    try {
      const page = await browser.newPage()
      const url = 'http://127.0.0.1:4337/'
      await page.route(url, (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }))
      await page.goto(url)
      await page.addScriptTag({ content: output[0].code })
      const p = project(true, true)
      p.tracks[0].instrument = warm
      const data = [...new Uint8Array(await (await archive(p)).arrayBuffer())]
      const result = await page.evaluate(async (data) => {
        const { now, old } = window.probe
        const song = await now.openArchive(new Blob([new Uint8Array(data)]))
        const id = crypto.randomUUID()
        await now.save(song, id)
        await now.remember(song, id, 'Första')
        const bad = structuredClone(song)
        bad.tracks[0].instrument.version = 2
        const failed = await Promise.allSettled([now.save(bad, id), now.remember(bad, id, 'Ogiltig')])
        const local = await old.localSong(id)
        const list = await old.versions(id)
        const snapshot = await old.readVersion(id, list[0])
        await old.save({ ...local, title: 'Ändrad' }, id)
        const restored = await now.openArchive(await old.archive(snapshot))
        const saved = await now.localSong(id)
        const version = await now.readVersion(id, list[0])
        const reexport = await now.archive(restored)
        return {
          errors: failed.map((f) => f.reason?.message),
          count: list.length,
          title: saved.title,
          tracks: [local, snapshot, restored, saved, version].map((s) => s.tracks),
          bytes: [...new Uint8Array(await reexport.arrayBuffer())],
        }
      }, data)
      assert.equal(result.count, 1)
      assert.equal(result.title, 'Ändrad')
      for (const message of result.errors) assert.match(message, /spårinstrument/)
      for (const tracks of result.tracks) assert.deepEqual(tracks, p.tracks)
      assert.deepEqual(result.bytes, data)
    } finally {
      await browser.close()
    }
  })
}

test('NAJ1 kräver rätt version även vid äldre återexport och när instrumentet tas bort', async () => {
  for (const mixed of [false, true]) {
    for (const buses of [false, true]) {
      const p = project(mixed, buses)
      const normal = buses ? 3 : mixed ? 2 : 1
      const t = p.tracks[0]
      t.instrument = warm
      const h = await header(await archive(p))
      assert.equal(h.song.version, 4)
      for (const appVersion of [undefined, 'okänd', '0.21.1', '0.22.0', '0.22.1', '0.23.0', '1.0.0']) {
        const previous =
          appVersion === '0.21.1' ? (mixed ? 2 : 1) : appVersion?.startsWith('0.22.') ? normal : 4
        for (const version of [1, 2, 3, 5]) {
          const blob = forged({ ...h, appVersion, song: { ...h.song, version } })
          if (version === previous) assert.deepEqual((await openArchive(blob)).tracks, p.tracks)
          else await assert.rejects(openArchive(blob), /Ogiltigt projekt|Uppdatera/)
        }
      }
      const removed = await archive(withTrack(p, t.id, { instrument: undefined }))
      const plain = await header(removed)
      assert.equal(plain.song.version, normal)
      assert(!Object.hasOwn(plain.song.tracks[0], 'instrument'))
      plain.song.version = 4
      await assert.rejects(openArchive(forged(plain)), /Ogiltigt projekt/)
    }
  }
})

test('N-5 sparar förvald nivå och kan återvända via 0.23.1 utan instrument', async () => {
  const song = project()
  const t = song.tracks[0]
  t.instrument = warm
  for (const level of [0, 0.37, 1]) {
    t.instrumentLevel = level
    const saved = await openArchive(await archive(song))
    assert.deepEqual(saved.tracks, song.tracks)
    const previous = structuredClone(saved)
    delete previous.tracks[0].instrument
    const local = normalizeStored(previous)
    assert.equal(previous.tracks[0].instrumentLevel, level)
    assert(!Object.hasOwn(local.tracks[0], 'instrumentLevel'))
    const h = await header(await archive(song))
    delete h.song.tracks[0].instrument
    h.appVersion = '0.23.1'
    h.song.version = 1
    assert.deepEqual((await openArchive(forged(h))).tracks, local.tracks)
  }
  const h = await header(await archive(song))
  for (const value of [-0.01, 1.01, NaN, Infinity, null, false, '0.5', {}]) {
    t.instrumentLevel = value
    h.song.tracks[0].instrumentLevel = value
    assert.throws(() => normalizeStored(song), /instrumentvolym/)
    await assert.rejects(openArchive(forged(h)), /instrumentvolym/)
  }
})
