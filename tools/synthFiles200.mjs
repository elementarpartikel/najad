import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'
import { waitUntil } from './waitUntil.mjs'

// Two real tabs with only the storage modules and hook. No test interfaces in the application.
const port = 47202
const url = 'http://127.0.0.1:' + port + '/'
const key = 'profile:synth:1'
const entry = `
  import { createElement } from 'react'
  import { createRoot } from 'react-dom/client'
  import { useSynthFavorites, maxSynthFavorites } from '/src/synthFavorites.ts'
  import { synthVoice, synthPresets } from '/src/synth.ts'
  import { fresh, clip, track } from '/src/music.ts'
  import * as storage from '/src/storage.ts'
  const patch = synthPresets[0].patch
  const sound = { name:'Syntprov', category:'Bas', kind:1, notes:[[1,60,2,0.8]], beats:4, voice:synthVoice, synth:patch }
  const song = { ...fresh(), title:'Syntprov', tracks:[track(1,[clip(sound,0,100)])] }
  const plain = { ...fresh(true), title:'Vanlig låt' }
  Object.assign(window, { storage, song, plain, patch, maxSynthFavorites })
  function Test() { window.list = useSynthFavorites(); return null }
  createRoot(document.body).render(createElement(Test))
`
const { output } = await build({
  configFile: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'test',
      resolveId: (id) => (id === 'test' ? id : null),
      load: (id) => (id === 'test' ? entry : null),
    },
  ],
  build: {
    write: false,
    outDir: 'checks/lagring200',
    copyPublicDir: false,
    rollupOptions: { input: 'test', output: { format: 'iife', inlineDynamicImports: true } },
  },
})
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
let server
try {
  const context = await browser.newContext()
  await context.route(url, (route) => route.fulfill({ contentType: 'text/html', body: '<body></body>' }))
  async function tab() {
    const page = await context.newPage()
    page.on('pageerror', (err) => errors.push(err))
    await page.goto(url)
    await page.addScriptTag({ content: output[0].code })
    await waitUntil(page, () => !!window.list)
    return page
  }
  const a = await tab()
  const b = await tab()
  const add = (page, name) => page.evaluate((name) => list.add(name, patch), name)
  const count = (page, n) => waitUntil(page, (n) => list.favorites.length === n, n)
  const read = () => a.evaluate(() => storage.synthLibrary.read())
  await a.evaluate(async () => {
    await storage.save(song, 'test')
    await storage.remember(song, 'test', 'Före ändringar')
  })
  const saved = () =>
    a.evaluate(async () => [
      await storage.localSong('test'),
      await storage.readVersion('test', (await storage.versions('test'))[0]),
      await (await storage.archive(song)).text(),
    ])
  const before = await saved()
  await assert.rejects(
    a.evaluate(async () => {
      const damaged = structuredClone(song)
      damaged.tracks[0].clips[0].sound.synth.version = 2
      await storage.save(damaged, 'test')
    }),
    /syntklang/,
  )
  assert.deepEqual(await saved(), before)
  assert.deepEqual(await Promise.all([add(a, 'Röd'), add(b, 'Blå')]), ['', ''])
  await count(a, 2)
  await count(b, 2)
  assert.match(await add(a, ' rÖD '), /används/)
  assert.match(await add(b, ' '), /namn/)
  assert.match(await add(b, 'x'.repeat(41)), /namn/)
  const first = await a.evaluate(() => list.favorites[0])
  assert.equal(await b.evaluate((f) => list.rename(f, 'Grön'), first), '')
  await waitUntil(a, () => list.favorites[0].name === 'Grön')
  assert.match(await a.evaluate((f) => list.remove(f), first), /annan flik/)
  assert.equal(await a.evaluate(() => list.remove(list.favorites[0])), '')
  await count(b, 1)
  assert.deepEqual(await saved(), before)
  const limit = await a.evaluate(() => maxSynthFavorites)
  for (let i = 1; i < limit; i++) assert.equal(await add(a, 'Plats ' + i), '')
  assert.match(await add(b, 'Extra'), /högst/)
  const c = await tab()
  await count(c, limit)
  const full = await read()
  await b.evaluate((key) => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (data, id) {
      if (id === key) throw Error('kvot')
      return put.call(this, data, id)
    }
  }, key)
  await count(b, limit)
  assert.match(await b.evaluate(() => list.remove(list.favorites[0])), /Kunde inte spara/)
  assert.deepEqual(await read(), full)
  await a.evaluate(async () => {
    await storage.save(plain, 'delete', false)
    await storage.removeLocal('delete', 'test')
  })
  assert.deepEqual(await read(), full)
  for (const raw of [
    [{}],
    [...full, first],
    [first, first],
    [{ ...first, patch: { ...first.patch, version: 2 } }],
  ]) {
    await a.evaluate((data) => storage.synthLibrary.edit(() => data), raw)
    assert.match(await add(c, 'Felprov'), /läsa/)
    await waitUntil(c, () => !!list.error && !list.favorites.length)
    assert.deepEqual(await read(), raw)
    assert.deepEqual(await saved(), before)
  }
  await a.evaluate((first) => storage.synthLibrary.edit(() => [first]), first)
  assert.equal(await c.evaluate(async () => list.remove((await storage.synthLibrary.read())[0])), '')
  await waitUntil(c, () => !list.error && !list.favorites.length)
  assert.equal(await read(), undefined)
  assert.deepEqual(await saved(), before)
  assert.deepEqual(errors, [])
  console.log('Samtidiga ändringar, gräns, skadade data, kvotfel och oförändrad låt, historik och fil OK')

  if (process.argv.includes('--old')) {
    const files = await a.evaluate(async () =>
      Promise.all(
        [plain, song].map(async (s) =>
          Array.from(new Uint8Array(await (await storage.archive(s)).arrayBuffer())),
        ),
      ),
    )
    await context.close()
    server = await preview({
      configFile: false,
      build: { outDir: 'checks/version-0191' },
      preview: { host: '127.0.0.1', port, strictPort: true },
    })
    const page = await browser.newPage()
    page.on('pageerror', (err) => errors.push(err))
    await page.addInitScript(() => {
      window.showOpenFilePicker = async () => [window.source]
    })
    await page.goto(url)
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    await page.evaluate(async (files) => {
      const dir = await navigator.storage.getDirectory()
      window.handles = []
      for (const [i, data] of files.entries()) {
        const handle = await dir.getFileHandle(i + '.najad', { create: true })
        const writer = await handle.createWritable()
        await writer.write(new Uint8Array(data))
        await writer.close()
        handles.push(handle)
      }
      window.source = handles[0]
      window.writes = []
      const writable = FileSystemFileHandle.prototype.createWritable
      FileSystemFileHandle.prototype.createWritable = function (...args) {
        writes.push(this.name)
        return writable.apply(this, args)
      }
    }, files)
    const title = page.locator('button.title b')
    await page.keyboard.press('Control+o')
    await title.getByText('Vanlig låt', { exact: true }).waitFor()
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    await page.evaluate(() => {
      window.source = handles[1]
    })
    await page.keyboard.press('Control+o')
    await page.getByRole('button', { name: 'Öppna', exact: true }).click()
    await page.getByText(/Uppdatera studion/).waitFor()
    assert.equal(await title.innerText(), 'Vanlig låt')
    await page.keyboard.press('Control+s')
    await page.getByText(/Sparat i 0.najad/).waitFor()
    assert.deepEqual(await page.evaluate(() => writes), ['0.najad'])
    assert.deepEqual(
      await page.evaluate(async () =>
        Array.from(new Uint8Array(await (await source.getFile()).arrayBuffer())),
      ),
      files[1],
    )
    assert.deepEqual(errors, [])
    console.log('0.19.1 öppnade vanlig låt, begärde uppdatering för synt och sparade till rätt fil OK')
  }
} finally {
  await browser.close()
  await server?.close()
}
