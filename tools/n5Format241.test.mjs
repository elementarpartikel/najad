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
const { normalizeStored, checkLimits, IncompatibleProject } = await load('projectLimits')
const { copyTrack, projectState, projectReducer, withTrack } = await load('projectState')
const { arrange, newSection } = await load('arrange')
const { fresh, clip, track } = await load('music')
const { n5Presets } = await load('n5')
const { valueAt } = await load('curves')

function fixture() {
  const sound = { name: 'Svep', category: 'Synth', kind: 3, notes: [[0, 60, 16]], beats: 4 }
  const t = track(3, [clip(sound, 0, 100, 16)])
  t.instrument = n5Presets[3].patch
  t.automation = {
    Filterfrekvens: {
      points: [
        [0, 0],
        [8, 0.5],
        [16, 1],
      ],
    },
    Volym: { points: [[0, 0.8]] },
  }
  return { ...fresh(), sections: [newSection(0, 2), newSection(1, 2)], tracks: [t] }
}
async function header(file) {
  const bytes = new DataView(await file.slice(0, 8).arrayBuffer())
  assert.equal(bytes.getUint32(0), 0x4e414a31)
  return JSON.parse(await file.slice(8, 8 + bytes.getUint32(4, true)).text())
}
function forged(h) {
  const bytes = Buffer.from(JSON.stringify(h))
  const intro = Buffer.from('NAJ1....')
  intro.writeUInt32LE(bytes.length, 4)
  return new Blob([intro, bytes])
}

test('NAJ1 v5 skyddar aktiva, avstängda och vilande filterkurvor, även utan klipp', async () => {
  for (const disabled of [false, true]) {
    for (const dormant of [false, true]) {
      const p = fixture()
      const t = p.tracks[0]
      t.automation.Filterfrekvens.disabled = disabled
      if (disabled) t.clips = []
      if (dormant) delete t.instrument
      const file = await archive(p)
      const h = await header(file)
      assert.equal(h.song.version, 5)
      const restored = await openArchive(file)
      assert.deepEqual(restored, p)
      assert.deepEqual(await (await archive(restored)).arrayBuffer(), await file.arrayBuffer())
      for (const version of [1, 2, 3, 4, 6])
        for (const appVersion of [undefined, '0.21.1', '0.24.0', '0.24.1', '0.25.0'])
          await assert.rejects(openArchive(forged({ ...h, appVersion, song: { ...h.song, version } })))
      delete h.song.tracks[0].automation.Filterfrekvens
      await assert.rejects(openArchive(forged(h)))
      delete t.automation.Filterfrekvens
      assert.equal((await header(await archive(p))).song.version, dormant ? 1 : 4)
    }
  }
})

test('Filterpunkter valideras likadant vid läsning, redigering, historik och export', async () => {
  const p = fixture()
  const h = await header(await archive(p))
  const full = Array.from({ length: 4096 }, (_, i) => [i, 1])
  full.at(-1)[0] = 100000
  p.tracks[0].automation.Filterfrekvens = { points: full }
  assert.deepEqual(await openArchive(await archive(p)), p)
  for (const curve of [
    null,
    false,
    {},
    [],
    { points: [] },
    { points: [[0, 0]], disabled: 0 },
    { points: [[0, 0]], type: 'future' },
    ...[
      null,
      [null],
      [[0]],
      [[0, 1, 2]],
      [[-1, 0]],
      [[NaN, 0]],
      [[0, Infinity]],
      [[100001, 0]],
      [[0, -0.01]],
      [[0, 1.01]],
      [[0, '0.5']],
      [['2', 0]],
      [
        [1, 0],
        [1, 1],
      ],
      [
        [2, 0],
        [1, 1],
      ],
      [...full, [100001, 0]],
    ].map((points) => ({ points })),
  ]) {
    p.tracks[0].automation.Filterfrekvens = h.song.tracks[0].automation.Filterfrekvens = curve
    assert.throws(() => normalizeStored(p), IncompatibleProject)
    assert.throws(() => checkLimits(p), IncompatibleProject)
    await assert.rejects(archive(p), IncompatibleProject)
    await assert.rejects(remember(p, 'test', 'Skadad'), IncompatibleProject)
    await assert.rejects(openArchive(forged(h)), IncompatibleProject)
  }
  for (const invalid of [null, [], { Framtidsreglage: { points: [[0, 1]] } }]) {
    p.tracks[0].automation = invalid
    assert.throws(() => normalizeStored(p), IncompatibleProject)
    await assert.rejects(archive(p), IncompatibleProject)
  }
})

