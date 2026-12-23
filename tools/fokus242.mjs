import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0241' : process.argv.includes('--isolated') ? 'checks/fokus242' : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4371, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const key = (k) => page.keyboard.press(k)
  async function focus(expected, lost = true) {
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    const active = page.locator(':focus')
    const label = await page.evaluate(() => document.activeElement.outerHTML.slice(0, 130))
    if (old && lost) assert(label.startsWith('<body'), label)
    else {
      assert.equal(await expected.and(active).count(), 1, label)
      assert(await expected.isEnabled(), label)
    }
  }
  await page.goto(server.resolvedUrls.local[0])
  await button('Spela instrument').click()
  const undo = button('Ångra toner')
  const redo = button('Gör om toner')
  const notes = () => page.locator('.noteBlock').evaluateAll((els) => els.map((el) => el.ariaLabel).sort())
  await button('C5, steg 1').click()
  await undo.press('Enter')
  await focus(redo)
  assert.deepEqual(await notes(), [])
  await redo.press('Enter')
  await focus(undo)
  await button('Rensa').press('Enter')
  await focus(undo)
  assert.deepEqual(await notes(), [])
  await undo.press('Enter')
  await button('C5, steg 5').click()
  const original = ['Ton C5, steg 1.00', 'Ton C5, steg 5.00']
  const shifted = ['Ton C5, steg 1.00', 'Ton C♯5, steg 6.00'].sort()
  assert.deepEqual(await notes(), original)
  const panel = button('N-5')
  await panel.click()
  await button('Enkelt').focus()
  await key('ArrowUp')
  await key('ArrowRight')
  await panel.click()
  assert.deepEqual(await notes(), old ? shifted : original)
  await panel.click()
  await button('Enkelt').focus()
  await key('Control+d')
  await button('Redigera noter · ' + (old ? 3 : 2)).waitFor()
  await key('Control+a')
  await key('Backspace')
  if (!old) await key('Delete')
  await button('Redigera noter · ' + (old ? 0 : 2)).click()
  assert.deepEqual(await notes(), old ? [] : original)
  if (!old) assert.equal(await page.locator('.noteBlock.picked').getAttribute('aria-label'), original[1])
  if (old) {
    await button('C5, steg 1').click()
    await button('C5, steg 5').click()
  }
  await button(original[1]).press('Enter')
  await key('ArrowUp')
  await key('ArrowRight')
  assert.deepEqual(await notes(), shifted)
  await key('Control+d')
  assert.equal((await notes()).length, 3)
  await key('Control+a')
  await key('Delete')
  assert.deepEqual(await notes(), [])
  await key('Control+z')
  assert.equal((await notes()).length, 3)
  await panel.click()
  const cutoff = page.getByRole('slider', { name: 'Filterfrekvens', exact: true })
  const before = await cutoff.inputValue()
  await cutoff.press('End')
  const after = await cutoff.inputValue()
  assert.notEqual(after, before)
  await button('Enkelt').focus()
  await key('Control+z')
  assert.equal(await cutoff.inputValue(), before)
  await key('Control+y')
  assert.equal(await cutoff.inputValue(), after)
  await button('Enkelt').focus()
  await button('Lägg till i låten').click()
  await page.locator('.showCurves').first().click()
  const lane = page.locator('.automationLane')
  const points = lane.locator('button')
  for (const target of ['Volym', 'Filterfrekvens']) {
    await page.locator('.autoRow select').selectOption(target)
    for (let i = 0; i < 3; i++) {
      await lane.press('Enter')
      await focus(points.nth(i), false)
    }
    const last = await points.last().getAttribute('aria-description')
    await points.nth(1).press('Delete')
    await focus(points.nth(1), false)
    assert.equal(await points.nth(1).getAttribute('aria-description'), last)
    await key('Backspace')
    await focus(lane)
    assert.equal(await points.count(), 1)
    await points.first().press('Delete')
    await focus(lane)
    assert.equal(await points.count(), 0)
    await lane.press('Enter')
    await focus(points.first(), false)
    await button('Rensa kurva').press('Enter')
    await focus(lane)
    assert.equal(await points.count(), 0)
  }
  assert.deepEqual(errors, [])
  console.log(outDir, 'N-5, notkommandon, historik, Rensa samt fokus i volym- och filterkurvor OK')
} finally {
  await browser.close()
  await server.close()
}
