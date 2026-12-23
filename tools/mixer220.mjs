import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server = await preview({
  build: {
    outDir: process.argv.includes('--isolated') ? 'checks/mixer220-dist' : 'dist',
  },
  preview: { host: '127.0.0.1', port: 4261, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 650 },
  })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const ready = () => page.locator('.offline.ok').waitFor({ state: 'attached', timeout: 90000 })
  const focused = (locator) => locator.evaluate((el) => el === document.activeElement)
  const toggle = button('Delade effekter')
  const master = page.locator('.mixProfile')
  const sends = page.locator('.strips .busLevels input')
  const room = sends.nth(0),
    echo = sends.nth(1)
  const returns = page.locator('.output .busLevels input')
  const archive = async () => {
    await click('Exportera')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const data = await readFile(await download.path())
    return JSON.parse(data.subarray(8, 8 + data.readUInt32LE(4))).song
  }
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext()
      const source = context.createOscillator()
      const out = context.createMediaStreamDestination()
      source.connect(out)
      source.start()
      return out.stream
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await click('Arkiv')
  await click('Öppna exempellåt')
  await click('Öppna')
  // The dialog keeps keyboard focus until the new project's lock is acquired.
  await page.locator('.title').getByText('Midnattsljus', { exact: true }).waitFor()
  await page.locator('dialog[open]').waitFor({ state: 'detached' })
  await button('Mixer').press('Enter')
  await toggle.waitFor()
  assert(await focused(toggle))
  const volume = page.getByLabel('Mastervolym', { exact: true })
  const initial = await volume.inputValue()
  await toggle.press('Enter')
  assert.equal(await room.inputValue(), '0')
  assert.equal(await echo.inputValue(), '0')
  assert.equal(await returns.first().inputValue(), '50')
  await room.press('End')
  await echo.press('PageUp')
  await returns.last().press('Home')
  await click('Ångra (Ctrl+Z)')
  assert.equal(await returns.last().inputValue(), '50')
  assert.equal(await echo.inputValue(), '10')
  await click('Ångra (Ctrl+Z)')
  assert.equal(await echo.inputValue(), '0')
  assert.equal(await room.inputValue(), '100')
  await click('Gör om (Ctrl+Y)')
  await click('Gör om (Ctrl+Y)')
  assert.equal(await sends.nth(2).inputValue(), '0')
  await master.press('Enter')
  await page.locator('.profiles button').nth(1).click()
  await click('Använd mastering')
  await button('Mastering i mixern · Pop').waitFor()
  assert(await focused(master))
  assert.equal(await echo.inputValue(), '10')
  await page.setViewportSize({ width: 701, height: 600 })
  for (const selector of ['.consoleTop', '.output', '.busLevels', '.strips .strip']) {
    assert(
      await page
        .locator(selector)
        .evaluateAll((els) => els.length && els.every((el) => el.scrollWidth <= el.clientWidth + 1)),
      selector,
    )
  }
  await returns.last().press('Escape')
  await toggle.waitFor({ state: 'detached' })
  assert(await focused(button('Mixer')))
  await page.getByText('Sparat lokalt', { exact: true }).waitFor({ state: 'attached' })
  await page.reload()
  await ready()
  await click('Mixer')
  assert.equal(await volume.inputValue(), initial)
  await toggle.click()
  assert.equal(await room.inputValue(), '100')
  assert.equal(await echo.inputValue(), '10')
  assert.equal(await returns.last().inputValue(), '0')
  await page.setViewportSize({ width: 1024, height: 650 })
  const song = await archive()
  assert.deepEqual(song.tracks[0].sends, { room: 1, echo: 0.1 })
  assert.deepEqual(song.returns, { room: 0.5, echo: 0 })
  assert.equal(song.mastering.profile, 1)
  await room.press('Home')
  await echo.press('Home')
  for (let i = 0; i < 5; i++) await returns.last().press('PageUp')
  const reset = await archive()
  assert(!('sends' in reset.tracks[0]))
  assert(!('returns' in reset))
  await click('Spela in')
  await button('Avsluta inspelning').waitFor()
  assert(await master.isDisabled())
  assert(await room.isDisabled())
  assert(await returns.last().isDisabled())
  await click('Stoppa')
  await page.locator('.busLevels input:enabled').first().waitFor()
  assert.deepEqual(errors, [])
  console.log('Mixer, mastering, ångra, fokus, smal skärm, offline, projektfil och inspelningslås OK')
} finally {
  await browser.close()
  await server.close()
}
