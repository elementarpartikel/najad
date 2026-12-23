import { build } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { waitUntil } from './waitUntil.mjs'

// Two real tabs share IndexedDB and Web Locks. Inject failures only in the
// recording tab, and inspect persisted audio from the other tab.
const { output } = await build({
  configFile: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'mic-storage',
      resolveId: (id) => (id === 'probe' ? id : null),
      load: (id) =>
        id === 'probe'
          ? `import * as mic from '/src/micDraft.ts'
             import * as storage from '/src/storage.ts'
             import { fresh, track, clip } from '/src/music.ts'
             window.api = { ...mic, ...storage, fresh, track, clip }`
          : null,
    },
  ],
  build: {
    write: false,
    copyPublicDir: false,
    outDir: 'checks/fil243',
    rollupOptions: { input: 'probe', output: { format: 'iife', inlineDynamicImports: true } },
  },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext()
  const url = 'http://127.0.0.1:4382/'
  const tab = async () => {
    const page = await ctx.newPage()
    await page.route(url, (route) => route.fulfill({ contentType: 'text/html', body: '<body></body>' }))
    await page.goto(url)
    await page.addScriptTag({ content: output[0].code })
    await page.evaluate(async () => {
      const db = await api.db
      window.keys = () =>
        new Promise((resolve, reject) => {
          const request = db.transaction('session').objectStore('session').getAllKeys()
          request.onsuccess = () => resolve(request.result)
          request.onerror = () => reject(request.error)
        })
    })
    return page
  }
  const a = await tab()
  const b = await tab()
  const rows = () =>
    b.evaluate(async () => {
      const { listMicDrafts, readMicDraft, db } = api
      const list = await listMicDrafts(db)
      return Promise.all(list.map(async (d) => [d.project, await (await readMicDraft(db, d)).text()]))
    })
  await a.evaluate(() => {
    window.abortPut = async (matches, run) => {
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (value, key) {
        const request = put.call(this, value, key)
        if (matches(key)) request.addEventListener('success', () => this.transaction.abort())
        return request
      }
      try {
        return await run()
      } finally {
        IDBObjectStore.prototype.put = put
      }
    }
    window.warnings = 0
    window.draft = api.protectMic(api.db, 'a', 'Sång', () => window.warnings++)
    draft.append(new Blob(['del1']))
  })
  await waitUntil(a, async () => (await keys()).length === 2)
  assert.deepEqual(await rows(), [])
  const warnings = await a.evaluate(async () => {
    await abortPut(
      (key) => Array.isArray(key) && key[0] === 'mic-part',
      async () => {
        draft.append(new Blob(['del2']))
        draft.append(new Blob(['del3']))
        window.full = new Blob(['del1del2del3'])
        await draft.finish(full)
      },
    )
    return window.warnings
  })
  assert.equal(warnings, 1)
  const partial = [['a', 'del1']]
  assert.deepEqual(await rows(), partial)
  console.log('En aktiv tagning är dold. Avbrott i del två ger en varning och bevarar bara första delen.')

  await a.evaluate(async () => {
    const { fresh, track, clip } = api
    const file = 'user-00000000-0000-0000-0000-000000000243'
    const sound = { file, name: 'A', kind: 5, category: 'Tagning', seconds: 1 }
    window.song = { ...fresh(), tracks: [track(5, [clip(sound, 0, 120, 2)])], assets: { [file]: full } }
    await api.save(song, 'a:second', false)
    await api.save({ ...song, tracks: [] }, 'a')
  })
  assert.deepEqual(await rows(), partial)
  const aborted = await a.evaluate(() =>
    abortPut(
      (key) => key === 'info:a',
      () => api.save(song, 'a'),
    ).then(
      () => false,
      () => true,
    ),
  )
  assert.equal(aborted, true)
  assert.deepEqual(await rows(), partial)
  assert.equal(await b.evaluate(async () => (await api.localSong('a')).tracks.length), 0)
  await a.evaluate(() => api.save(song, 'a'))
  assert.deepEqual(await rows(), [])
  assert.equal(
    await b.evaluate(async () => {
      const song = await api.localSong('a')
      return Object.values(song.assets)[0].text()
    }),
    'del1del2del3',
  )
  console.log('Först en lyckad sparning med rätt projekt och inspelning tar bort kopian.')

  await a.evaluate(async () => {
    for (const id of ['a', 'a:second']) {
      const draft = api.protectMic(api.db, id, id, () => {})
      draft.append(new Blob([id]))
      await draft.finish()
    }
    await api.activateProject('a:second')
    await api.removeLocal('a', 'a:second')
  })
  assert.deepEqual(await rows(), [['a:second', 'a:second']])
  const remaining = await b.evaluate(async () => (await keys()).filter((k) => Array.isArray(k)))
  assert.equal(remaining.length, 2)
  assert(remaining.every((key) => key[1] === 'a:second'))
  console.log('Borttagning rensar bara det valda projektets inspelning och ljuddelar.')
} finally {
  await browser.close()
}
