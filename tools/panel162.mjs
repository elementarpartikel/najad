import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0161'
  : process.argv.includes('--local')
    ? 'checks/panel162/dist'
    : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4473, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  for (const [tool, label, selector] of [
    ['text', 'Textstudio', '.notebook'],
    ['effect', 'Effektbibliotek', '.fxPanel'],
    ['mix', 'Mixer', '.console'],
  ]) {
    const opener = page.locator('.dock [data-tool=' + tool + ']')
    const panel = page.locator(selector)
    const close = btn('Stäng ' + label.toLowerCase())
    await opener.press('Enter')
    await panel.waitFor()
    if (!old) {
      assert.equal(await panel.getAttribute('aria-label'), label)
      assert.ok(await panel.evaluate((p) => p.contains(document.activeElement)))
    }
    await close.press('Enter')
    await panel.waitFor({ state: 'detached' })
    const restored = await opener.evaluate((o) => o === document.activeElement)
    await opener.press('Enter')
    if (tool === 'effect') {
      await btn('Lägg till ett spår först').press('Enter')
      await page.locator('dialog[open]').waitFor()
      await page.keyboard.press('Escape')
      await page.locator('dialog[open]').waitFor({ state: 'detached' })
      assert.ok(await panel.isVisible())
    }
    await close.press('Escape')
    const remains = await panel.isVisible()
    console.log(outDir, tool, { restored, remains })
    assert.equal(restored, !old)
    assert.equal(remains, old)
    if (remains) await close.click()
  }
  await page.evaluate(() => {
    document.documentElement.classList.add('largeRead')
    const estimate = Promise.withResolvers()
    navigator.storage.persisted = async () => false
    navigator.storage.estimate = () => estimate.promise
    window.resolveStorage = () => estimate.resolve({ quota: 1024 ** 3, usage: 901 * 1024 ** 2 })
  })
  await page.locator('.offline').click()
  const status = page.locator('dialog p[role="status"]')
  await status.evaluate((p) => (p.style.width = '200px'))
  const start = await status.boundingBox()
  await page.evaluate(() => window.resolveStorage())
  await page.getByText(/Lite utrymme kvar/).waitFor()
  const end = await status.boundingBox()
  console.log(outDir, 'storage', start.height, end.height)
  assert.equal(start.height === end.height, !old)
  await page.keyboard.press('Escape')
  await page.evaluate(() => document.documentElement.classList.remove('largeRead'))
  for (const name of ['.export', '.simpleMode']) {
    const button = page.locator('.headerEnd ' + name)
    if (name === '.simpleMode') await button.press('Enter')
    await button.focus()
    const outline = await button.evaluate((b) => getComputedStyle(b).outlineColor)
    assert.equal(outline, old ? 'rgb(255, 216, 130)' : 'rgb(7, 22, 40)')
    if (name === '.simpleMode') await button.press('Enter')
  }
  await click('Ackordverktyg')
  await page.getByLabel('Ackordinstrument').selectOption('Poly Pluck')
  await click('C – G – Am – F')
  await click('Lägg till ackordspår')
  await page.locator('.keyBtn').click()
  await page.locator('select[name=key]').selectOption('D moll')
  await click('Spara')
  const selected = page.locator('.clip.selected')
  await page
    .locator('.clip')
    .first()
    .click({ position: { x: 27, y: 38 } })
  await selected.waitFor()
  await page.locator('.dock [data-tool=effect]').press('Enter')
  await page.getByLabel('Spår för effekter').press('Escape')
  assert.ok(await selected.isVisible())
  assert.ok(await page.locator('.fxPanel').isVisible())
  await btn('Stäng effektbibliotek').press('Escape')
  assert.equal(await selected.isVisible(), !old)
  if (old) await click('Stäng effektbibliotek')
  await click(old ? 'Noteditor' : 'Noter – Noteditor')
  const title = page.locator('.scorePage > span')
  assert.match(await title.innerText(), /F · C · Dm · B♭/)
  await click('Paus')
  const changed = await title.innerText()
  console.log(outDir, changed)
  assert.match(changed, old ? /C · G · Am · F/ : /Redigerade ackord/)
  await page.evaluate(() => {
    window.print = () => {
      window.printedTitle = document.querySelector('.printedScore > span').textContent
      window.dispatchEvent(new Event('afterprint'))
    }
  })
  await click('Skriv ut noter')
  assert.equal(await page.evaluate(() => window.printedTitle), changed)
  await click('Ångra not')
  assert.match(await title.innerText(), /F · C · Dm · B♭/)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