test('Filterrörelsen följer låtdel, ångra, spårkopia, urval och instrumentbyte', async () => {
  const p = fixture()
  const t = p.tracks[0]
  const copy = copyTrack(t)
  copy.automation.Filterfrekvens.points[1][1] = 0
  assert.equal(t.automation.Filterfrekvens.points[1][1], 0.5)
  const selection = selectedTracks({ ...p, tracks: [t, copy] }, new Set([copy.id]), new Map())
  assert.deepEqual((await openArchive(await archive(selection))).tracks, [copy])
  const dormant = withTrack(p, t.id, { instrument: undefined })
  const moved = arrange(dormant, [...p.sections].reverse(), true)
  const points = moved.tracks[0].automation.Filterfrekvens.points
  for (const beat of [0, 4, 7.999, 8, 12, 15.999])
    assert.ok(Math.abs(valueAt(points, beat) - ((beat + 8) % 16) / 16) < 1e-10)
  const state = projectReducer(projectState(dormant), { type: 'commit', song: moved, key: '', at: 1 })
  const undo = projectReducer(state, { type: 'undo' })
  assert.deepEqual(undo.song.tracks[0].automation, t.automation)
  const redo = projectReducer(undo, { type: 'redo' })
  const restored = withTrack(redo.song, t.id, { instrument: t.instrument })
  assert.deepEqual(
    (await openArchive(await archive(restored))).tracks[0].automation.Filterfrekvens.points,
    points,
  )
})

