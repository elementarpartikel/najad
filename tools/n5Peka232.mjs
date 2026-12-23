import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0231'
  : process.argv.includes('--isolated')
    ? 'checks/peka232/dist'
    : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4292, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    hasTouch: true,
  })
  page.setDefaultTimeout(4000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const cutoff = page.getByLabel('Filterfrekvens', { exact: true })
  const hz = async () => Number(await cutoff.inputValue())
  const focused = () =>
    page.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.tagName)
  const center = async (control, id) => {
    const { x, y, width, height } = await control.boundingBox()
    return { x: x + width / 2, y: y + height * 0.75, id }
  }
  await page.goto(server.resolvedUrls.local[0])
  await click('Spela instrument')
  await click('N-5')
  const focus = []
  for (const name of ['Ångra N-5', 'Gör om toner', /^Redigera noter/, 'Använd klippklanger']) {
    await button(name).press('Enter')
    await page.waitForFunction(
      (label) =>
        (document.activeElement.getAttribute('aria-label') ?? document.activeElement.tagName) === label,
      old ? 'BODY' : 'N-5',
    )
    focus.push(await focused())
  }
  console.log({ focus })
  assert.deepEqual(focus, Array(4).fill(old ? 'BODY' : 'N-5'))
  await click('N-5')
  const initial = await hz()
  const dial = await center(cutoff, 2)
  const move = (offset, steps = 1) => page.mouse.move(dial.x + offset, dial.y, { steps })
  await move(0)
  await page.mouse.down()
  await move(40, 6)
  const coarse = await hz()
  await page.keyboard.down('Shift')
  await move(42)
  const fine = await hz()
  await page.keyboard.up('Shift')
  await move(44)
  const normal = await hz()
  await page.mouse.up()
  console.log({ initial, coarse, fine, normal })
  assert.ok(coarse > initial)
  assert.ok(old ? fine < coarse : fine - coarse === 20 && Math.abs(normal - fine - 210) <= 10)
  await click('Ångra N-5')
  assert.equal(await hz(), initial)
  await cutoff.press('ArrowUp')
  assert.equal(await hz(), initial + 10)
  await page.keyboard.press('Control+z')
  assert.equal(await hz(), initial)
  assert.equal(await focused(), 'Filterfrekvens')
  await click('Steginmatning')
  await page.keyboard.press('a')
  await click(/^Steginmatning/)
  await button('Redigera noter · 1').waitFor()
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const key = await center(page.locator('.keyboard button:not(.black)').first(), 1)
  await touch('touchStart', [key])
  await touch('touchStart', [key, dial])
  await touch('touchMove', [key, { ...dial, x: dial.x + 20 }])
  await touch('touchEnd', [key])
  await page.locator('.keyboard [aria-pressed=true]').waitFor({ state: 'hidden' })
  for (let i = 21; i <= 80; i++) await touch('touchMove', [{ ...dial, x: dial.x + i }])
  await touch('touchEnd', [])
  const last = await hz()
  assert.ok(last > initial + 6000)
  await click('Ångra N-5')
  const undo = await hz()
  console.log({ last, undo })
  assert.equal(undo === initial, !old)
  await button('Redigera noter · 1').waitFor()
  if (old) {
    for (let i = 1; i < 40; i++) await click('Ångra N-5')
    assert.ok(await button('Ångra N-5').isDisabled())
    await button('Redigera noter · 1').waitFor()
  } else {
    await click('Ångra N-5')
    await button('Redigera noter · 0').waitFor()
    await click('Gör om N-5')
    await click('Gör om N-5')
    assert.equal(await hz(), last)
    await button('Redigera noter · 1').waitFor()
  }
  await click('Använd klippklanger')
  await click('Syntstudio')
  await page.getByLabel('Förinställning', { exact: true }).selectOption({ label: 'Digital · Prisma' })
  await click('Fördjupning')
  const filter = page.getByLabel('Filter', { exact: true })
  const start = await filter.inputValue()
  await filter.scrollIntoViewIfNeeded()
  const box = await filter.boundingBox()
  const slide = (fraction) =>
    page.mouse.move(box.x + box.width * fraction, box.y + box.height / 2, {
      steps: 8,
    })
  await slide(0.25)
  await page.mouse.down()
  await slide(0.45)
  assert.notEqual(await filter.inputValue(), start)
  await page.keyboard.press('Control+z')
  assert.equal(await filter.inputValue(), start)
  await slide(0.75)
  await page.mouse.up()
  assert.notEqual(await filter.inputValue(), start)
  await click('Ångra toner')
  assert.equal(await filter.inputValue(), start)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
