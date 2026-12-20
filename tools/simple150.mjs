import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const shot = async (name) => {
    if (process.argv.includes('--screens')) await page.screenshot({ path: 'checks/150-' + name + '.png' })
  }
  async function checkStudio() {
    await page.locator('.startSurface').waitFor()
    assert.equal(await page.locator('dialog[open],.pupil,.lessonBtn').count(), 0)
    assert.doesNotMatch(
      await page.locator('body').innerText(),
      /musikskola|lärar|elevläge|uppgift|övning|klassrum/i,
    )
    const covered = await page.evaluate(() =>
      Array.from(document.querySelectorAll('header button, footer button, .dock button'))
        .filter((el) => {
          const r = el.getBoundingClientRect()
          if (!r.width || !r.height) return false
          return !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        })
        .map((b) => b.ariaLabel || b.textContent),
    )
    assert.deepEqual(covered, [])
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  if (process.argv.includes('--slow')) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await shot('studio')
  await checkStudio()
  await click('Enkelt läge')
  await shot('simple')
  await checkStudio()
  for (const name of [
    'Tonart',
    'Spela instrument',
    'Ackordverktyg',
    'Sångstudio',
    'Noter – Noteditor',
    'Musikmallar',
    'Ljudbibliotek',
    'Beat – Öppna trummaskin',
  ])
    assert(await button(name).isVisible(), name)
  assert.equal(await button('Mixer').isVisible(), false)
  await page.reload()
  await ready()
  await page.getByRole('button', { name: 'Enkelt läge', pressed: true }).waitFor()
  await checkStudio()
  await click('Musikmallar')
  await shot('templates')
  assert.equal(await page.locator('.templates button').count(), 6)
  await page.locator('.templates button').filter({ hasText: 'Fyra popackord' }).click()
  await page.locator('dialog').waitFor({ state: 'detached' })
  await page.locator('.clip').first().waitFor()
  const clips = await page.locator('.clip').allTextContents()
  assert.equal(clips.length, 2)
  await click('Enkelt läge')
  await button('Mixer').waitFor()
  await click('Enkelt läge')
  assert.deepEqual(await page.locator('.clip').allTextContents(), clips)
  await shot('song')
  await click('Spela')
  await button('Pausa').waitFor()
  await page.waitForFunction(() => document.querySelector('.timer').textContent !== '00:00:00')
  await click('Stoppa')
  await click('Exportera')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const bytes = await readFile(await file.path())
  const { song } = JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4)))
  assert(!('lesson' in song))
  assert.equal(song.tracks.length, 2)
  assert.deepEqual(errors, [])
  console.log('Offline, enkel arbetsyta, musikmallar, uppspelning och ren musikkopia OK')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
