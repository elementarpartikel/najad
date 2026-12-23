import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { n5Presets } from '../src/n5.ts'
const server = await preview({ preview: { host: '127.0.0.1', port: 4299, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, hasTouch: true })
  page.setDefaultTimeout(9000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.messages = []
    const post = MessagePort.prototype.postMessage
    MessagePort.prototype.postMessage = function (data, ...args) {
      if (['on', 'off', 'stop', 'patch'].includes(data?.type)) window.messages.push(data.type)
      return post.call(this, data, ...args)
    }
  })
  const panel = page.locator('.n5Panel')
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const slider = (name) => panel.getByRole('slider', { name, exact: true })
  const value = (name) => slider(name).inputValue()
  const path = async (i) => panel.locator('.n5Graph').nth(i).locator('path').last().getAttribute('d')
  const lit = (n) =>
    page.waitForFunction((count) => document.querySelectorAll('.n5Voices .lit').length === count, n)
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const screen = async (label) => {
    if (process.argv.includes('--screens'))
      await page.screenshot({ animations: 'disabled', path: 'checks/v242-final-' + label + '.png' })
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await click('Spela instrument')
  await click('N-5')
  const list = panel.getByLabel('Förinställning N-5')
  assert.deepEqual(
    await list.locator('optgroup').evaluateAll((groups) => groups.map((g) => g.children.length)),
    [2, 2, 2, 2, 2, 2],
  )
  for (const { name, patch } of n5Presets) {
    await list.selectOption({ label: name })
    assert.equal(+(await value('Filterfrekvens')), patch.cutoff)
    assert.equal(await button('Bandpass').getAttribute('aria-pressed'), String(!!patch.bandpass))
  }
  await list.selectOption('0')
  await slider('Filterfrekvens').focus()
  for (const key of 'adg') await page.keyboard.down(key)
  await lit(3)
  await page.evaluate(() => (window.messages = []))
  for (const view of ['Enkelt', 'Studie', 'Avancerat', 'Studie', 'Enkelt']) {
    await click(view)
    await screen(view)
    assert.equal(await panel.locator('.n5Voices .lit').count(), 3)
    assert.equal(await list.inputValue(), '0')
  }
  assert.deepEqual(await page.evaluate(() => window.messages), [])
  const names = ['Ljushet', 'Mjukhet', 'Längd', 'Fyllighet', 'Rörelse', 'Rymd']
  assert.deepEqual(await panel.getByRole('slider').evaluateAll((els) => els.map((e) => e.ariaLabel)), names)
  const vals = []
  for (const name of names) {
    await slider(name).press('ArrowUp')
    vals.push(await value(name))
  }
  await click('Avancerat')
  for (const [i, name] of [
    'Filterfrekvens',
    'Volymkurva Anslag',
    'Volymkurva Utsläpp',
    'Suboscillator',
    'LFO-djup',
    'Rum',
  ].entries())
    assert.equal(await value(name), vals[i])
  await click('Återställ Filterfrekvens')
  assert.equal(await value('Filterfrekvens'), '1600')
  assert.equal(await value('Rum'), vals[5])
  await slider('Rum').press('Delete')
  assert.equal(await value('Rum'), '0')
  await click('Studie')
  const paths = () => Promise.all([0, 1, 2, 3].map(path))
  const before = await paths()
  await click('Pausa grafiken')
  await click('Oscillator A Sinus')
  await slider('Filterfrekvens').press('End')
  await slider('Filterkurva Anslag').press('End')
  await slider('Volymkurva Hållnivå').press('Home')
  assert.deepEqual(await paths(), before)
  await click('Fortsätt grafiken')
  const after = await paths()
  for (let i = 0; i < 4; i++) assert.notEqual(before[i], after[i])
  await lit(3)
  assert((await page.evaluate(() => window.messages)).every((m) => m === 'patch'))
  for (const key of 'adg') await page.keyboard.up(key)
  await lit(0)
  assert.equal(await page.evaluate(() => window.messages.filter((m) => m === 'off').length), 3)
  await click('Återställ klang')
  assert.equal(await list.inputValue(), '0')
  // At a quarter period, the falling Fourier convention gives a negative saw
  // and a positive triangle. Compare the plotted sum with a square oscillator.
  await click('Avancerat')
  for (const osc of ['A', 'B']) {
    await slider('Oscillator ' + osc + ' Finstämning').fill('0')
    await slider('Oscillator ' + osc + ' Nivå').press('End')
  }
  await click('Oscillator B Fyrkant')
  await click('Studie')
  const y = async () => Number((await path(0)).match(/L30 ([0-9.]+)/)[1])
  assert.equal(await y(), 32.5)
  await click('Oscillator A Triangel')
  assert.equal(await y(), 4)
  for (const view of ['Studie', 'Avancerat']) {
    await click(view)
    await click('Bandpass')
    await click('Bandpass')
    await slider('Filterform').press('Control+z')
    assert(await button('Bandpass').evaluate((el) => el === document.activeElement))
    await button('Bandpass').press('Control+y')
    await slider('Filterform').fill('0.5')
    assert.equal(await slider('Filterform').getAttribute('aria-valuetext'), 'Bandspärr 50%')
  }
  for (const width of [1024, 760, 390]) {
    await page.setViewportSize({ width, height: 720 })
    for (const view of ['Enkelt', 'Studie', 'Avancerat']) {
      await click(view)
      assert(await panel.evaluate((el) => el.clientWidth >= el.scrollWidth - 1))
      await panel.getByRole('slider').last().focus()
      assert(
        await page
          .locator('.keyboard button')
          .first()
          .evaluate((el) => {
            const r = el.getBoundingClientRect()
            return el.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 7))
          }),
      )
    }
  }
  assert.deepEqual(errors, [])
  console.log(
    '12 klanger, sex reglage, fyra pausbara kurvor, hållet ackord utan omstart, fokus och små skärmar OK',
  )
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
