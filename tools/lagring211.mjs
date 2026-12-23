import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'
import { waitUntil } from './waitUntil.mjs'

const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0210'
  : process.argv.includes('--isolated')
    ? 'checks/lagring211-dist'
    : 'dist'
const src = old ? '/checks/src-0210/src/' : '/src/'
const port = 4253
const url = 'http://127.0.0.1:' + port + '/'
const { output } = await build({
  configFile: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'storage-probe',
      resolveId: (id) => (id === 'probe' ? id : null),
      load: (id) =>
        id === 'probe'
          ? `
 import * as storage from '${src}storage.ts'
 import * as locks from '${src}projectLock.ts'
 import {fresh,track,clip} from '${src}music.ts'
 Object.assign(window,{storage,locks,fresh,track,clip})
 `
          : null,
    },
  ],
  build: {
    write: false,
    copyPublicDir: false,
    outDir: 'checks/lagring211-dist',
    rollupOptions: { input: 'probe', output: { format: 'iife', inlineDynamicImports: true } },
  },
})
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
try {
  const ctx = await browser.newContext()
  ctx.on('page', (page) => page.on('pageerror', (e) => errors.push(e.message)))
  const b = await ctx.newPage()
  await b.route(url, (route) => route.fulfill({ contentType: 'text/html', body: '<body></body>' }))
  await b.goto(url)
  await b.addScriptTag({ content: output[0].code })
  await b.evaluate(async () => {
    const file = 'user-' + crypto.randomUUID()
    const sound = { kind: 5, category: 'Eget ljud', name: 'Tagning', seconds: 2, file }
    const clips = [0, 1].map((n) => ({
      ...clip(sound, n, 120, 1),
      offset: n,
      comp: 'röst',
      takeLead: 0.03,
      mix: { db: -4 - n, fadeIn: 0.12, fadeOut: 0.24 },
    }))
    const wav = new Uint8Array(44 + 32000)
    const v = new DataView(wav.buffer)
    for (const [offset, label] of [
      [0, 'RIFF'],
      [8, 'WAVEfmt '],
      [36, 'data'],
    ])
      wav.set(new TextEncoder().encode(label), offset)
    for (const [offset, val] of [
      [4, wav.length - 8],
      [16, 16],
      [20, 65537],
      [24, 8000],
      [28, 16000],
      [32, 1048578],
      [40, wav.length - 44],
    ])
      v.setUint32(offset, val, true)
    for (let i = 0; i < 16000; i++) v.setInt16(44 + 2 * i, 5000 * Math.sin(i / 4), true)
    window.song = {
      ...fresh(),
      title: 'Röst',
      bpm: 120,
      tracks: [track(5, clips)],
      assets: { [file]: new Blob([wav], { type: 'audio/wav' }) },
    }
    window.id = crypto.randomUUID()
    await storage.save(fresh(), 'active')
    await locks.lockProject(id)
    await storage.save(song, id, false)
    await storage.remember(song, id, 'Första')
  })
  const a = await ctx.newPage()
  a.on('dialog', (d) => d.accept())
  const button = (name) => a.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  await a.goto(url)
  await a.getByText('Redo offline', { exact: true }).waitFor({ timeout: 60000 })
  await ctx.setOffline(true)
  await a.reload()
  await click('Mina projekt')
  await click('Versioner av Röst')
  await button('Hämta version Första').waitFor()
  await click('Rensa historiken')
  await a.getByText(/öppen i en annan flik/).waitFor()
  await b.evaluate(async () => {
    await storage.remember(song, id, 'Andra')
    await locks.lockProject('other')
  })
  await click('Rensa historiken')
  if (old) await button('Rensa historiken').waitFor({ state: 'hidden' })
  else await button('Hämta version Andra').waitFor()
  const history = await b.evaluate(async () => (await storage.versions(id)).map((v) => v.label))
  console.log(outDir, { history })
  assert.deepEqual(history, old ? [] : ['Andra', 'Första'])
  if (!old) {
    await click('Rensa historiken')
    await button('Rensa historiken').waitFor({ state: 'hidden' })
    assert.deepEqual(await b.evaluate(() => storage.versions(id)), [])
  }
  await a.keyboard.press('Escape')

  // Keep the list of versions unchanged and change just the title used for confirmation.
  await b.evaluate(() => locks.editClosedProject(id, () => storage.remember(song, id, 'Tredje')))
  await click('Mina projekt')
  await click('Versioner av Röst')
  await button('Hämta version Tredje').waitFor()
  await b.evaluate(() =>
    locks.editClosedProject(id, () => storage.save({ ...song, title: 'Annat namn' }, id, false)),
  )
  await click('Rensa historiken')
  if (old) await button('Rensa historiken').waitFor({ state: 'hidden' })
  else await a.getByText(/Projektet har bytt namn/).waitFor()
  assert.equal(await b.evaluate(async () => (await storage.versions(id)).length), old ? 0 : 1)
  await a.keyboard.press('Escape')
  await b.evaluate(() => locks.editClosedProject(id, () => storage.save(song, id, false)))

  // Let the pending project read finish only after closing the dialog.
  await a.evaluate(
    (id) => {
      const get = IDBObjectStore.prototype.get
      IDBObjectStore.prototype.get = function (k) {
        if (k !== 'project:' + id) return get.call(this, k)
        IDBObjectStore.prototype.get = get
        const req = get.call(this, k)
        const delay = {}
        req.onsuccess = () => {
          window.resume = () => {
            delay.result = req.result
            delay.onsuccess()
          }
        }
        return delay
      }
    },
    await b.evaluate(() => id),
  )
  await click('Mina projekt')
  await click('Öppna Röst')
  await a.waitForFunction(() => !!window.resume)
  await a.keyboard.press('Escape')
  await a.locator('dialog').waitFor({ state: 'hidden' })
  await a.evaluate(() => window.resume())
  await waitUntil(
    b,
    async () => !(await navigator.locks.query()).held.some((l) => l.name === 'najad-project-' + id),
  )
  assert.equal(await a.locator('button.title b').innerText(), 'Namnlöst projekt')
  await click('Mina projekt')
  await click('Byt namn på Röst')
  await a.getByLabel('Nytt projektnamn').fill('Min sång')
  await b.evaluate(() =>
    locks.editClosedProject(id, () => storage.save({ ...song, title: 'Sång' }, id, false)),
  )
  await a.getByLabel('Nytt projektnamn').press('Enter')
  const next = old ? 'Min sång' : 'Sång'
  await button('Radera ' + next).waitFor()
  assert.equal(await b.evaluate(async () => (await storage.localSong(id)).title), next)
  await b.evaluate(() =>
    locks.editClosedProject(id, () => storage.save({ ...song, title: 'Ny tagning' }, id, false)),
  )
  await click('Radera ' + next)
  await button('Radera ' + next).waitFor({ state: 'hidden' })
  const rows = await b.evaluate(async () =>
    (await storage.overview()).filter((s) => s.id === id).map((s) => s.title),
  )
  console.log(outDir, { next, rows })
  assert.deepEqual(rows, old ? [] : ['Ny tagning'])
  if (!old) {
    await click('Radera Ny tagning')
    await button('Radera Ny tagning').waitFor({ state: 'hidden' })
  }

  // Keep the restored version independent of the current song, which no longer uses the recording.
  const boundary = await b.evaluate(async () => {
    const file = Object.keys(song.assets)[0]
    const data = new Blob(Array(96).fill(new Blob([new Uint8Array(1024 ** 2)])))
    const large = { ...song, assets: { [file]: data } }
    const key = 'large'
    await storage.save(large, key, false)
    await storage.remember(large, key, 'Hel')
    const trimmed = { ...large, tracks: [track(5, [large.tracks[0].clips[1]])] }
    await storage.remember(trimmed, key, 'Klipp')
    const extra = 'user-' + crypto.randomUUID()
    const other = clip({ ...song.tracks[0].clips[0].sound, file: extra }, 3, 120, 1)
    const mixed = {
      ...trimmed,
      tracks: [...trimmed.tracks, track(5, [other])],
      assets: { [file]: data, [extra]: new Blob(['x']) },
    }
    let exceeded = false
    try {
      await storage.remember(mixed, key, 'Över')
    } catch (e) {
      exceeded = e instanceof RangeError
    }
    await storage.save(fresh(), key, false)
    const db = await new Promise((resolve) => {
      const r = indexedDB.open('najad-studio')
      r.onsuccess = () => resolve(r.result)
    })
    const files = () =>
      new Promise((resolve) => {
        const req = db.transaction('session').objectStore('session').getAllKeys()
        req.onsuccess = () => resolve(req.result.filter((k) => k.startsWith('versions:large:file:')))
      })
    const small = { ...mixed, tracks: [mixed.tracks[1]] }
    // Abort after scheduling eviction and writes to verify rollback of the complete transaction.
    const put = IDBObjectStore.prototype.put
    let aborted = false
    IDBObjectStore.prototype.put = function (value, k) {
      const req = put.call(this, value, k)
      if (k === 'versions:large:list') this.transaction.abort()
      return req
    }
    try {
      await storage.remember(small, key, 'Avbrott')
    } catch {
      aborted = true
    } finally {
      IDBObjectStore.prototype.put = put
    }
    const rows = await storage.versions(key)
    const restored = await storage.readVersion(key, rows[1])
    const shared =
      (await files()).length === 1 &&
      restored.assets[file].size === 96 * 1024 ** 2 &&
      JSON.stringify(restored.tracks) === JSON.stringify(song.tracks) &&
      Object.keys((await storage.localSong(key)).assets).length === 0
    await storage.remember(small, key, 'Kort')
    const evicted =
      JSON.stringify(await files()) === JSON.stringify(['versions:large:file:' + extra]) &&
      (await storage.versions(key)).length === 1
    db.close()
    const copy = await storage.openArchive(await storage.archive(song))
    const actual = new Uint8Array(await copy.assets[file].arrayBuffer())
    const orig = new Uint8Array(await song.assets[file].arrayBuffer())
    const exact =
      actual.length === orig.length &&
      actual.every((v, i) => v === orig[i]) &&
      copy.tracks[0].clips.every((c, i) => c.comp === 'röst' && c.mix.db === -4 - i && c.takeLead === 0.03)
    return { exceeded, aborted, rows: rows.map((r) => r.label), shared, evicted, exact }
  })
  console.log(boundary)
  assert.deepEqual(boundary, {
    exceeded: true,
    aborted: true,
    rows: ['Klipp', 'Hel'],
    shared: true,
    evicted: true,
    exact: true,
  })
  const limited = await browser.newPage()
  await limited.route(url, (route) => route.fulfill({ contentType: 'text/html', body: '<body></body>' }))
  await limited.goto(url)
  const client = await limited.context().newCDPSession(limited)

  await client.send('Storage.overrideQuotaForOrigin', { origin: url, quotaSize: 1024 ** 2 })
  await limited.addScriptTag({ content: output[0].code })
  const quota = await limited.evaluate(async () => {
    await storage.save(fresh(), 'active')
    const file = 'user-' + crypto.randomUUID()
    const track1 = track(5, [
      clip({ file, kind: 5, seconds: 10, name: 'Tagning', category: 'Eget ljud' }, 0, 120, 1),
    ])
    const larger = {
      ...fresh(),
      title: 'Röst',
      tracks: [track1],
      assets: { [file]: new Blob([new Uint8Array(8 * 1024 ** 2)]) },
    }
    let rejected = ''
    try {
      await storage.save(larger, 'active')
    } catch (e) {
      rejected = e.name
    }
    return { rejected, title: (await storage.localSong('active')).title }
  })
  await client.send('Storage.overrideQuotaForOrigin', { origin: url })
  console.log(quota)
  assert.deepEqual(quota, { rejected: 'QuotaExceededError', title: 'Namnlöst projekt' })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
