import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { waitUntil } from './waitUntil.mjs'

// Use actual file handles in Chrome's isolated storage. Emulate only the OS
// picker and launch event. No file on the user's computer is selected.
const server = await preview({ preview: { host: '127.0.0.1', port: 4218, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
const url = 'http://127.0.0.1:4218/'
try {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 650 } })
  await ctx.addInitScript(() => {
    const handle = async (name) =>
      (await navigator.storage.getDirectory()).getFileHandle(name, { create: true })
    window.showSaveFilePicker = async () => handle(window.saveName || 'test.najad')
    window.showOpenFilePicker = async () => [await handle('test.najad')]
    Object.defineProperty(window, 'launchQueue', {
      value: {
        setConsumer(callback) {
          window.launch = async () => callback({ files: [await handle('test.najad')] })
        },
      },
    })
    window.disk = async (name = 'test.najad') => {
      const file = await (await handle(name)).getFile()
      const buf = await file.arrayBuffer()
      const size = new DataView(buf).getUint32(4, true)
      return JSON.parse(new TextDecoder().decode(buf.slice(8, 8 + size))).song
    }
  })
  const errors = []
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  const by = (name, p = page) => p.getByRole('button', { name, exact: true })
  const btn = (name) => by(name).click()
  const ready = (p) => p.getByText('Sparat lokalt', { exact: true }).waitFor()
  const clips = page.locator('.clip')
  const download = async (label) => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText(label, { exact: true }).click(),
    ])
    return fs.readFileSync(await download.path())
  }
  await page.goto(url)
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  const manifest = await page.evaluate(async () => (await fetch('./manifest.webmanifest')).json())
  assert.deepEqual(manifest.file_handlers[0].accept['application/x-najad'], ['.najad'])
  assert.equal(manifest.launch_handler.client_mode, 'focus-existing')
  const stored = () =>
    page.evaluate(async () => {
      const read = (req) =>
        new Promise((resolve, reject) => {
          req.onsuccess = () => resolve(req.result)
          req.onerror = () => reject(req.error)
        })
      const db = await read(indexedDB.open('najad-studio'))
      const s = db.transaction('session').objectStore('session')
      const [active, keys] = await Promise.all([read(s.get('active')), read(s.getAllKeys())])
      db.close()
      return { active, count: keys.filter((k) => k.startsWith('info:')).length }
    })
  await ctx.setOffline(true)
  await page.reload()
  page.setDefaultTimeout(10000)
  await ready(page)
  await btn('Taktart')
  const offset = page.getByLabel(/Extra inspelningskompensation/)
  for (const key of ['s', 'o'])
    assert.equal(
      await offset.evaluate(
        (input, key) =>
          input.dispatchEvent(
            new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true }),
          ),
        key,
      ),
      false,
    )
  await page.getByText('Stäng rutan innan du använder filkommandon.').waitFor()
  await page.getByLabel(/Extra inspelningskompensation/).fill('25')
  await btn('Spara')
  await page.reload()
  await btn('Taktart')
  assert.equal(await page.getByLabel(/Extra inspelningskompensation/).inputValue(), '25')
  await page.keyboard.press('Escape')
  await btn('Lägg till Norrsken · Melodi')
  // Simulate one stalled synthesis, then play the exact same pattern on a real worker.
  await page.evaluate(() => {
    const Worker = window.Worker
    window.Worker = class {
      constructor(url, options) {
        if (!String(url).includes('pattern.worker')) return new Worker(url, options)
        window.Worker = Worker
      }
      postMessage() {
        window.synthesisPending = true
      }
      terminate() {
        window.synthesisStopped = true
      }
    }
  })
  await btn('Spela')
  await page.waitForFunction(() => window.synthesisPending)
  await btn('Stoppa')
  await page.waitForFunction(() => window.synthesisStopped)
  const thread = page.waitForEvent('worker', { predicate: (w) => w.url().includes('pattern.worker') })
  await btn('Spela')
  await thread
  await by('Pausa').waitFor()
  await btn('Stoppa')
  await page.evaluate(() => {
    const picker = window.showSaveFilePicker
    window.showSaveFilePicker = async () => {
      window.showSaveFilePicker = picker
      throw new DOMException('Skolpolicy', 'NotAllowedError')
    }
  })
  const [backup] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Control+s')])
  assert.match(backup.suggestedFilename(), /\.najad$/)
  assert.equal(
    fs
      .readFileSync(await backup.path())
      .subarray(0, 4)
      .toString(),
    'NAJ1',
  )
  await page.keyboard.press('Control+s')
  await page.getByText('Sparat i test.najad', { exact: true }).waitFor()
  assert.equal((await page.evaluate(() => window.disk())).tracks.length, 1)
  await btn('Lägg till Boom Bap')
  await page.keyboard.press('Control+s')
  await page.getByText('Sparar projektfil…', { exact: true }).waitFor({ state: 'hidden' })
  await waitUntil(page, async () => (await window.disk()).tracks.length === 2)
  await page.evaluate(async () => {
    const file = await (await navigator.storage.getDirectory()).getFileHandle('test.najad')
    const stream = await file.createWritable()
    await stream.write('Ändring utanför studion')
    await stream.close()
  })
  await page.keyboard.press('Control+s')
  await page.getByText(/Filen har ändrats på disk/).waitFor()
  assert.equal(
    await page.evaluate(async () =>
      (await (await (await navigator.storage.getDirectory()).getFileHandle('test.najad')).getFile()).text(),
    ),
    'Ändring utanför studion',
  )
  await page.keyboard.press('Control+Shift+s')
  await page.getByText('Sparat i test.najad', { exact: true }).waitFor()
  await ready(page)
  const original = await stored()
  const other = await ctx.newPage()
  other.setDefaultTimeout(10000)
  await other.goto(url)
  await other
    .getByText(/\(flikkopia\)/)
    .first()
    .waitFor({ timeout: 7000 })
  await other.getByText('Tillfällig flikkopia', { exact: true }).waitFor()
  assert.deepEqual(await stored(), original)
  // Opening the locked original must fail before reading its possibly large body.
  await other.evaluate(() => {
    const get = IDBObjectStore.prototype.get
    window.projectReads = []
    IDBObjectStore.prototype.get = function (key) {
      if (String(key).startsWith('project:')) window.projectReads.push(key)
      return get.call(this, key)
    }
  })
  await by('Arkiv', other).click()
  await other.locator('.dropdown').getByText('Mina projekt', { exact: true }).click()
  await other.locator('.projectLink').first().click()
  await other.getByText(/Låten är öppen i en annan flik/).waitFor()
  assert.deepEqual(await other.evaluate(() => window.projectReads), [])
  // Rapid typing used to schedule a snapshot before its project existed.
  await by('Textstudio', other).click()
  await other.getByLabel('Låttext', { exact: true }).pressSequentially('Hej')
  await ready(other)
  assert.equal(await other.getByText(/Versionshistoriken kunde inte sparas/).count(), 0)
  await by('Stäng textstudio', other).click()
  await by('Arkiv', other).click()
  await other.locator('.dropdown').getByText('Versionshistorik', { exact: true }).click()
  await other.locator('.revisionList').getByText('Automatisk version', { exact: true }).waitFor()
  const [snapshot] = await Promise.all([
    other.waitForEvent('download'),
    by('Hämta version Automatisk version', other).click(),
  ])
  const initial = JSON.parse(fs.readFileSync(await snapshot.path()).subarray(8)).song
  assert(!initial.notebook?.lyrics)
  await other.keyboard.press('Escape')
  await by('Ljudbibliotek', other).click()
  await by('Lägg till Night Drive', other).click()
  await ready(other)
  assert.equal(await other.locator('.clip').count(), 3)
  assert.equal(await clips.count(), 2)
  assert.deepEqual(await stored(), { active: original.active, count: original.count + 1 })
  // Discard the result of a late file check after closing either dialog.
  const aborted = []
  other.on('download', (file) => aborted.push(file.suggestedFilename()))
  for (const [tab, label] of [
    ['Versionshistorik', 'Hämta version Automatisk version'],
    ['Mina projekt', 'Hämta .*flikkopia'],
  ]) {
    await by('Arkiv', other).click()
    await other.locator('.dropdown').getByText(tab, { exact: true }).click()
    await other.evaluate(() => {
      window.resumeArchive = undefined
      const read = Blob.prototype.text
      Blob.prototype.text = async function () {
        Blob.prototype.text = read
        await new Promise((resolve) => (window.resumeArchive = resolve))
        return read.call(this)
      }
    })
    await other.getByRole('button', { name: new RegExp(label) }).click()
    await other.waitForFunction(() => !!window.resumeArchive)
    await other.keyboard.press('Escape')
    await other.locator('dialog').waitFor({ state: 'detached' })
    await other.evaluate(() => window.resumeArchive())
    await other.waitForTimeout(150)
  }
  assert.deepEqual(aborted, [])
  const copyId = await other.evaluate(() => sessionStorage.getItem('najad-tab-project'))
  assert(copyId && copyId !== original.active)
  await other.close()
  await page.bringToFront()
  // Chrome can report a closed tab before releasing its Web Lock. Never
  // request deletion while the browser still reports another owner.
  await waitUntil(page,
    async (id) => !(await navigator.locks.query()).held.some((l) => l.name === 'najad-project-' + id),
    copyId,
    { timeout: 30000 },
  )
  await page.reload()
  await ready(page)
  assert.equal(await clips.count(), 2)
  await btn('Arkiv')
  await page.locator('.linkedFile').waitFor()
  await page.locator('.dropdown').getByText('Mina projekt', { exact: true }).click()
  let confirmation
  page.once('dialog', (d) => {
    confirmation = d.message()
    return d.accept()
  })
  const remove = page.getByRole('button', { name: /Radera .*flikkopia/ })
  await remove.click()
  assert.match(confirmation ?? '', /Radera .*flikkopia/)
  try {
    await remove.waitFor({ state: 'detached' })
  } catch (error) {
    console.error(
      'Fel vid borttagning',
      await page.locator('.projects [role=alert]').allTextContents(),
      await stored(),
    )
    throw error
  }
  assert.deepEqual(await stored(), original)
  await btn('Stäng')
  await page.keyboard.press('Control+s')
  await by('Skriv över').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('dialog').waitFor({ state: 'detached' })
  await page.evaluate(() => {
    window.saveName = 'unexpected.najad'
  })
  await page.evaluate(() => window.launch())
  await btn('Spara projektfil')
  await btn('Avbryt')
  await btn('Spara projektfil')
  await by('Skriv över').waitFor()
  await page.evaluate(() => {
    const proto = FileSystemFileHandle.prototype
    const ask = proto.requestPermission
    proto.requestPermission = function (...args) {
      window.writeActivation = navigator.userActivation.isActive
      return ask.apply(this, args)
    }
  })
  await page.waitForTimeout(5500)
  await btn('Skriv över')
  await page.locator('dialog').getByText('Sparat i test.najad', { exact: true }).waitFor()
  assert.equal(await page.evaluate(() => window.writeActivation), true)
  await btn('Öppna')
  await page.getByText('Öppnar…', { exact: true }).waitFor({ state: 'hidden' })
  await ready(page)
  await page.locator('dialog').waitFor({ state: 'detached' })
  await page.keyboard.press('Control+o')
  await btn('Öppna')
  await page.getByText('Öppnar…', { exact: true }).waitFor({ state: 'hidden' })
  await ready(page)
  await page.locator('dialog').waitFor({ state: 'detached' })
  await btn('Arkiv')
  await page.locator('.linkedFile').waitFor()
  await page.keyboard.press('Escape')
  console.log(
    'Offline file handles, external conflict, launch, tab isolation, latency and synthesis worker OK',
  )
  // Finish with a steady tone to ensure the end of the last clip excites the delay.
  const wave = Buffer.alloc(44 + 44100 * 2)
  wave.write('RIFF')
  wave.writeUInt32LE(wave.length - 8, 4)
  wave.write('WAVEfmt ', 8)
  wave.writeUInt32LE(16, 16)
  wave.writeUInt16LE(1, 20)
  wave.writeUInt16LE(1, 22)
  wave.writeUInt32LE(44100, 24)
  wave.writeUInt32LE(88200, 28)
  wave.writeUInt16LE(2, 32)
  wave.writeUInt16LE(16, 34)
  wave.write('data', 36)
  wave.writeUInt32LE(wave.length - 44, 40)
  for (let i = 0; i < 44100; i++)
    wave.writeInt16LE(Math.round(10000 * Math.sin((i * 2 * Math.PI * 440) / 44100)), 44 + 2 * i)
  await btn('Arkiv')
  await btn('Nytt projekt')
  await btn('Skapa nytt')
  await clips.first().waitFor({ state: 'detached' })
  await page
    .locator('input[accept^="audio"]')
    .first()
    .setInputFiles({ name: 'Testton.wav', mimeType: 'audio/wav', buffer: wave })
  await clips.first().waitFor()
  await btn('Effekter för Testton.wav')
  await btn('Lägg till Delay')
  await btn('Exportera')
  const long = await download('WAV · färdig mix')
  await btn('Exportera')
  await page.getByLabel(/Ta med efterklang/).uncheck()
  const exact = await download('WAV · färdig mix')
  assert(Math.abs(exact.length - 44 - 44100 * 4) <= 4)
  assert(long.length > exact.length + 44100)
  assert(long.subarray(exact.length).some((n) => n))
  assert.equal(long.readUInt32LE(40), long.length - 44)
  assert.deepEqual(errors, [])
  console.log('Offline WAV exact length and audible effect tail OK', exact.length, long.length)
  // A transient read failure must allow reserving a new project for a manual version.
  const baseline = await stored()
  const failed = await ctx.newPage()
  failed.setDefaultTimeout(10000)
  await failed.addInitScript(() => {
    const get = IDBObjectStore.prototype.get
    IDBObjectStore.prototype.get = function (key) {
      if (key === 'active') {
        IDBObjectStore.prototype.get = get
        throw new DOMException('Läsfel', 'UnknownError')
      }
      return get.call(this, key)
    }
  })
  await failed.goto(url)
  await failed.getByText('Kunde inte läsa', { exact: true }).waitFor()
  await by('Arkiv', failed).click()
  await failed.locator('.dropdown').getByText('Versionshistorik', { exact: true }).click()
  await by('Spara version', failed).click()
  await failed.locator('.revisionList').getByText('Egen version', { exact: true }).waitFor()
  assert.deepEqual(await stored(), { active: baseline.active, count: baseline.count + 1 })
  await failed.close()
  console.log('Manuell version efter läsfel lämnar det aktiva projektet i fred OK')

  // Closing the history after the version has loaded but before Web Locks
  // answers must also cancel the switch, leaving the original editable.
  await btn('Arkiv')
  await page.locator('.dropdown').getByText('Versionshistorik', { exact: true }).click()
  await btn('Spara version')
  await page.locator('.revisionList').getByText('Egen version', { exact: true }).waitFor()
  const beforeCopy = await stored()
  await page.evaluate(() => {
    const request = navigator.locks.request.bind(navigator.locks)
    navigator.locks.request = async (...args) => {
      navigator.locks.request = request
      await new Promise((resolve) => (window.resumeRequest = resolve))
      await request(...args)
      window.releasedTarget = true
    }
  })
  await by('Öppna kopia').first().click()
  await page.waitForFunction(() => !!window.resumeRequest)
  await page.keyboard.press('Escape')
  await page.locator('dialog').waitFor({ state: 'detached' })
  await page.evaluate(() => window.resumeRequest())
  await page.waitForFunction(() => window.releasedTarget)
  assert.deepEqual(await stored(), beforeCopy)
  await btn('Arkiv')
  await page.locator('.dropdown').getByText('Versionshistorik', { exact: true }).click()
  await by('Öppna kopia').first().click()
  await page.locator('dialog').waitFor({ state: 'detached' })
  await ready(page)
  assert.notEqual((await stored()).active, beforeCopy.active)
  assert.equal((await stored()).count, beforeCopy.count + 1)
  assert.equal(await clips.count(), 1)
  console.log('Avbruten och genomförd versionskopiering med fliklås OK')

  // Another writer may win the lock immediately after close. Its file must
  // never become the trusted baseline for the next save.
  await page.evaluate(() => {
    window.saveName = 'race.najad'
    const close = FileSystemWritableFileStream.prototype.close
    FileSystemWritableFileStream.prototype.close = async function () {
      FileSystemWritableFileStream.prototype.close = close
      await close.call(this)
      const handle = await window.showSaveFilePicker()
      const bytes = new Uint8Array(await (await handle.getFile()).arrayBuffer())
      bytes[bytes.length - 1] ^= 1
      const stream = await handle.createWritable()
      await stream.write(bytes)
      await stream.close()
      window.lastByte = bytes.at(-1)
    }
  })
  await page.keyboard.press('Control+s')
  await page.getByText(/Filen har ändrats på disk/).waitFor()
  await page.evaluate(() => (window.saveName = 'safe.najad'))
  await page.keyboard.press('Control+s')
  await page.getByText('Sparat i safe.najad', { exact: true }).waitFor()
  assert.equal(
    await page.evaluate(async () => {
      const handle = await (await navigator.storage.getDirectory()).getFileHandle('race.najad')
      return new Uint8Array(await (await handle.getFile()).arrayBuffer()).at(-1) === window.lastByte
    }),
    true,
  )

  // Model coarse timestamps on a drive. Change audio only and preserve both
  // the byte count and exposed modification time.
  await page.evaluate(async () => {
    const handle = await window.showSaveFilePicker()
    const file = await handle.getFile()
    const bytes = new Uint8Array(await file.arrayBuffer())
    bytes[bytes.length - 1] ^= 1
    const stream = await handle.createWritable()
    await stream.write(bytes)
    await stream.close()
    const getFile = FileSystemFileHandle.prototype.getFile
    FileSystemFileHandle.prototype.getFile = async function () {
      const latest = await getFile.call(this)
      return Object.defineProperty(latest, 'lastModified', { value: file.lastModified })
    }
  })
  await page.keyboard.press('Control+s')
  await page.getByText(/Filen har ändrats på disk/).waitFor()
  // An explicit Save As may replace the file the user selected. If it
  // changes again during preparation, that later edit must be protected.
  await page.keyboard.press('Control+Shift+s')
  await page.getByText('Sparat i safe.najad', { exact: true }).waitFor()
  await page.evaluate(() => {
    const create = FileSystemFileHandle.prototype.createWritable
    FileSystemFileHandle.prototype.createWritable = async function (options) {
      FileSystemFileHandle.prototype.createWritable = create
      const bytes = new Uint8Array(await (await this.getFile()).arrayBuffer())
      bytes[bytes.length - 1] ^= 1
      const external = await create.call(this)
      await external.write(bytes)
      await external.close()
      window.expectedByte = bytes.at(-1)
      return create.call(this, options)
    }
  })
  await page.keyboard.press('Control+Shift+s')
  await page.getByText(/Filen har ändrats på disk/).waitFor()
  assert.equal(
    await page.evaluate(async () => {
      const file = await (await window.showSaveFilePicker()).getFile()
      return new Uint8Array(await file.arrayBuffer()).at(-1) === window.expectedByte
    }),
    true,
  )
  assert.deepEqual(errors, [])
  console.log('Skydd mot konkurrerande sparning och ljudändring med samma storlek och tid OK')
} finally {
  await browser.close()
  await server.close()
}
