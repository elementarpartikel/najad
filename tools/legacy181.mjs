import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const { sounds } = JSON.parse(await readFile('src/collection.json', 'utf8'))
const [dry, wet, control] = ['@2c09359c6a95', '@4e8d971bc15c', '@47109e17cb99'].map((file) => {
  const found = sounds.find((s) => s.file === file)
  assert(found)
  return { ...found, key: 'C' }
})

// At the wrap boundary C → F♯ is -6, while D♭ → F♯ is +5. An off-by-one
// correction in the wrong direction would change the sound by an octave.
function fixture(title) {
  const clips = [dry, wet, dry, wet, control, wet, dry].map((s, i) => ({
    id: 'klipp-' + i,
    sound: { ...s, loopPitch: ['auto', 'auto', 2, -1, 'auto', undefined, 'auto'][i] },
    start: 4 * i,
    offset: 0,
    len: 4,
  }))
  const track = { id: 'test', name: title, kind: 3, volume: 0.8, pan: 0, mute: false, solo: false, clips }
  return { version: 1, title, tonality: 'F♯ dur', master: 0.9, bpm: 100, tracks: [track] }
}
function encode(song, sharedSounds = false) {
  const header = Buffer.from(JSON.stringify({ appVersion: '0.18.0', song, index: [], sharedSounds }))
  const prefix = Buffer.from('NAJ1....')
  prefix.writeUInt32LE(header.length, 4)
  return Buffer.concat([prefix, header])
}
function parse(bytes) {
  const data = JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4)))
  assert.deepEqual(data.index, [])
  return data
}

