import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const slow = process.argv.includes('--slow')
const server = await preview({
  build: { outDir: 'dist' },
  preview: { host: '127.0.0.1', port: 4240, strictPort: true },
})
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
const rate = 44100
function tone(freq) {
  const buf = Buffer.alloc(44 + rate * 4)
  buf.write('RIFF')
  buf.writeUInt32LE(buf.length - 8, 4)
  buf.write('WAVEfmt ', 8)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24)
  buf.writeUInt32LE(rate * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(buf.length - 44, 40)
  for (let i = 0; i < 2 * rate; i++)
    buf.writeInt16LE(Math.round(10000 * Math.sin((i * 2 * Math.PI * freq) / rate)), 44 + 2 * i)
  return buf
}
const original = [tone(220), tone(330)]
const key = (n) => 'user-00000000-0000-0000-0000-00000000000' + n
const tracks = original.map((_, n) => ({
  id: 'lane' + n,
  kind: 5,
  name: 'Röst ' + n,
  volume: 0.7,
  pan: 0,
  mute: false,
  solo: false,
  clips: [
    {
      id: 'voice' + n,
      sound: { file: key(n), kind: 5, name: 'Del ' + n, category: 'Eget ljud', seconds: 2 },
      start: 2 + n,
      offset: 0,
      len: 4,
    },
  ],
}))
const song = { version: 1, bpm: 120, title: 'Bryggan', master: 0.8, tracks }
const header = Buffer.from(
  JSON.stringify({ song, index: original.map((b, n) => [key(n), b.length, 'audio/wav']) }),
)
const intro = Buffer.from('NAJ1....')
intro.writeUInt32LE(header.length, 4)
const asset = Buffer.concat(original)
const close = (a, b) => assert(Math.abs(a - b) < 1e-6, a + ' / ' + b)
const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
try {
  page.setDefaultTimeout(50000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  let confirm = false
  page.on('dialog', (d) => (confirm ? d.accept() : d.dismiss()))
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor({ state: 'attached' })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const clips = page.locator('.clip')
  const first = page.locator('[data-clip="voice0"]')
  const save = async () => {
    await click('Exportera')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const bytes = await readFile(await download.path())
    const end = 8 + bytes.readUInt32LE(4)
    return { song: JSON.parse(bytes.subarray(8, end)).song, audio: bytes.subarray(end), bytes }
  }
  const fit = async (name) => {
    for (const width of [320, 512, 1024]) {
      await page.setViewportSize({ width, height: 650 })
      const diff = await page.locator('dialog[open]').evaluate((d) => d.scrollWidth - d.clientWidth)
      assert(diff <= 2, name + ' ' + width + ' breddskillnad ' + diff)
      if (process.argv.includes('--screens'))
        await page.screenshot({ path: 'checks/210-' + name + '-' + width + '.png' })
    }
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  const ctx = page.context()
  await server.close()
  await ctx.setOffline(true)
  await page.reload()
  await ready()
  if (slow) {
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  }
  const open = (buffer) =>
    page
      .locator('input[accept=".najad"]')
      .setInputFiles({ name: 'Prov.najad', mimeType: 'application/octet-stream', buffer })
  await open(Buffer.concat([intro, header, asset]))
  await first.waitFor()
  await saved()
  await first.click()
  for (let n = 0; n < 6 && !(await first.locator('[data-fade]').count()); n++) await click('Zooma in')
  for (const [side, dx] of [
    ['fadeIn', 18],
    ['fadeOut', -16],
  ]) {
    const handle = first.locator('[data-fade=' + side + ']')
    await handle.hover()
    const box = await handle.boundingBox()
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2, { steps: 4 })
    await page.mouse.up()
  }
  const dragged = await save()
  const dragMix = dragged.song.tracks[0].clips[0].mix
  assert(dragMix.fadeIn > 0 && dragMix.fadeOut > 0)
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+z')
  assert.deepEqual((await save()).song.tracks, tracks)
  await first.click()
  await click('Nivå och toningar')
  await field('Klippnivå i dB').fill('-6')
  await field('Intoning i millisekunder').fill('900')
  await field('Uttoning i millisekunder').fill('500')
  await click('Lyssna på klipp')
  await click('Stoppa klipp')
  await fit('niva')
  await click('Använd nivå och toningar')
  const mixed = await save()
  assert.equal(mixed.song.version, 2)
  const mix = { db: -6, fadeIn: 0.9, fadeOut: 0.5 }
  assert.deepEqual(mixed.song.tracks[0].clips[0].mix, mix)
  assert.deepEqual(mixed.audio, asset)
  console.log('Nivå, kurva och oförändrade ljuddata OK')
  await first.press('F2')
  await field('Markering start').fill('.25')
  await field('Markering slut').fill('1.75')
  await click('Trimma på tidslinjen')
  const trimmed = await save()
  const trimmedClip = trimmed.song.tracks[0].clips[0]
  close(trimmedClip.start, 2.5)
  close(trimmedClip.offset, 0.5)
  close(trimmedClip.len, 3)
  close(trimmedClip.mix.left, 0.25)
  close(trimmedClip.mix.right, 0.25)
  assert.deepEqual(trimmed.audio, asset)
  await page.keyboard.press('Control+z')
  await first.press('F2')
  await field('Markering start').fill('.25')
  await field('Markering slut').fill('1.75')
  await click('Dela vid markeringen')
  assert.equal(await clips.count(), 4)
  assert.deepEqual((await save()).audio, asset)
  await page.keyboard.press('Control+z')
  assert.equal(await clips.count(), 2)
  await first.press('F2')
  await click('Baklänges')
  await click('Spara på nytt spår')
  await clips.nth(2).waitFor()
  const copy = await save()
  assert.deepEqual(copy.song.tracks[0], mixed.song.tracks[0])
  assert.deepEqual(copy.audio.subarray(0, asset.length), asset)
  assert(copy.audio.length > asset.length)
  await page.keyboard.press('Control+z')
  console.log('Precisa snitt, ångra och separat bearbetning OK')
  await first.click()
  await click('Sångstudio')
  await click('Tagningar')
  await field('Till sekund').fill('1')
  await click('Lyssna på A')
  await click('Lyssna på B')
  await button('Lägg till A').press('Enter')
  await button('Ångra i utkast').press('Enter')
  assert(await field('Tagning A').evaluate((el) => el === document.activeElement))
  await click('Lägg till A')
  await click('Fortsätt därifrån')
  assert(await field('Till sekund').evaluate((el) => el === document.activeElement))
  await click('Lägg till B')
  await field('Övertoning').selectOption('100')
  await click('Ångra i utkast')
  await field('Övertoning').selectOption('100')
  await field('Tysta källspår vid infogning').check()
  await click('Lyssna på utkast')
  await click('Stoppa utkast')
  await fit('tagningar')
  await page.keyboard.press('Escape')
  assert(await button('Lägg till som nytt spår').isVisible())
  await click('Lägg till som nytt spår')
  await clips.nth(3).waitFor()
  await saved()
  const combined = await save()
  assert.deepEqual(combined.audio, asset)
  const lanes = combined.song.tracks
  assert.deepEqual(
    lanes.map((t) => t.mute),
    [true, true, false],
  )
  const [a, b] = lanes[2].clips
  assert.equal(a.comp, b.comp)
  assert(a.comp)
  close(a.start, 2)
  close(a.len, 2)
  close(b.start, 3.8)
  close(b.offset, 2)
  close(a.mix.fadeOut, 0.1)
  close(b.mix.fadeIn, 0.1)
  assert.equal(a.sound.file, key(0))
  assert.equal(b.sound.file, key(1))
  await click('Visa versionshistorik')
  await field('Versionsnamn').fill('Två röster')
  await click('Spara version')
  await button('Hämta version Två röster').waitFor()
  await click('Stäng')
  await page.reload()
  await ready()
  await clips.nth(3).waitFor()
  assert.deepEqual((await save()).song, combined.song)
  await open(combined.bytes)
  await click('Öppna')
  await saved()
  assert.deepEqual((await save()).song.tracks, lanes)
  console.log('Tagning A/B, 100 ms övertoning, version, omstart, fil och återöppning OK')
  await first.click()
  await click('Redigera')
  await click('Tagningar')
  if (slow) await page.evaluate(() => localStorage.setItem('najad-recording-adjustment', '-250'))
  for (let n = 0; n < 2; n++) {
    await click('Spela in ny tagning')
    await button('Avsluta inspelning').waitFor()
    await page.waitForTimeout(1000)
    await click('Stoppa')
    await button('Spela in ny tagning').waitFor()
  }
  await click('Stäng')
  const recorded = await save()
  const takes = recorded.song.tracks.slice(-2)
  for (const t of takes) {
    assert.equal(t.clips[0].sound.category, 'Tagning')
    const c = t.clips[0]
    close(c.start - (c.takeLead ?? 0) * 2, 2)
  }
  assert.deepEqual(recorded.song.tracks.slice(0, 3), lanes)
  assert.deepEqual(errors, [])
  console.log('Två mikrofontagningar vid samma start utan ändring av källspåren OK')
} catch (error) {
  console.error((await page.locator('dialog[open]').allInnerTexts()).join(' ').slice(-420))
  await page.screenshot({ path: 'checks/210-problem.png' })
  throw error
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
