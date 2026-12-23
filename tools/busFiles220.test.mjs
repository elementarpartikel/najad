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
const { archive, openArchive, remember, selectedTracks } = await server.ssrLoadModule('/src/storage.ts')
const { normalizeStored, checkLimits } = await server.ssrLoadModule('/src/projectLimits.ts')
const { fresh, clip, track } = await server.ssrLoadModule('/src/music.ts')
const file = 'user-00000000-0000-0000-0000-000000000022'
const asset = new Blob([new Uint8Array([5, 4, 3])], { type: 'audio/wav' })
const sound = { file, seconds: 2, name: 'Röst', kind: 5, category: 'Tagning' }
const sends = { room: 0, echo: 1 }
const returns = { room: 0.375, echo: 0 }
function project(mixed = false) {
  const c = clip(sound, 0, 120, 4)
  if (mixed) c.mix = { db: -6, fadeIn: 0.1, fadeOut: 0.2 }
  return {
    ...fresh(),
    bpm: 120,
    tracks: [track(5, [c]), track(5, [clip(sound, 4, 120, 4)])],
    assets: { [file]: asset },
  }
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

test('NAJ1 väljer lägsta filversion för låten, även vid bara retur eller sändning', async () => {
  for (const mixed of [false, true]) {
    for (const mode of ['utan', 'retur', 'spår', 'båda']) {
      const p = project(mixed)
      if (mode === 'retur' || mode === 'båda') p.returns = returns
      if (mode === 'spår' || mode === 'båda') p.tracks[1].sends = sends
      const blob = await archive(p)
      const h = await header(blob)
      const version = mode !== 'utan' ? 3 : mixed ? 2 : 1
      assert.equal(h.song.version, version)
      assert.equal(normalizeStored(p), p)
      const restored = await openArchive(blob)
      assert.equal(restored.version, 1)
      assert.deepEqual(restored.tracks, p.tracks)
      assert.deepEqual(restored.returns, p.returns)
      assert.deepEqual(await restored.assets[file].arrayBuffer(), await asset.arrayBuffer())
      for (const other of [1, 2, 3, 4].filter((v) => v !== version)) {
        h.song.version = other
        await assert.rejects(openArchive(forged(h)), /Ogiltigt projekt/)
      }
    }
  }
})

test('Två spår med gemensamt ljud behåller varsin sändning och urvalet behåller returen', async () => {
  const p = project(true)
  p.returns = returns
  p.tracks[0].sends = { room: 1, echo: 0 }
  p.tracks[1].sends = sends
  const h = await header(await archive(p))
  h.sharedSounds = true
  h.song.tracks[1].clips[0].sound = 0
  const restored = await openArchive(forged(h))
  const [a, b] = restored.tracks
  assert.equal(a.clips[0].sound, b.clips[0].sound)
  assert.deepEqual(restored.tracks, p.tracks)
  const subset = selectedTracks(restored, new Set([b.id]), new Map())
  assert.deepEqual(subset.tracks, [p.tracks[1]])
  assert.deepEqual(subset.returns, returns)
  h.song.tracks[1].sends.room = -1
  await assert.rejects(openArchive(forged(h)), /rumsklang/)
})

test('Samma strikta intervall och båda nivåerna krävs i fil, lokal låt och historik', async () => {
  const h = await header(await archive(project()))
  const bad = [null, [], false, 1, {}, { room: 0 }, { echo: 0 }, { ...returns, extra: true }]
  for (const key of ['room', 'echo'])
    for (const value of [-Number.EPSILON, 1 + Number.EPSILON, NaN, Infinity, '0', false, null])
      bad.push({ ...returns, [key]: value })
  for (const field of ['returns', 'sends']) {
    for (const levels of bad) {
      const p = project()
      const owner = field === 'returns' ? p : p.tracks[1]
      owner[field] = levels
      assert.throws(() => normalizeStored(p), /rumsklang/)
      assert.throws(() => checkLimits(p), /rumsklang/)
      await assert.rejects(archive(p), /rumsklang/)
      await assert.rejects(remember(p, 'test', 'Ogiltig'), /rumsklang/)
      const { assets, ...song } = p
      await assert.rejects(openArchive(forged({ ...h, song: { ...song, version: 3 } })), /rumsklang/)
    }
  }
})

test('Äldre omslag med bussar kräver äldre app, giltiga nivåer och rätt klippformat', async () => {
  for (const mixed of [false, true]) {
    const p = project(mixed)
    const h = await header(await archive(p))
    h.song.returns = returns
    h.song.tracks[0].sends = sends
    for (const appVersion of [undefined, 'okänd', '0.22.0', '0.23.0', '1.0.0'])
      await assert.rejects(openArchive(forged({ ...h, appVersion })), /Ogiltigt projekt|Uppdatera/)
    h.appVersion = '0.21.1'
    assert.deepEqual((await openArchive(forged(h))).returns, returns)
    h.song.version = mixed ? 1 : 2
    await assert.rejects(openArchive(forged(h)), /Ogiltigt projekt/)
    h.song.version = mixed ? 2 : 1
    h.song.tracks[0].sends = { ...sends, extra: 0 }
    await assert.rejects(openArchive(forged(h)), /rumsklang/)
  }
})

if (process.env.NAJAD_COMPARE_0211 === '1') {
  test('0.21.1 läser vanliga låtar och klippmix men kräver uppdatering för bussar', async () => {
    const old = await server.ssrLoadModule('/checks/src-0211/src/storage.ts')
    for (const mixed of [false, true]) {
      const p = project(mixed)
      const before = await old.archive(p)
      const now = await archive(p)
      assert.deepEqual((await header(now)).song, (await header(before)).song)
      assert.deepEqual((await old.openArchive(now)).tracks, p.tracks)
      assert.deepEqual((await openArchive(before)).tracks, p.tracks)
      for (const song of [
        { ...p, returns },
        { ...p, tracks: [{ ...p.tracks[0], sends }] },
      ])
        await assert.rejects(old.openArchive(await archive(song)), /Uppdatera/)
    }
  })

  test('Återgång i samma testprofil via 0.21.1 bevarar lokal mix, versioner och filer', async () => {
    const { chromium } = await import('playwright-core')
    const { output } = await build({
      configFile: false,
      logLevel: 'error',
      plugins: [
        {
          name: 'local-buses',
          resolveId: (id) => (id === 'probe' ? id : null),
          load: (id) =>
            id === 'probe'
              ? `import * as now from '/src/storage.ts'
                 import * as old from '/checks/src-0211/src/storage.ts'
                 window.probe = { now, old }`
              : null,
        },
      ],
      build: {
        write: false,
        copyPublicDir: false,
        outDir: 'checks/lagring220-dist',
        rollupOptions: { input: 'probe', output: { format: 'iife', inlineDynamicImports: true } },
      },
    })
    const browser = await chromium.launch({ channel: 'chrome' })
    try {
      const page = await browser.newPage()
      const url = 'http://127.0.0.1:4262/'
      await page.route(url, (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }))
      await page.goto(url)
      await page.addScriptTag({ content: output[0].code })
      for (const mixed of [false, true]) {
        const p = project(mixed)
        p.returns = returns
        p.tracks[1].sends = sends
        const bytes = [...new Uint8Array(await (await archive(p)).arrayBuffer())]
        const result = await page.evaluate(async (data) => {
          const { now, old } = window.probe
          const song = await now.openArchive(new Blob([new Uint8Array(data)]))
          const id = crypto.randomUUID()
          await now.save(song, id)
          await now.remember(song, id, 'Första')
          const bad = { ...song, returns: { room: 0, echo: NaN } }
          const failed = await Promise.allSettled([now.save(bad, id), now.remember(bad, id, 'Andra')])
          const local = await old.localSong(id)
          const list = await old.versions(id)
          const snapshot = await old.readVersion(id, list[0])
          await old.save({ ...local, title: 'Ändrad' }, id)
          const previous = await old.archive(snapshot)
          const restored = await now.openArchive(previous)
          const current = await now.archive(restored)
          const saved = await now.localSong(id)
          const version = await now.readVersion(id, list[0])
          const bytes = async (blob) => [...new Uint8Array(await blob.arrayBuffer())]
          return {
            previous: await bytes(previous),
            current: await bytes(current),
            errors: failed.map((f) => f.reason?.message),
            count: list.length,
            title: saved.title,
            mixes: [local, snapshot, restored, saved, version].map((s) => [s.returns, s.tracks[1].sends]),
          }
        }, bytes)
        assert.equal(result.count, 1)
        assert.equal(result.title, 'Ändrad')
        for (const message of result.errors) assert.match(message, /rumsklang/)
        for (const mix of result.mixes) assert.deepEqual(mix, [returns, sends])
        const before = await header(new Blob([new Uint8Array(result.previous)]))
        assert.equal(before.appVersion, '0.21.1')
        assert.equal(before.song.version, mixed ? 2 : 1)
        assert.deepEqual(result.current, bytes)
      }
    } finally {
      await browser.close()
    }
  })
}