if (process.env.NAJAD_COMPARE_0240 === '1') {
  test('0.24.0 läser fortfarande N-5 utan filterkurva och avvisar v5', async () => {
    const old = await server.ssrLoadModule('/checks/src-0240/src/storage.ts')
    const p = fixture()
    await assert.rejects(old.openArchive(await archive(p)), /Uppdatera/)
    await assert.rejects(old.archive(p))
    delete p.tracks[0].automation.Filterfrekvens
    for (const t of [p.tracks[0], track(1)]) {
      p.tracks = [t]
      const before = await old.archive(p)
      const now = await archive(p)
      assert.deepEqual((await header(now)).song, (await header(before)).song)
      assert.deepEqual(await old.openArchive(now), p)
      assert.deepEqual(await openArchive(before), p)
    }
  })

  test('IndexedDB skyddar låt, historik och projektlås även när ett byte avbryts', async () => {
    const { chromium } = await import('playwright-core')
    const { output } = await build({
      configFile: false,
      logLevel: 'error',
      plugins: [
        {
          name: 'local-filter-probe',
          resolveId: (id) => (id === 'probe' ? id : null),
          load: (id) =>
            id === 'probe'
              ? `
          import * as now from '/src/storage.ts'
          import * as old from '/checks/src-0240/src/storage.ts'
          import { lockProject, editClosedProject } from '/src/projectLock.ts'
          window.probe = { now, old, lockProject, editClosedProject }
        `
              : null,
        },
      ],
      build: {
        write: false,
        copyPublicDir: false,
        outDir: 'checks/n5Format241-memory',
        rollupOptions: { input: 'probe', output: { format: 'iife', inlineDynamicImports: true } },
      },
    })
    const browser = await chromium.launch({ channel: 'chrome' })
    try {
      const page = await browser.newPage()
      const url = 'http://127.0.0.1:4627/'
      await page.route(url, (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }))
      await page.goto(url)
      await page.addScriptTag({ content: output[0].code })
      const p = fixture()
      const result = await page.evaluate(async (song) => {
        const { now, old, lockProject, editClosedProject } = window.probe
        const id = crypto.randomUUID(),
          other = crypto.randomUUID()
        const rejection = async (promise) => {
          try {
            await promise
          } catch (e) {
            return e.message
          }
          throw Error('Väntat avslag uteblev')
        }
        await lockProject(id)
        const normal = structuredClone(song)
        delete normal.tracks[0].automation.Filterfrekvens
        await old.save(normal, id)
        await old.remember(normal, id, 'Före')
        await now.save(song, id)
        await now.remember(song, id, 'Efter')
        const [after, before] = await now.versions(id)
        const blocked = [
          await rejection(old.localSong(id)),
          await rejection(old.readVersion(id, after)),
          await rejection(old.restore()),
        ]
        const bad = structuredClone(song)
        bad.tracks[0].automation.Filterfrekvens.points[1][0] = 0
        const failures = [
          await rejection(now.save(bad, id)),
          await rejection(now.remember(bad, id, 'Skadad')),
        ]
        const dormant = structuredClone(song)
        delete dormant.tracks[0].instrument
        await now.save(dormant, other, false)
        const oldDormant = await old.localSong(other)
        await old.save(oldDormant, other, false)
        const retained = await now.localSong(other)
        const cancelled = await lockProject(other, async () => {
          await now.localSong(other)
          return false
        })
        const db = await new Promise((resolve) => {
          const req = indexedDB.open('najad-studio')
          req.onsuccess = () => resolve(req.result)
        })
        const damage = async (key, edit) =>
          new Promise((resolve, reject) => {
            const tx = db.transaction('session', 'readwrite')
            const store = tx.objectStore('session')
            const req = store.get(key)
            req.onsuccess = () => {
              edit(req.result.tracks[0])
              store.put(req.result, key)
            }
            tx.oncomplete = () => resolve()
            tx.onabort = () => reject(tx.error)
          })
        await now.save(song, other, false)
        await now.remember(song, other, 'Annan låt')
        const [revision] = await now.versions(other)
        await damage('project:' + other, (t) => {
          t.automation.Filterfrekvens.points[0][1] = '0.5'
        })
        await damage('versions:' + other + ':state:' + revision.key, (t) => {
          delete t.automation
        })
        const unreadable = await rejection(
          lockProject(other, async () => {
            await now.localSong(other)
            return true
          }),
        )
        const historic = await rejection(now.readVersion(other, revision))
        const locked = await rejection(editClosedProject(id, async () => {}))
        await editClosedProject(other, async () => {})
        const current = await now.restore()
        const version = await now.readVersion(id, after)
        const previous = await now.readVersion(id, before)
        const imported = await now.openArchive(await now.archive(version))
        const count = (await now.versions(id)).length
        await now.save(normal, id)
        const oldAgain = await old.localSong(id)
        await now.removeLocal(other, id)
        return {
          blocked,
          failures,
          cancelled,
          unreadable,
          historic,
          locked,
          count,
          active: current.id === id,
          remaining: (await now.overview()).length,
          copies: [song, current.song, version, imported],
          previous,
          oldAgain,
          retained,
        }
      }, p)
      assert.equal(result.count, 2)
      assert.equal(result.remaining, 1)
      assert(result.active)
      assert.equal(result.cancelled, false)
      for (const msg of result.blocked) assert.match(msg, /spårinstrument/)
      for (const msg of [...result.failures, result.unreadable]) assert.match(msg, /automationspunkterna/)
      assert.match(result.historic, /Filterrörelsen saknas/)
      assert.match(result.locked, /öppen i en annan flik/)
      for (const copy of result.copies) assert.deepEqual(copy, p)
      const dormant = structuredClone(p)
      delete dormant.tracks[0].instrument
      assert.deepEqual(result.retained, dormant)
      delete p.tracks[0].automation.Filterfrekvens
      assert.deepEqual(result.previous, p)
      assert.deepEqual(result.oldAgain, p)
      const limited = await browser.newPage()
      await limited.route(url, (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }))
      await limited.goto(url)
      const client = await limited.context().newCDPSession(limited)
      await client.send('Storage.overrideQuotaForOrigin', { origin: url, quotaSize: 1024 ** 2 })
      await limited.addScriptTag({ content: output[0].code })
      const original = fixture()
      const quota = await limited.evaluate(async (song) => {
        const { now } = window.probe
        const id = crypto.randomUUID()
        await now.save(song, id)
        await now.remember(song, id, 'Original')
        const larger = structuredClone(song)
        larger.title = 'För stor'
        larger.tracks[0].automation.Filterfrekvens.points[1][1] = 0.25
        const file = 'user-' + crypto.randomUUID()
        larger.assets[file] = new Blob([new Uint8Array(8 * 1024 ** 2)])
        larger.tracks[0].clips[0].sound = {
          file,
          kind: 5,
          seconds: 10,
          name: 'Tagning',
          category: 'Eget ljud',
        }
        const errors = [
          await now.save(larger, id).catch((e) => e.name),
          await now.remember(larger, id, 'Ingen plats').catch((e) => e.name),
        ]
        const versions = await now.versions(id)
        return {
          errors,
          count: versions.length,
          saved: await now.localSong(id),
          history: await now.readVersion(id, versions[0]),
        }
      }, original)
      await client.send('Storage.overrideQuotaForOrigin', { origin: url })
      assert.deepEqual(quota.errors, ['QuotaExceededError', 'QuotaExceededError'])
      assert.equal(quota.count, 1)
      assert.deepEqual(quota.saved, original)
      assert.deepEqual(quota.history, original)
    } finally {
      await browser.close()
    }
  })
}
