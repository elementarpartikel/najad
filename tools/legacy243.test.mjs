import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { fixture, encode, decode, audio } from './legacy243Fixture.mjs'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
globalThis.indexedDB = { open: () => ({}) }
const { archive, openArchive, LargeProject } = await server.ssrLoadModule('/src/storage.ts')
const { n5Presets } = await server.ssrLoadModule('/src/n5.ts')
const read = (header) => openArchive(new Blob([encode(header)]))

test('Äldre v1-export bevarar toning, tagningsgrupp och förskjutning var för sig och tillsammans', async () => {
  for (const field of ['mix', 'comp', 'takeLead', 'alla', 'utan']) {
    const h = fixture()
    for (const c of h.song.tracks[0].clips)
      for (const key of ['mix', 'comp', 'takeLead']) if (field !== 'alla' && field !== key) delete c[key]
    for (const appVersion of ['0.18.3', '0.19.1', '0.20.2']) {
      const restored = await read({ ...h, appVersion })
      assert.deepEqual(restored.tracks, h.song.tracks)
      assert.equal(restored.version, 1)
      const saved = await archive(restored)
      const { header, sound } = decode(Buffer.from(await saved.arrayBuffer()))
      assert.deepEqual(header.song, { ...h.song, version: field === 'utan' ? 1 : 2 })
      assert.deepEqual(header.index, h.index)
      assert(sound.equals(audio))
      assert.deepEqual((await openArchive(saved)).tracks, h.song.tracks)
    }
  }
})

test('Endast kända äldre skrivare får avvika från lägsta filversion. Filter kräver alltid v5', async () => {
  const h = fixture()
  h.song.returns = { room: 0.1, echo: 0.45 }
  const t = h.song.tracks[0]
  t.instrument = n5Presets[0].patch
  for (const [appVersion, expected] of [
    ['0.18.3', 1],
    ['0.20.2', 1],
    ['0.21.0', 2],
    ['0.22.1', 3],
    ['0.23.0', 4],
  ]) {
    for (const version of [0, 1, 2, 3, 5, 6]) {
      const result = read({ ...h, appVersion, song: { ...h.song, version } })
      if (version === expected) assert.deepEqual((await result).tracks, h.song.tracks)
      else await assert.rejects(result, /Ogiltigt projekt/)
    }
  }
  for (const appVersion of [undefined, 18, 'okänd', '0.018.3', '0.18.4', '0.20.99', '0.24.2', '1.0.0'])
    await assert.rejects(read({ ...h, appVersion }), /Ogiltigt projekt|Uppdatera/)
  const restored = await read(h)
  assert.deepEqual(restored.returns, h.song.returns)
  assert.equal(decode(Buffer.from(await (await archive(restored)).arrayBuffer())).header.song.version, 4)
  t.automation = { Filterfrekvens: { points: [[0, 0.5]], disabled: true } }
  await assert.rejects(read(h), /Ogiltigt projekt/)
  delete t.instrument
  await assert.rejects(read(h), /Ogiltigt projekt/)
})

test('Återexport med delat ljud måste klara ljud-, klipp- och storlekskontrollerna', async () => {
  const h = fixture()
  const [a, b] = h.song.tracks[0].clips
  h.sharedSounds = true
  b.sound = 0
  const [first, second] = (await read(h)).tracks[0].clips
  assert.equal(first.sound, second.sound)
  assert.deepEqual(second.mix, b.mix)
  for (const [change, message] of [
    [{ mix: { ...b.mix, fadeOut: -1 } }, /toningar/],
    [{ comp: '' }, /tagning/],
    [{ takeLead: 0.251 }, /förskjutning/],
    [{ sound: 1 }, /Ogiltigt projekt/],
  ]) {
    const damaged = structuredClone(h)
    Object.assign(damaged.song.tracks[0].clips[1], change)
    await assert.rejects(read(damaged), message)
  }
  const missing = structuredClone(h)
  missing.song.tracks[0].clips[0].sound.file = 'saknas'
  await assert.rejects(read(missing), /ljud som saknas/)
  await assert.rejects(openArchive(new Blob([encode(h).subarray(0, -1)])), /Ogiltigt projekt/)
  h.song.tracks[0].clips = [a, ...Array.from({ length: 2000 }, (_, i) => ({ ...b, id: 'klipp-' + i }))]
  await assert.rejects(read(h), LargeProject)
})