async function check(browser, old, baseline) {
  const outDir = old ? 'checks/version-0180' : 'dist'
  const server = await preview({
    build: { outDir },
    preview: { host: '127.0.0.1', port: 4502, strictPort: true },
  })
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  try {
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
    const click = (name) => page.getByRole('button', { name, exact: true }).click()
    const title = (name) => page.locator('.title').getByText(name, { exact: true }).waitFor()
    const download = async (label) => {
      await click('Exportera')
      const [file] = await Promise.all([
        page.waitForEvent('download', { timeout: 60000 }),
        page.getByText(label, { exact: true }).click(),
      ])
      return readFile(await file.path())
    }
    const wave = () => download('WAV · färdig mix')
    const archive = () => download('Najad-projekt')
    const open = async (buffer) => {
      const { song } = parse(buffer)
      await page.locator('input[accept=".najad"]').setInputFiles({
        name: song.title + '.najad',
        mimeType: 'application/x-najad',
        buffer,
      })
      await click('Öppna')
      await title(song.title)
      await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    }
    await page.goto(server.resolvedUrls.local[0])
    await ready()
    await server.close()
    await ctx.setOffline(true)
    await page.evaluate(async (song) => {
      const db = await new Promise((resolve) => {
        const req = indexedDB.open('najad-studio')
        req.onsuccess = () => resolve(req.result)
      })
      const tx = db.transaction('session', 'readwrite')
      const store = tx.objectStore('session')
      const id = 'arkiv'
      sessionStorage.setItem('najad-tab-project', id)
      store.put(id, 'active')
      store.put({ ...song, assets: {} }, 'project:' + id)
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve
        tx.onabort = reject
      })
      db.close()
    }, fixture('Äldre lokal låt'))
    await page.reload()
    await ready()
    await title('Äldre lokal låt')
    const stored = await wave()
    const original = await archive()
    const { appVersion } = parse(original)
    if (old) assert.equal(appVersion, '0.18.0')
    if (baseline) assert(stored.equals(baseline.stored), 'Ändrat ljud efter lokal uppdatering')

    // Independent manual reference. Keep the unkeyed wet clip at its
    // original playback rate relative to tempo (pre-0.14 projects).
    const reference = fixture('Fast transponering')
    for (const { sound } of reference.tracks[0].clips) if (sound.loopPitch === 'auto') sound.loopPitch = -6
    await open(encode(reference))
    const manual = await wave()
    assert(stored.equals(manual), 'Äldre lokal Auto har bytt tonhöjd')
    for (let i = 0; i < reference.tracks[0].clips.length; i++) {
      const stride = 44100 * 4 * 2.4
      const section = stored.subarray(44 + i * stride, 44 + (i + 1) * stride)
      assert(
        section.some((x) => x !== 0),
        'Tyst klipp ' + i,
      )
    }
    await open(baseline?.original ?? original)
    assert((await wave()).equals(manual), 'Ändrat ljud efter öppning av projektfil')
    const imported = fixture('Delat ljud')
    delete imported.tracks[0].clips[1].sound.key
    imported.tracks[0].clips.at(-1).sound = 0
    await open(encode(imported, true))
    assert((await wave()).equals(manual), 'Ändrat ljud med delad ljudreferens')
    const saved = await archive()
    const { song } = parse(saved)
    console.log(
      appVersion,
      song.tracks[0].clips.map(({ sound }) => [sound.key, sound.loopPitch]),
    )
    await page.reload()
    await ready()
    await title(song.title)
    assert((await wave()).equals(manual), 'Ändrat ljud efter omstart')
    await open(original)
    await open(saved)
    assert((await wave()).equals(manual), 'Ändrat ljud vid en andra filöppning')

    const first = page.getByRole('button', { name: 'Tonart för Bell Motif', exact: true }).first()
    const mode = page.getByLabel('Transponering', { exact: true })
    await first.click()
    assert.equal(await mode.inputValue(), old ? 'auto' : 'previous')
    await click('Använd')
    assert((await wave()).equals(manual), 'Oförändrat val fick ny transponering')
    if (!old) {
      assert.deepEqual(await page.locator('.clipKey').allTextContents(), [
        'G',
        'G',
        'E♭',
        'C',
        'F♯',
        'C♯*',
        'G',
      ])
      await first.click()
      await mode.selectOption('auto')
      await click('Använd')
      const adapted = await wave()
      const endFirst = 44 + 44100 * 4 * 2.4
      assert(!adapted.subarray(44, endFirst).equals(manual.subarray(44, endFirst)))
      assert(adapted.subarray(endFirst).equals(manual.subarray(endFirst)), 'Fler klipp ändrades')
      assert.equal(await first.innerText(), 'F♯')
      await click('Ångra (Ctrl+Z)')
      assert((await wave()).equals(manual), 'Ångra återställde inte äldre Auto')
    }

    await page.locator('.keyBtn').click()
    await page.locator('select[name="key"]').selectOption('D dur')
    await click('Spara')
    const changed = await wave()
    assert(!changed.equals(manual))
    if (baseline) assert(changed.equals(baseline.changed), 'Äldre Auto ska fortsätta att följa tonartsvalet')
    await click('Ångra (Ctrl+Z)')
    assert((await wave()).equals(manual))

    const search = page.getByLabel('Sök loopar och ljud')
    for (const [name, typed, shown] of [
      ['Brass Fanfare', 'Bb', 'B♭'],
      ['Bell Motif', 'C#', 'C♯'],
      ['Slow Weight', 'Eb', 'E♭'],
    ]) {
      if (old && typed !== 'Bb') continue
      const add = page.getByRole('button', { name: 'Lägg till ' + name, exact: true })
      await search.fill(typed)
      assert.equal(await add.count(), 1, typed + ' ska hitta ' + name)
      await search.fill(shown)
      assert.equal(await add.count(), old ? 0 : 1, shown + ' ska hitta ' + name)
    }
    for (const { name } of [dry, wet]) {
      await search.fill(name)
      await click('Lägg till ' + name)
    }
    const mixed = await archive()
    const sources = parse(mixed)
      .song.tracks.slice(-2)
      .map((t) => t.clips[0].sound)
    assert(
      sources.every((s) => s.loopPitch === 'auto' && (old ? s.key === 'C' : /^(Db|C♯|D♭|C#)$/.test(s.key))),
    )
    const together = await wave()
    await open(original)
    await open(mixed)
    assert((await wave()).equals(together), 'Blandning av gamla och nya klipp ändrades vid filöppning')
    if (baseline) assert(!together.equals(baseline.together), 'Ny Auto låter fortfarande som den gamla')

    // Include the other six revisions, both changed root and changed mode.
    // Old shift to F♯ is measured independently using fixed transpositions.
    const all = fixture('Gamla Auto')
    const keys = { C: -6, D: 4, A: -3 }
    all.tracks[0].clips = [
      [dry.file, 'C'],
      [wet.file, 'C'],
      ['@286a09c4c637', 'D'],
      ['@9693552e83ea', 'D'],
      ['@9590adf27832', 'D'],
      ['@c164bfebbe66', 'D'],
      ['@6be75fb291e1', 'A'],
      ['@d3c4ea436c9f', 'A'],
    ].map(([file, key], i) => ({
      id: 'auto-' + i,
      start: i * 2,
      len: 2,
      offset: 0,
      sound: { ...sounds.find((s) => s.file === file), key, loopPitch: 'auto' },
    }))
    await open(encode(all))
    const auto = await wave()
    all.title = 'Gamla Auto som fasta intervall'
    for (const { sound } of all.tracks[0].clips) sound.loopPitch = keys[sound.key]
    await open(encode(all))
    assert((await wave()).equals(auto), 'Äldre Auto ska bevara transponeringen hos alla åtta loopar')
    if (baseline) assert(auto.equals(baseline.auto), 'Någon av de åtta ljudlooparna ändrade tonhöjd')
    assert.deepEqual(errors, [])
    console.log(
      appVersion,
      'Lokal låt, delad ljudreferens, ny och äldre Auto, manuella klipp och WAV offline OK',
    )
    return { stored, original, together, changed, auto }
  } finally {
    await ctx.close()
    if (server.httpServer.listening) await server.close()
  }
}

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const old = process.argv.includes('--old')
  const baseline = old || process.argv.includes('--compare') ? await check(browser, true) : undefined
  if (!old) await check(browser, false, baseline)
} finally {
  await browser.close()
}
