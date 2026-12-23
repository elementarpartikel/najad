import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const isolated = process.argv.includes('--isolated')
const server = await preview({
  build: { outDir: isolated ? 'checks/panel230/dist' : 'dist' },
  preview: { host: '127.0.0.1', port: 4275, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(7500)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const slider = (name) => page.getByRole('slider', { name, exact: true })
  const panel = page.getByRole('region', { name: 'N-5', exact: true })
  const preset = page.getByLabel('Förinställning N-5', { exact: true })
  const cutoff = slider('Filterfrekvens')
  const screenshot = async (suffix) => {
    if (process.argv.includes('--screens'))
      await page.screenshot({ path: 'checks/panel240-' + suffix + '.png' })
  }
  await page.goto(server.resolvedUrls.local[0])
  if (!isolated) {
    const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
    await ready()
    await server.close()
    await page.context().setOffline(true)
    await page.reload()
    await ready()
  }
  await button('Spela instrument').click()
  assert.equal(await panel.count(), 0)
  await button('N-5').click()
  await panel.waitFor()
  await screenshot('normal')
  assert.equal(await preset.locator('option:checked').innerText(), 'Varm stråkklang')
  assert.equal(await panel.getByRole('slider').count(), 25)
  assert(
    await panel
      .getByRole('slider')
      .evaluateAll((sliders) => sliders.every((s) => s.getAttribute('aria-valuetext'))),
  )
  assert.equal(await panel.locator('.n5Voices b').count(), 5)
  await cutoff.tap()
  assert.equal(await cutoff.inputValue(), '1600', 'En beröring utan drag ska inte vrida ratten')
  await cutoff.press('ArrowUp')
  assert.equal(await cutoff.inputValue(), '1610')
  await cutoff.press('Control+z')
  assert.equal(await cutoff.inputValue(), '1600')
  const pressed = page.locator('.keyboard [aria-pressed=true]')
  const lit = async (n) =>
    page.waitForFunction((count) => document.querySelectorAll('.n5Voices .lit').length === count, n)
  const center = async (el) => {
    const { x, y, width, height } = await el.boundingBox()
    return { x: x + width / 2, y: y + height / 2 }
  }
  await cutoff.scrollIntoViewIfNeeded()
  const dial = await center(cutoff)
  await page.mouse.move(dial.x, dial.y)
  for (const key of 'adg') await page.keyboard.down(key)
  await lit(3)
  await page.mouse.down()
  await page.mouse.move(dial.x, dial.y - 48, { steps: 10 })
  await page.mouse.up()
  assert(+(await cutoff.inputValue()) > 1600)
  assert.equal(await pressed.count(), 3)
  await screenshot('playing')
  for (const key of 'adg') await page.keyboard.up(key)
  assert.equal(await pressed.count(), 0)
  await lit(0)
  await cutoff.press('Control+z')
  assert.equal(await cutoff.inputValue(), '1600', 'Ett helt drag ångras i ett steg')
  const cdp = await page.context().newCDPSession(page)
  const white = page.locator('.keyboard button:not(.black)')
  async function finger(n) {
    const { x, y, width, height } = await white.nth(n).boundingBox()
    return { x: x + width / 2, y: y + height - 12, id: n }
  }
  const fingers = [await finger(1), await finger(4)]
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  await touch('touchStart', fingers)
  await lit(2)
  await touch('touchStart', [...fingers, { ...dial, id: 9 }])
  await touch('touchMove', [...fingers, { x: dial.x, y: dial.y - 32, id: 9 }])
  await page.waitForFunction(() => +document.querySelector('[aria-label="Filterfrekvens"]').value > 1600)
  assert.equal(await pressed.count(), 2)
  await touch('touchEnd', [])
  await lit(0)
  assert.equal(await pressed.count(), 0)
  await preset.selectOption({ label: 'Bas' })
  assert.equal(await cutoff.inputValue(), '410')
  await preset.selectOption({ label: 'Kort pluck' })
  assert.equal(await cutoff.inputValue(), '530')
  await button('Oscillator B Sinus').tap()
  assert.equal(await button('Oscillator B Sinus').getAttribute('aria-pressed'), 'true')
  assert.equal(await button('Oscillator A Triangel').getAttribute('aria-pressed'), 'true')
  await button('LFO → Ton').click()
  assert.equal(await button('LFO → Ton').getAttribute('aria-pressed'), 'true')
  await slider('Filterkurva Anslag').press('End')
  assert.equal(await slider('Filterkurva Anslag').inputValue(), '3')
  assert.equal(await slider('Volymkurva Anslag').inputValue(), '0.003')
  await button('N-5').click()
  await panel.waitFor({ state: 'hidden' })
  await button('N-5').click()
  assert.equal(await slider('Filterkurva Anslag').inputValue(), '3')
  await page.evaluate(() => document.documentElement.classList.add('largeRead', 'moreContrast'))
  for (const width of [1024, 760, 390]) {
    await page.setViewportSize({ width, height: 720 })
    await cutoff.scrollIntoViewIfNeeded()
    await cutoff.focus()
    for (const control of [cutoff, white.first()]) {
      assert(
        await control.evaluate((el) => {
          const r = el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 10))
        }),
        'Ratt och klaviatur åtkomliga samtidigt vid ' + width,
      )
    }
    assert(
      await panel.evaluate((el) => el.clientWidth >= el.scrollWidth - 1 && el.clientHeight >= 55),
      'Panelbredd och höjd ' + width,
    )
    await screenshot('large-' + width)
  }
  assert.deepEqual(errors, [])
  console.log('N-5 · rattar, tryck, ångra, ackord, tre fingrar, klanger, kurvor och stor text godkända')
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
