import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

// Actual NAJ1, IndexedDB and OPFS. The picker only sees synthetic files in an isolated profile.
const port = 4341
const outDir = process.argv.includes('--local') ? 'checks/buildData150/dist' : 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const context = await browser.newContext({ viewport: { width: 1024, height: 650 } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const questions = []
  let accept = false
  page.on('dialog', async (dialog) => {
    questions.push(dialog.message())
    if (accept) await dialog.accept()
    else await dialog.dismiss()
  })
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const title = (name) => page.locator('.title').getByText(name, { exact: true }).waitFor()
  const download = async (label) => {
    const [file] = await Promise.all([page.waitForEvent('download'), click(label)])
    assert.doesNotMatch(file.suggestedFilename(), /B150/)
    const bytes = await readFile(await file.path())
    const header = bytes.subarray(8, 8 + bytes.readUInt32LE(4)).toString()
    assert.doesNotMatch(header, /lesson|B150|testfeedback|testsvar/)
    return JSON.parse(header).song
  }
  await page.addInitScript(() => {
    const handle = async (name) =>
      (await navigator.storage.getDirectory()).getFileHandle(name, { create: true })
    window.handle = handle
    window.showOpenFilePicker = async () => [await handle('B150.najad')]
    window.pickCount = 0
    window.showSaveFilePicker = async ({ suggestedName }) => {
      window.suggested = suggestedName
      window.pickCount++
      return handle('Ny.najad')
    }
    const read = (req) =>
      new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
    window.get = async (key) => {
      const db = await read(indexedDB.open('najad-studio'))
      const value = await read(db.transaction('session').objectStore('session').get(key))
      db.close()
      return value
    }
    window.put = async (entries) => {
      const db = await read(indexedDB.open('najad-studio'))
      const tx = db.transaction('session', 'readwrite')
      for (const [k, v] of Object.entries(entries)) tx.objectStore('session').put(v, k)
      await new Promise((ok, fail) => {
        tx.oncomplete = ok
        tx.onabort = fail
      })
      db.close()
    }
    window.disk = async (name) => {
      const file = await (await handle(name)).getFile()
      const buf = await file.arrayBuffer()
      return JSON.parse(new TextDecoder().decode(buf.slice(8, 8 + new DataView(buf).getUint32(4, true)))).song
    }
  })
  await page.goto('http://127.0.0.1:' + port)
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await saved()
  const old = {
    version: 1,
    title: 'Eko',
    bpm: 105,
    master: 0.8,
    tracks: [],
    notebook: { notes: 'Egen idé', lyrics: 'Vind', chords: 'Am' },
    lesson: { id: 'old', code: 'B150', response: 'testsvar', feedback: 'testfeedback', done: [] },
  }
  const { lesson, ...base } = old
  const clean = { ...base, title: 'Eko (musikkopia)' }
  await page.evaluate(async (song) => {
    const file = await window.handle('B150.najad')
    const payload = new TextEncoder().encode(JSON.stringify({ appVersion: '0.14.1', song, index: [] }))
    const prefix = new Uint8Array([78, 65, 74, 49, 0, 0, 0, 0])
    new DataView(prefix.buffer).setUint32(4, payload.length, true)
    const writer = await file.createWritable()
    await writer.write(new Blob([prefix, payload]))
    await writer.close()
    const info = {
      id: 'old',
      title: song.title,
      changed: Date.now(),
      tracks: 0,
      seconds: 0,
      bpm: 105,
      lanes: [],
      layout: [],
    }
    const state = { ...song, title: 'Äldre version' }
    await window.put({
      'info:old': info,
      'project:old': { ...song, assets: {} },
      'link:old': { handle: file, size: 0, modified: 0 },
      'versions:old:state:v1': state,
      'versions:old:list': [
        {
          key: 'v1',
          time: Date.now(),
          title: song.title,
          label: 'Tidigare B150',
          tracks: 0,
          clips: 0,
          bpm: 105,
          files: {},
        },
      ],
    })
  }, old)
  await Promise.all([page.waitForEvent('dialog'), page.keyboard.press('Control+o')])
  await title('Namnlöst projekt')
  assert.equal(questions.length, 1)
  assert.match(questions[0], /musikkopia/)
  accept = true
  await page.keyboard.press('Control+o')
  await title(clean.title)
  await saved()
  const disk = (name) => page.evaluate((name) => window.disk(name), name)
  const saveAs = async () => {
    await page.locator('.toast').filter({ hasText: 'Sparat i Ny.najad' }).waitFor({ state: 'detached' })
    await page.keyboard.press('Control+s')
    await page.locator('.toast').filter({ hasText: 'Sparat i Ny.najad' }).waitFor()
    assert.doesNotMatch(await page.evaluate(() => window.suggested), /B150/)
    assert.deepEqual(await disk('B150.najad'), old)
  }
  await saveAs()
  assert.deepEqual(await disk('Ny.najad'), clean)
  // Cancelling a second import must keep Ctrl+S associated with the copy.
  accept = false
  await page.keyboard.press('Control+o')
  await Promise.all([page.waitForEvent('dialog'), click('Öppna')])
  await title(clean.title)
  assert.equal(questions.length, 3)
  accept = true
  await click('Byt projektnamn')
  await page.getByLabel('Värde', { exact: true }).fill('Eget namn')
  await click('Spara')
  await saved()
  await saveAs()
  assert.equal(await page.evaluate(() => window.pickCount), 1)
  assert.equal((await disk('Ny.najad')).title, 'Eget namn')
  const active = () => page.evaluate(() => window.get('active'))
  const first = await active()
  await click('Mina projekt')
  assert.deepEqual(await download('Hämta Eko'), clean)
  await click('Kopiera Eko')
  await btn('Öppna ' + clean.title).waitFor()
  await click('Versioner av Eko')
  const version = await download('Hämta version Tidigare B150')
  assert.deepEqual(version, { ...clean, title: 'Äldre version (musikkopia)' })
  await click('Öppna kopia')
  await title(version.title)
  await saved()
  await click('Mina projekt')
  await click('Öppna Eko')
  await title(clean.title)
  await saved()
  assert.notEqual(await active(), first)
  assert.notEqual(await active(), 'old')
  await saveAs()
  assert.equal(await page.evaluate(() => window.pickCount), 2)
  // An old version of an otherwise clean song must never replace it in place.
  const second = await active()
  await page.evaluate(async (id) => {
    await window.put({
      ['versions:' + id + ':state:v1']: await window.get('versions:old:state:v1'),
      ['versions:' + id + ':list']: await window.get('versions:old:list'),
    })
  }, second)
  await click('Visa versionshistorik')
  await click('Återställ')
  await title(version.title)
  await saved()
  assert.notEqual(await active(), second)
  assert.deepEqual(await page.evaluate((id) => window.get('project:' + id), second), { ...clean, assets: {} })
  assert.deepEqual(await page.evaluate(async () => window.get('project:' + (await window.get('active')))), {
    ...version,
    assets: {},
  })
  // Reopen the original as the active project, including its stale file link.
  await page.evaluate(async () => {
    sessionStorage.setItem('najad-tab-project', 'old')
    await window.put({ active: 'old' })
  })
  const other = await page.context().newPage()
  try {
    await other.goto('http://127.0.0.1:' + port + '/licenses.txt')
    await other.evaluate(async () => {
      const { promise, resolve } = Promise.withResolvers()
      navigator.locks.request('najad-project-old', () => {
        resolve()
        return new Promise(() => {})
      })
      await promise
    })
    await page.reload()
    await ready()
    await title(clean.title)
    assert.equal(await active(), 'old')
    await click('Exportera')
    const [downloaded] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const data = await readFile(await downloaded.path())
    assert.deepEqual(JSON.parse(data.subarray(8, 8 + data.readUInt32LE(4))).song, clean)
  } finally {
    await other.close()
  }
  await page.reload()
  await ready()
  await title(clean.title)
  await page.locator('dialog').waitFor({ state: 'detached' })
  await saveAs()
  assert.equal(await page.evaluate(() => window.pickCount), 1)
  assert.deepEqual(await page.evaluate(() => window.get('project:old')), { ...old, assets: {} })
  assert.deepEqual(await page.evaluate(() => window.get('versions:old:state:v1')), {
    ...old,
    title: 'Äldre version',
  })
  assert.deepEqual(await disk('Ny.najad'), clean)
  assert.deepEqual(errors, [])
  console.log('Musikkopia, avbryt, filväljare, Ctrl+S, lokala kopior, versioner och omstart offline OK')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
