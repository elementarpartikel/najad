// Schoolwork, audio and file regression tests. No real student data or file handles.
import assert from 'node:assert/strict'
import { waitUntil } from './waitUntil.mjs'
import { writeMidi } from 'midi-file'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFileSync } from 'node:fs'
import { randomUUID as uid } from 'node:crypto'
const port = process.argv.includes('--slow') ? 4227 : 4226,
  url = 'http://127.0.0.1:' + port + '/'
const server = await preview({ preview: { port, host: '127.0.0.1', strictPort: true } })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
const ctx = await browser.newContext({ permissions: ['microphone'], viewport: { width: 1366, height: 768 } })
await ctx.addInitScript(() => {
  window.showSaveFilePicker = async () =>
    (await navigator.storage.getDirectory()).getFileHandle(window.testName || 'A.najad', { create: true })
  window.state = async () => {
    const read = (r) =>
      new Promise((resolve, reject) => {
        r.onsuccess = () => resolve(r.result)
        r.onerror = () => reject(r.error)
      })
    const db = await read(indexedDB.open('najad-studio'))
    const get = (key) => read(db.transaction('session').objectStore('session').get(key))
    const id = await get('active')
    const keys = await read(db.transaction('session').objectStore('session').getAllKeys())
    const song = await get('project:' + id)
    db.close()
    return {
      id,
      title: song?.title,
      tracks: song?.tracks.length,
      clips: song?.tracks.reduce((n, t) => n + t.clips.length, 0),
      keys,
    }
  }
})
const p = await ctx.newPage()
const ready = (page) => page.getByText('Sparat lokalt', { exact: true }).waitFor()
const by = (name, page = p) => page.getByRole('button', { name, exact: true })
const click = (name, page = p) => by(name, page).click()
const input = p.locator('input[accept=".najad"]')
const key = (k) => p.keyboard.press(k)
const state = () => p.evaluate(() => window.state())
if (process.argv.includes('--slow')) {
  const cdp = await ctx.newCDPSession(p)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  p.setDefaultTimeout(90000)
}
const download = async (label = 'Najad-projekt') => {
  await click('Exportera')
  const [f] = await Promise.all([p.waitForEvent('download'), p.getByText(label, { exact: true }).click()])
  return readFileSync(await f.path())
}
const pack = (song, sharedSounds = false) => {
  const body = Buffer.from(JSON.stringify({ song, index: [], appVersion: '0.11.0', sharedSounds }))
  const head = Buffer.from('NAJ1....')
  head.writeUInt32LE(body.length, 4)
  return Buffer.concat([head, body])
}
const make = (n, title = 'Test') => ({
  version: 1,
  title,
  master: 0.8,
  bpm: 100,
  tracks: Array.from({ length: n }, (_, i) => ({
    id: uid(),
    kind: 2,
    name: 'Piano ' + i,
    volume: 0.76,
    pan: 0,
    mute: false,
    solo: false,
    clips: [],
  })),
})
const clip = (notes, beats = 8, kind = 2) => ({
  id: uid(),
  offset: 0,
  start: 0,
  len: beats,
  sound: { name: 'Melodi', category: 'Piano', notes, kind, beats },
})
const open = async (buffer, lesson = false) => {
  await input.setInputFiles({ name: 'Prov.najad', mimeType: 'application/x-najad', buffer })
  await click('Öppna')
  // An assignment replaces the confirmation dialog, sometimes before it detaches.
  if (lesson) {
    await p.getByRole('dialog', { name: 'Lektionsuppgift' }).waitFor()
    await click('Till studion')
  }
  await p.locator('dialog').waitFor({ state: 'detached' })
  await p.locator('.toast').filter({ hasText: 'Öppnar…' }).waitFor({ state: 'hidden' })
  await ready(p)
}

const errors = []
p.on('pageerror', (e) => errors.push(e.message))
const first = p.locator('.clip').first()
const ctrlS = () => key('Control+s')
const local = async (n) => waitUntil(p, async (n) => (await window.state()).tracks === n, n)
const disk = async (name) =>
  p.evaluate(async (name) => {
    const f = await (await (await navigator.storage.getDirectory()).getFileHandle(name)).getFile()
    return JSON.parse(await f.slice(8).text()).song.tracks.length
  }, name)
