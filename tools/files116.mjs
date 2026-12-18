import assert from 'node:assert/strict'
import { waitUntil } from './waitUntil.mjs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old') || process.argv.includes('--older')
const outDir = old
  ? process.argv.includes('--older')
    ? 'checks/version-0114'
    : 'checks/version-0115'
  : process.argv.includes('--local')
    ? 'checks/files116'
    : 'dist'
const port = 4253
const url = 'http://127.0.0.1:' + port + '/'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
const ctx = await browser.newContext({
  viewport: { width: 1366, height: 768 },
})
const errors = []
ctx.on('page', (page) => page.on('pageerror', (e) => errors.push(e.message)))
await ctx.addInitScript(() => {
  window.showSaveFilePicker = async () =>
    (await navigator.storage.getDirectory()).getFileHandle(window.saveName || 'Kopia.najad', { create: true })
  const read = (req) =>
    new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  window.store = async () => {
    const db = await read(indexedDB.open('najad-studio'))
    const tx = db.transaction('session', 'readwrite')
    db.close()
    return tx.objectStore('session')
  }
  window.data = async (key) => read((await window.store()).get(key))
  window.keys = async () => read((await window.store()).getAllKeys())
})
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const saved = (p) => p.getByText('Sparat lokalt', { exact: true }).waitFor()
const title = (p) => p.locator('button.title b').innerText()
async function open(copy = false) {
  const p = await ctx.newPage()
  await p.goto(url)
  if (copy) await p.getByText('Tillfällig flikkopia', { exact: true }).waitFor()
  else await saved(p)
  return p
}
async function history(p) {
  await click(p, 'Arkiv')
  await p.locator('.dropdown').getByText('Versionshistorik', { exact: true }).click()
}
try {
  const a = await open()
  await click(a, 'Lägg till Boom Bap')
  await a.locator('.clip').waitFor()
  await saved(a)
  const original = await a.evaluate(() => window.data('active'))
  const initial = await title(a)
  const b = await open(true)
  await click(b, 'Mina projekt')
  await click(b, 'Nytt projekt')
  await waitUntil(b, async (id) => (await window.data('active')) !== id, original)
  await saved(b)
  const second = await b.evaluate(() => window.data('active'))
  await a.reload()
  console.log(outDir, 'A efter omladdning', await title(a), await a.locator('.clip').count())
  if (!old) {
    await saved(a)
    assert.equal(await title(a), initial)
    assert.equal(await a.locator('.clip').count(), 1)
    await b.reload()
    await saved(b)
    assert.equal(await b.locator('.clip').count(), 0)
    await a.close()
    await click(b, 'Mina projekt')
    b.once('dialog', (d) => d.accept())
    await click(b.locator('article:not(.active)'), 'Radera ' + initial)
    await waitUntil(b, async (id) => !(await window.data('project:' + id)), original)
    await b.keyboard.press('Escape')
    // Simulate a browser-restored tab whose project was deleted while it was closed.
    await b.evaluate((id) => sessionStorage.setItem('najad-tab-project', id), original)
    await b.reload()
    await saved(b)
    assert.equal(await b.evaluate(() => window.data('active')), second)
    assert.equal(
      await b.evaluate(() =>
        window.data('project:' + sessionStorage.getItem('najad-tab-project')).then((s) => s.tracks.length),
      ),
      0,
    )
  } else await a.close()
  let main = b
  if (!old) {
    await b.close()
    // Queue a brief, real Web Lock just ahead of restore, as during tab teardown.
    // The following two competing tabs also exercise a lock that remains held.
    main = await ctx.newPage()
    // Let Chrome release the actual lock before simulating a controlled delay.
    await main.goto(url + 'pilot.html')
    await waitUntil(main,
      async (id) => !(await navigator.locks.query()).held.some((l) => l.name === 'najad-project-' + id),
      second,
    )
    await main.addInitScript(() => {
      if (sessionStorage.getItem('najad-tab-project')) return
      const request = navigator.locks.request.bind(navigator.locks)
      navigator.locks.request = (name, ...args) => {
        if (!name.startsWith('najad-project-')) return request(name, ...args)
        navigator.locks.request = request
        void request(name, () => new Promise((release) => setTimeout(release, 50)))
        return request(name, ...args)
      }
    })
    await main.goto(url)
    await saved(main)
    assert.equal(await main.evaluate(() => sessionStorage.getItem('najad-tab-project')), second)
  }
  assert.equal(await main.evaluate(() => window.data('active')), second)
  for (const manual of [false, true]) {
    const p = await open(true)
    const before = await p.evaluate(() => window.keys())
    const file = manual ? 'Version.najad' : 'Kopia.najad'
    await p.evaluate((file) => (window.saveName = file), file)
    await p.keyboard.press('Control+Shift+s')
    await p.getByText('Sparat i ' + file, { exact: true }).waitFor()
    assert.deepEqual(await p.evaluate(() => window.keys()), before)
    if (manual) {
      await history(p)
      await click(p, 'Spara version')
      await p.locator('.revisionList').getByText('Egen version').waitFor()
      await p.keyboard.press('Escape')
    } else {
      await click(p, 'Lägg till Boom Bap')
      await p.locator('.clip').waitFor()
    }
    await saved(p)
    const id = (await p.evaluate(() => window.keys()))
      .find((k) => k.startsWith('project:') && !before.includes(k))
      .slice(8)
    const linked = () => p.evaluate(async (id) => (await window.data('link:' + id))?.handle.name, id)
    console.log('Koppling', file, await linked())
    assert.equal(await p.evaluate(() => window.data('active')), second)
    if (!old) {
      assert.equal(await linked(), file)
      await p.reload()
      await saved(p)
      assert.match(await title(p), /flikkopia/)
      assert.equal(await p.evaluate(() => window.data('active')), second)
      await click(p, 'Arkiv')
      await p.locator('.linkedFile').getByText(file).waitFor()
      await p.keyboard.press('Escape')
      await p.keyboard.press('Control+s')
      await click(p, 'Skriv över')
      await p.getByText('Sparat i ' + file, { exact: true }).waitFor()
    }
    await p.close()
  }
  // Recreate two older histories after a project was reduced by one track or one clip.
  for (const tracks of [true, false]) {
    await main.evaluate(
      async ({ id, tracks }) => {
        const { assets, ...song } = await window.data('project:' + id)
        const sound = {
          name: 'Ton',
          kind: 2,
          category: 'Piano',
          beats: 4,
          notes: [[0, 60, 1]],
        }
        song.tracks = Array.from({ length: tracks ? 130 : 1 }, (_, i) => ({
          id: 't' + i,
          name: 'Piano ' + i,
          kind: 2,
          volume: 0.8,
          pan: 0,
          mute: false,
          solo: false,
          clips: Array.from({ length: tracks ? 1 : 2005 }, (_, j) => ({
            id: 'c' + i + '-' + j,
            sound,
            start: j,
            len: 1,
            offset: 0,
          })),
        }))
        const store = await window.store()
        const prefix = 'versions:' + id + ':'
        store.put(song, prefix + 'state:old')
        store.put(
          [
            {
              key: 'old',
              label: 'Äldre',
              title: song.title,
              time: Date.now(),
              tracks: song.tracks.length,
              clips: tracks ? 130 : 2005,
              bpm: song.bpm,
              files: {},
            },
          ],
          prefix + 'list',
        )
        if (tracks) song.tracks.pop()
        else song.tracks[0].clips.pop()
        store.put({ ...song, assets }, 'project:' + id)
      },
      { id: second, tracks },
    )
    await main.reload()
    await click(main, 'Avbryt')
    await saved(main)
    if (!old && tracks) {
      await click(main, 'Mina projekt')
      const before = await main.evaluate(() => window.keys())
      await main.locator('article.active button[aria-label^="Kopiera "]').click()
      await main.getByText(/för stort för att kopieras/).waitFor()
      assert.deepEqual(await main.evaluate(() => window.keys()), before)
      await click(main, 'Stäng')
    }
    const recovery = main.getByRole('dialog', {
      name: 'Öppna en mindre kopia',
    })
    for (const action of old ? ['Återställ'] : ['Återställ', 'Hämta version Äldre', 'Öppna kopia']) {
      await history(main)
      const prompts = []
      main.on('dialog', accept)
      const alert = old && main.waitForEvent('dialog', (d) => d.type() === 'alert')
      await click(main, action)
      if (old) {
        console.log('Återställ', tracks, (await alert).message())
        await main.keyboard.press('Escape')
      } else {
        await recovery.waitFor()
        assert.match(prompts[0], /urval/)
        await recovery.getByLabel('1. Piano 0', { exact: true }).check()
        if (!tracks) await recovery.locator('select').selectOption('1')
        if (action === 'Öppna kopia' && !tracks) {
          await click(main, 'Öppna kopia')
          await main.locator('.clip').first().waitFor()
          await saved(main)
          await main.reload()
          await saved(main)
          assert.equal(await main.locator('.clip').count(), 5)
          assert.match(await title(main), / \(urval\)$/)
          assert.doesNotMatch(await title(main), /återställd/)
        } else await click(main, 'Avbryt')
      }
      main.off('dialog', accept)
      function accept(d) {
        prompts.push(d.message())
        return d.accept()
      }
      const sizes = await main.evaluate(async (id) => {
        const s = await window.data('project:' + id)
        return [s.tracks.length, s.tracks[0].clips.length]
      }, second)
      assert.deepEqual(sizes, tracks ? [129, 1] : [1, 2004])
    }
  }
  assert.deepEqual(errors, [])
  console.log('Klart', outDir)
} finally {
  await ctx.close()
  await browser.close()
  await server.close()
}
