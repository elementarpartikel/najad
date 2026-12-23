import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0210'
  : process.argv.includes('--isolated')
    ? 'checks/avbrott211-dist/dist'
    : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4252, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
const rate = 44100
const audio = Buffer.alloc(44 + rate * 8)
audio.write('RIFF')
audio.writeUInt32LE(audio.length - 8, 4)
audio.write('WAVEfmt ', 8)
audio.writeUInt32LE(16, 16)
audio.writeUInt16LE(1, 20)
audio.writeUInt16LE(2, 22)
audio.writeUInt32LE(rate, 24)
audio.writeUInt32LE(rate * 4, 28)
audio.writeUInt16LE(4, 32)
audio.writeUInt16LE(16, 34)
audio.write('data', 36)
audio.writeUInt32LE(audio.length - 44, 40)
for (let i = 0; i < 2 * rate; i++) {
  for (const ch of [0, 1])
    audio.writeInt16LE(
      Math.round(10000 * Math.sin((i * 2 * Math.PI * (220 + ch * 110)) / rate)),
      44 + 4 * i + 2 * ch,
    )
}
const page = await browser.newPage({ viewport: { width: 1024, height: 690 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('dialog', (d) => d.accept())
const button = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const field = (name) => page.getByLabel(name, { exact: true })
const ready = () => page.locator('.offline.ok').waitFor({ timeout: 120000 })
async function resetAndCheckFocus(name, destination) {
  const trigger = button(name)
  await trigger.focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(
    () => document.activeElement === document.body || !document.activeElement.matches('button'),
  )
  assert(await trigger.isDisabled())
  const target = old ? page.locator('body') : destination
  assert(await target.evaluate((el) => document.activeElement === el), name)
}
const clip = page.locator('.clip').first()
const dialog = page.locator('dialog[open]')
const waitClose = () => dialog.waitFor({ state: 'detached' })
const start = field('Markering start')
const finish = field('Markering slut')
const edit = async () => {
  await clip.press('F2')
  await start.waitFor()
}
const save = async () => {
  await click('Exportera')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const b = await readFile(await download.path())
  const end = 8 + b.readUInt32LE(4)
  return { song: JSON.parse(b.subarray(8, end)).song, audio: b.subarray(end) }
}
try {
  await page.addInitScript(() => {
    const render = OfflineAudioContext.prototype.startRendering
    OfflineAudioContext.prototype.startRendering = function () {
      const task = render.call(this)
      if (!window.stall) return task
      window.stall = false
      return task.then(
        (result) =>
          new Promise((resolve) => {
            window.finish = () => {
              window.finish = null
              resolve(result)
            }
          }),
      )
    }
    const play = AudioBufferSourceNode.prototype.start
    window.played = 0
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext) window.played++
      return play.apply(this, args)
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'Prov.wav', mimeType: 'audio/wav', buffer: audio })
  await clip.waitFor()
  const source = await save()
  assert.deepEqual(source.audio, audio)
  await clip.click()
  await click('Nivå och toningar')
  const gain = field('Klippnivå i dB')
  await gain.fill('-12')
  await resetAndCheckFocus('Nollställ', page.locator('#level-db'))
  assert.equal(await gain.inputValue(), '0')
  await click('Stäng')
  await click('Sångstudio')
  const from = field('Sång från sekunder')
  await from.fill('0.4')
  await resetAndCheckFocus('Välj hela', from)
  assert.equal(await from.inputValue(), '0')
  await click('Stäng')
  await edit()
  await start.fill('0.750')
  await finish.fill('0.752')
  await click('Trimma på tidslinjen')
  const trimmed = await save()
  const c = trimmed.song.tracks[0].clips[0]
  const ms = (c.len * 60000) / trimmed.song.bpm
  console.log('Markerade 2 ms, sparade ms', ms)
  assert(Math.abs(ms - (old ? 10 : 2)) < 0.0001)
  assert(Math.abs((c.offset * 60000) / trimmed.song.bpm - 750) < 0.0001)
  assert.deepEqual(trimmed.audio, audio)
  await page.keyboard.press('Control+z')
  for (const mode of ['plain', 'pitch', 'reverse']) {
    await edit()
    await start.fill('0.4')
    await finish.fill('0.6')
    await field('Redigera markering').selectOption('silence')
    if (mode !== 'plain') await field('Tonhöjd').press('End')
    if (mode === 'reverse') {
      await click('Baklänges')
      await field('Ljudtempo').press('End')
    }
    await click('Spara på nytt spår')
    await waitClose()
    const file = await save()
    assert.deepEqual(file.audio.subarray(0, audio.length), audio)
    const data = file.audio.subarray(audio.length + 44)
    const [a, b] = mode === 'reverse' ? [0.7, 0.8] : [0.4, 0.6]
    function peak(lo, hi) {
      let high = [0, 0]
      for (let i = Math.round(lo * rate); i < Math.round(hi * rate); i++)
        for (const ch of [0, 1]) high[ch] = Math.max(high[ch], Math.abs(data.readInt16LE(i * 4 + 2 * ch)))
      return high
    }
    const audible = peak(0.1, 0.2)
    const silent = peak(a, b)
    console.log(mode, audible, silent)
    assert(audible.every((x) => x > 2000))
    if (old && mode !== 'plain') assert(silent.some((x) => x > 200))
    else assert.deepEqual(silent, [0, 0])
    await page.keyboard.press('Control+z')
  }
  await edit()
  await field('Tonhöjd').press('End')
  await page.evaluate(() => {
    window.stall = true
  })
  await click('Provlyssna')
  await page.waitForFunction(() => !!window.finish)
  const stop = button('Stoppa ljud')
  await stop.scrollIntoViewIfNeeded()
  assert.equal(await stop.evaluate((e) => getComputedStyle(e).pointerEvents), old ? 'none' : 'auto')
  if (old) await stop.press('Enter')
  else await stop.click()
  await page.evaluate(() => window.finish())
  await page.locator('.waveEdit[aria-busy=false]').waitFor()
  assert.equal(await page.evaluate(() => window.played), 0)
  await page.evaluate(() => {
    window.stall = true
  })
  await click('Använd på klipp')
  await page.waitForFunction(() => !!window.finish)
  await button('Återställ').press('Enter')
  assert.equal(await field('Tonhöjd').inputValue(), '0')
  await page.evaluate(() => window.finish())
  if (!old) {
    await page.locator('.waveEdit[aria-busy=false]').waitFor()
    await click('Provlyssna')
    await page.waitForFunction(() => window.played === 1)
    await click('Stoppa ljud')
    await click('Stäng')
  }
  await waitClose()
  assert.equal((await save()).audio.equals(audio), !old)
  console.log(
    old
      ? '0.21.0 återgav fokus-, tids-, ljud- och avbrottsfelen.'
      : 'Fokus, tidsfält, stereo och avbruten bearbetning offline OK.',
  )
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