try {
  await p.goto(url)
  await p.getByText('Redo offline').waitFor({ timeout: 60000 })
  await ctx.setOffline(true)
  await p.reload()
  await ready(p)
  await click('Lägg till Boom Bap')
  await local(1)
  const before = await state()
  const other = await ctx.newPage()
  await other.goto(url)
  await other.getByText('Tillfällig flikkopia', { exact: true }).waitFor()
  await other.evaluate(() => (window.testName = 'Kopia.najad'))
  await other.keyboard.press('Control+s')
  await other.getByText('Sparat i Kopia.najad', { exact: true }).waitFor()
  assert.deepEqual((await state()).keys, before.keys)
  await click('Arkiv', other)
  await other.locator('.dropdown').getByText('Versionshistorik', { exact: true }).click()
  await other.getByLabel('Versionsnamn').fill('Min egen version')
  await click('Spara version', other)
  await other.locator('.revisionList').getByText('Min egen version', { exact: true }).waitFor()
  await other.close()
  const after = await state()
  const copy = after.keys.find((k) => !before.keys.includes(k) && k.startsWith('project:'))?.slice(8)
  assert(copy && after.keys.includes('info:' + copy) && after.keys.includes('versions:' + copy + ':list'))
  assert.equal(after.id, before.id)
  const fromCopy = await ctx.newPage()
  await fromCopy.goto(url)
  await fromCopy.getByText('Tillfällig flikkopia', { exact: true }).waitFor()
  await fromCopy.evaluate(() => {
    window.showOpenFilePicker = async () => [
      await (await navigator.storage.getDirectory()).getFileHandle('Kopia.najad'),
    ]
  })
  await fromCopy.keyboard.press('Control+o')
  await click('Öppna', fromCopy)
  await waitUntil(fromCopy, async (id) => (await window.state()).id !== id, before.id)
  await ready(fromCopy)
  const opened = await state()
  await waitUntil(fromCopy,
    async (id) => (await window.state()).keys.includes('link:' + id),
    opened.id,
    { timeout: 3000 },
  )
  await fromCopy.close()
  console.log('Öppna fil från en tillfällig flikkopia behåller filkopplingen OK')
  await first.focus()
  await key('Escape')
  await key('Space')
  assert.equal(await first.getAttribute('aria-pressed'), 'true')
  await ctrlS()
  await p.getByText('Sparat i A.najad', { exact: true }).waitFor()
  await click('Spela instrument')
  await click('Exempel')
  await p.locator('dialog .take').focus()
  await ctrlS()
  await p.getByText('Stäng rutan innan du använder filkommandon.').waitFor()
  await key('Control+Enter')
  await local(2)
  assert.equal(await disk('A.najad'), 1)
  // Fail only the new association. Old association must not come back.
  await p.evaluate(() => {
    window.testName = 'B.najad'
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, k, ...args) {
      if (String(k).startsWith('link:')) throw new DOMException('Kvot', 'QuotaExceededError')
      return put.call(this, value, k, ...args)
    }
  })
  await key('Control+Shift+s')
  await p.getByText(/kopplad bara i det här fönstret/).waitFor()
  assert.equal(await disk('B.najad'), 2)
  await p.reload()
  await ready(p)
  await p.evaluate(() => (window.testName = 'C.najad'))
  await ctrlS()
  await p.getByText('Sparat i C.najad', { exact: true }).waitFor()
  assert.equal(await disk('A.najad'), 1)
  console.log('Flikkopia, version, tangentbord och fel vid filkoppling OK')
  for (const n of [127, 128]) {
    await open(pack(make(n, 'Spår-' + n)))
    await click('Spela instrument')
    if (n === 127) {
      await click('Exempel')
      await click('Lägg till i låten')
      await first.waitFor()
      await local(128)
    } else {
      await p.getByText(/redan 128 spår/).waitFor()
      assert.equal(await p.locator('dialog').count(), 0)
      await p.evaluate(
        () =>
          (navigator.mediaDevices.getUserMedia = async () => {
            window.micStarted = true
            throw Error()
          }),
      )
      await click('Spela in')
      assert(!(await p.evaluate(() => window.micStarted)))
      assert.equal((await state()).clips, 0)
    }
  }
  await p.reload()
  await ready(p)
  await open(pack(make(0, 'Test')))
  // Finish the previous save before replacing the selected project in the fixture.
  await local(0)
  await waitUntil(p, async () => sessionStorage.getItem('najad-tab-project') === (await window.state()).id)
  // Recreate a local, already saved song from before the track limit.
  const oversized = { ...make(130, 'Gammal lokal låt'), cycle: { start: 0, end: 0.24999999999999994 } }
  await p.evaluate(async (song) => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('najad-studio')
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    await new Promise((resolve, reject) => {
      const tx = db.transaction('session', 'readwrite')
      const store = tx.objectStore('session')
      store.put({ ...song, assets: {} }, 'project:legacy-test')
      store.put('legacy-test', 'active')
      tx.oncomplete = resolve
      tx.onabort = () => reject(tx.error)
    })
    db.close()
    sessionStorage.removeItem('najad-tab-project')
  }, oversized)
  await p.reload()
  const recovery = p.getByRole('dialog', { name: 'Öppna en mindre kopia' })
  await recovery.waitFor()
  await click('Avbryt')
  await ready(p)
  for (const n of [130, 129]) {
    await click('Spårmeny Piano ' + (130 - n))
    await click('Ta bort spår')
    await local(n - 1)
    if (n === 130) {
      await click('Arkiv')
      await click('Öppna en mindre kopia')
      await recovery.waitFor()
      await click('Avbryt')
    }
  }
  const recovered = JSON.parse((await download()).subarray(8)).song
  assert.equal(recovered.tracks.length, 128)
  assert.equal(recovered.cycle.end, 0.25)
  console.log('Äldre lokal låt minskades i två steg, avrundat loopområde gick att exportera')
  await open(pack(make(0, 'Test')))
  // Decoder failure after capturing a take must leave a downloadable recording.
  await p.evaluate(() => {
    BaseAudioContext.prototype.decodeAudioData = async () => {
      throw Error('Test')
    }
  })
  await click('Spela in')
  await by('Avsluta inspelning').waitFor()
  await p.waitForTimeout(1300)
  await click('Avsluta inspelning')
  const [take] = await Promise.all([p.waitForEvent('download'), click('Hämta tagning')])
  assert(readFileSync(await take.path()).length > 0)
  await click('Klar')
  await p.reload()
  await ready(p)
  console.log('Spårgräns och räddad mikrofontagning OK')
  // A 256 MiB + 1 byte legacy project with one independent instrument track.
  // Refer to the same block repeatedly so the fixture needs only 1 MiB of sample data.
  const legacy = make(2, 'Äldre projekt')
  const id = 'user-' + uid()
  legacy.tracks[0].clips = [
    {
      id: uid(),
      start: 0,
      offset: 0,
      len: 4,
      sound: { name: 'Stor', category: 'Ljud', kind: 6, file: id, seconds: 10 },
    },
  ]
  legacy.tracks[1].clips = [clip([[2, 60, 1]])]
  await input.evaluate(
    (el, { song, id }) => {
      const block = new Blob([new Uint8Array(1024 * 1024)])
      const body = new TextEncoder().encode(
        JSON.stringify({ appVersion: '0.11.0', song, index: [[id, 256 * block.size + 1, 'audio/wav']] }),
      )
      const intro = new Uint8Array([78, 65, 74, 49, 0, 0, 0, 0])
      new DataView(intro.buffer).setUint32(4, body.length, true)
      const file = new File([intro, body, ...Array(256).fill(block), 'x'], 'Gammal.najad')
      const drop = new DataTransfer()
      drop.items.add(file)
      el.files = drop.files
      el.dispatchEvent(new Event('change', { bubbles: true }))
    },
    { song: legacy, id },
  )
  const options = p.getByRole('dialog', { name: 'Öppna en mindre kopia' })
  await options.getByRole('checkbox').first().check()
  assert(await by('Öppna kopia').isDisabled())
  await options.getByRole('checkbox').first().uncheck()
  await options.getByRole('checkbox').last().check()
  await click('Öppna kopia')
  await first.waitFor()
  await local(1)
  assert.equal((await state()).title, 'Äldre projekt (urval)')
  console.log('Stort äldre projekt öppnat som urval OK')
  const song = make(1, 'Tonhöjd')
  song.tracks[0].clips = [
    clip([
      [1, 0, 1],
      [2, 127, 1],
      [3, 60, 1],
    ]),
  ]
  await open(pack(song))
  await first.dblclick()
  await p.locator('dialog .take').focus()
  await key('Control+a')
  await key('ArrowRight')
  await click('Spara ändringar')
  const notes = JSON.parse((await download()).subarray(8)).song.tracks[0].clips[0].sound.notes
  assert.deepEqual(
    notes.map((n) => n.slice(0, 2)),
    [
      [2, 0],
      [3, 127],
      [4, 60],
    ],
  )
  // A group at the edge must not lose notes when two positions would coincide.
  const phrase = make(1, 'Tre toner')
  phrase.tracks[0].clips = [
    clip([
      [0, 60, 1],
      [1, 60, 1],
      [2, 60, 1],
    ]),
  ]
  await open(pack(phrase))
  await first.dblclick()
  await p.locator('dialog .take').focus()
  await key('Control+a')
  await key('ArrowLeft')
  assert.equal(await p.locator('.noteBlock').count(), 3)
  await key('ArrowRight')
  await click('Spara ändringar')
  const moved = JSON.parse((await download()).subarray(8)).song.tracks[0].clips[0].sound.notes
  assert.deepEqual(
    moved.map((n) => n[0]),
    [1, 2, 3],
  )
  // Delay validation, close the teacher dialog and switch projects before it returns.
  await click('Lärarverktyg')
  await p.getByLabel('Mål och instruktioner').fill('Repetera')
  await p.getByLabel('Deluppgift 1', { exact: true }).fill('Duplicera')
  await p.evaluate(() => {
    const read = Blob.prototype.text
    Blob.prototype.text = async function () {
      Blob.prototype.text = read
      await new Promise((resolve) => (window.releaseRead = resolve))
      return read.call(this)
    }
  })
  const downloads = []
  const trackDownload = (f) => downloads.push(f.suggestedFilename())
  p.on('download', trackDownload)
  await click('Spara och hämta elevkopia')
  await p.waitForFunction(() => window.releaseRead !== undefined)
  p.once('dialog', (d) => d.accept())
  await key('Escape')
  await p.locator('dialog').waitFor({ state: 'detached' })
  await open(pack({ ...phrase, title: 'Efter byte' }))
  const otherSong = await state()
  await p.evaluate(() => window.releaseRead())
  await p.waitForTimeout(500)
  assert.equal((await state()).title, 'Efter byte')
  assert.equal((await state()).id, otherSong.id)
  assert.deepEqual(downloads, [])
  p.off('download', trackDownload)
  console.log('Gruppflytt och avbruten lärarsparning efter projektbyte OK')
  const score = make(1, 'Paus')
  // Three distinct cases: held from position 3, ending at 4, and written at 4.
  score.tracks[0].clips = [
    clip([
      [3.25, 60, 3],
      [3.9, 62, 0.1],
      [3.9, 64, 3],
    ]),
  ]
  await open(pack(score))
  await click('Noteditor')
  await p.locator('.abcjs-note').first().waitFor()
  const cursor = p.getByLabel('Notposition')
  await cursor.fill('4')
  await click('Paus')
  await p.locator('.abcjs-note').first().click()
  assert.equal(await cursor.inputValue(), '3')
  await click('Spara noter')
  const beforeRest = JSON.parse((await download()).subarray(8)).song.tracks[0].clips[0].sound.notes
  assert.deepEqual(beforeRest, [
    [3.25, 60, 0.75, 1],
    [3.9, 62, 0.1],
  ])
  console.log('Notbild och ton slutar före pausen OK')
  const late = make(1, 'Swing')
  const drum = clip([[15.85, 4, 0.12, 1]], 4, 0)
  drum.sound.swing = 1
  late.tracks[0].kind = 0
  late.tracks[0].clips = [drum]
  await open(pack(late))
  assert((await download('WAV · färdig mix')).subarray(44).some((b) => b))
  console.log('Tonhöjd och sent slag med swing i WAV OK')
  const short = Buffer.from(
    writeMidi({
      header: { format: 0, numTracks: 1, ticksPerBeat: 480 },
      tracks: [
        [
          { type: 'noteOn', channel: 9, velocity: 85, noteNumber: 36, deltaTime: 1902 },
          { type: 'noteOff', channel: 9, velocity: 0, noteNumber: 36, deltaTime: 15 },
          { type: 'endOfTrack', deltaTime: 3 },
        ],
      ],
    }),
  )
  await open(pack(make(0, 'Tom')))
  await click('Arkiv')
  await click('Importera MIDI-fil')
  await p
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'Slag.mid', mimeType: 'audio/midi', buffer: short })
  await click('Öppna som ny låt')
  await first.waitFor()
  const hit = JSON.parse((await download()).subarray(8)).song.tracks[0].clips[0].sound
  assert.equal(hit.beats, 4)
  assert.equal(hit.notes[0][0], 15.85)
  console.log('Kort trumslag på sista steget ger exakt en takt OK')
  const tracks = Array.from({ length: 16 }, (_, i) => [
    { deltaTime: 0, type: 'trackName', text: 'Instrument ' + (i + 1) },
    ...Array.from({ length: 128 }, (_, j) =>
      Array.from({ length: 4 }, (_, k) => ({
        type: 'noteOn',
        deltaTime: k ? 0 : j ? 13 : 1,
        channel: 0,
        noteNumber: 36 + i + 3 * k + (j % 3),
        velocity: 85,
      })).concat(
        Array.from({ length: 4 }, (_, k) => ({
          type: 'noteOff',
          deltaTime: k ? 0 : 107,
          channel: 0,
          noteNumber: 36 + i + 3 * k + (j % 3),
          velocity: 0,
        })),
      ),
    ).flat(),
    { type: 'endOfTrack', deltaTime: 0 },
  ])
  const buffer = Buffer.from(writeMidi({ header: { format: 1, numTracks: 16, ticksPerBeat: 480 }, tracks }))
  console.log('Storlek in MIDI', buffer.length)
  await open(pack(make(0, 'Tom')))
  await click('Arkiv')
  await click('Importera MIDI-fil')
  await p
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'Sommar.mid', mimeType: 'audio/midi', buffer })
  await click('Öppna som ny låt')
  await p.locator('.clip').first().waitFor()
  await click('Lärarverktyg')
  await p.getByLabel('Mål och instruktioner').fill('Repetera')
  await p.getByLabel('Deluppgift 1', { exact: true }).fill('Duplicera')
  await click('Spara uppgift')

  for (let j = 1; j <= 4; j++) {
    await key('Control+a')
    await key('Control+d')
    await p.waitForFunction((count) => document.querySelectorAll('.clip').length === count, 16 * 2 ** j)
  }
  await ready(p)
  const file = await download()
  const header = JSON.parse(file.subarray(8))
  assert.equal(header.sharedSounds, true)
  assert(file.length < 1_000_000)
  await click('Lektionsuppgift')
  const [f] = await Promise.all([p.waitForEvent('download'), click('Hämta elevsvar')])
  const answer = readFileSync(await f.path())
  await click('Till studion')
  await click('Lärarverktyg')
  await click('Elevsvar')
  await p
    .locator('.inbox input')
    .setInputFiles({ name: 'Svar.najad', buffer: answer, mimeType: 'application/x-najad' })
  await p.locator('.inbox details').first().waitFor()
  await click('Stäng')
  const original = (await state()).id
  await open(file, true)
  assert.notEqual((await state()).id, original)
  assert.equal((await state()).clips, 256)
  await p.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const r = indexedDB.open('najad-studio')
      r.onsuccess = () => resolve(r.result)
    })
    const { id } = await window.state()
    const song = await new Promise((resolve) => {
      const r = db
        .transaction('session')
        .objectStore('session')
        .get('project:' + id)
      r.onsuccess = () => resolve(r.result)
    })
    db.close()
    if (!song.tracks.every((t) => t.clips.every((c) => c.sound.notes.length === 512)))
      throw Error('Noter saknas')
  })
  console.log('256 klipp, 131072 toner och elevsvar', answer.length, 'byte offline OK')
  // The same arrangement from 0.11.1 was written uncompressed and exceeded the old 8 MB limit.
  const sounds = []
  for (const t of header.song.tracks)
    for (const c of t.clips) {
      if (typeof c.sound === 'number') c.sound = sounds[c.sound]
      else sounds.push(c.sound)
    }
  const oldFile = pack(header.song)
  assert(oldFile.length > 8000000)
  const prev = (await state()).id
  await open(oldFile, true)
  assert.notEqual((await state()).id, prev)
  assert.equal((await state()).clips, 256)
  console.log('Äldre okomprimerad inlämning över 8 MB öppnad OK')
  const invalid = make(1, 'Trasig referens')
  invalid.tracks[0].clips = [{ ...clip([]), sound: 0 }]
  const savedId = (await state()).id
  await open(pack(invalid, true))
  await p.getByText('Kunde inte öppna filen som ett Najad-projekt.').waitFor()
  assert.equal((await state()).id, savedId)
  // An unreadable, excluded recording should leave the solo mix and total duration intact.
  const solo = make(2, 'Solo')
  solo.tracks[0].clips = [clip([[0, 60, 1]])]
  solo.tracks[0].solo = true
  solo.tracks[1].clips = [
    {
      id: uid(),
      start: 0,
      offset: 0,
      len: 10,
      sound: { name: 'Skadat ljud', category: 'Ljud', kind: 6, file: id, seconds: 6 },
    },
  ]
  const payload = Buffer.from(JSON.stringify({ song: solo, index: [[id, 100, 'audio/wav']] }))
  const head = Buffer.from('NAJ1....')
  head.writeUInt32LE(payload.length, 4)
  await open(Buffer.concat([head, payload, Buffer.alloc(100)]))
  const mix = await download('WAV · färdig mix')
  assert.equal(mix.length, 44 + 6 * 44100 * 4)
  assert(mix.subarray(44).some((b) => b))
  // Simulate a hidden tab without animation frames. Advance the clock, not the audio data.
  await open(pack(make(0, 'Test')))
  await p.evaluate(() => {
    const now = performance.now.bind(performance)
    let jump = 0
    performance.now = () => now() + jump
    window.advance = () => {
      jump = 301000
    }
    window.requestAnimationFrame = () => 1234
  })
  await click('Spela in')
  await by('Avsluta inspelning').waitFor()
  await p.evaluate(() => window.advance())
  await by('Spela in').waitFor({ timeout: 10000 })
  await first.waitFor()
  await ready(p)
  await p.reload()
  await ready(p)
  console.log('Soloexport och automatstopp utan bildrutor OK')
  // Only project writes fail. Metadata writes would otherwise succeed in isolation.
  const previousKeys = (await state()).keys
  await p.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, k, ...args) {
      if (String(k).startsWith('project:')) throw new DOMException('Kvot', 'QuotaExceededError')
      return put.call(this, value, k, ...args)
    }
    window.testName = 'Räddad.najad'
  })
  await click('Arkiv')
  await p.locator('.dropdown').getByText('Nytt projekt', { exact: true }).click()
  await click('Skapa nytt')
  await p.getByText('Ej sparat', { exact: true }).waitFor()
  await click('Lägg till Boom Bap')
  await first.waitFor()
  await ctrlS()
  await p.getByText(/kopplad bara i det här fönstret/).waitFor()
  assert.equal(await disk('Räddad.najad'), 1)
  await click('Arkiv')
  await p.locator('.dropdown').getByText('Versionshistorik', { exact: true }).click()
  await click('Spara version')
  await p.getByText(/Låten saknar en lokal kopia/).waitFor()
  assert.deepEqual((await state()).keys, previousKeys)
  console.log('Ingen kvarlämnad version eller länk efter nekat lokalt projektsparande OK')
  assert.deepEqual(errors, [])
} finally {
  await ctx.close()
  await browser.close()
  await server.close()
}
