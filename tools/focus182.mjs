import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0181'
  : process.argv.includes('--local')
    ? 'checks/fokus182/dist'
    : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4513, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(7500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const dock = (name) => page.locator('.dock [data-tool=' + name + ']')
  const fx = page.locator('.fxPanel')
  const fromTrack = page.locator('.trackFx')
  const fromMix = page.locator('.strip .insert')
  const add = page.locator('.addTrack')
  const active = (el) => el.evaluate((n) => n === document.activeElement)
  async function pointer(control) {
    await control.click()
    if (control === add)
      await page.locator('dialog').getByRole('button', { name: 'Effektbibliotek', exact: true }).click()
    await fx.waitFor()
    assert.equal(await fx.evaluate((el) => el.contains(document.activeElement)), !old)
    await page.keyboard.press('Escape')
    assert.equal(await fx.isVisible(), old)
    if (old) await button('Stäng effektbibliotek').click()
    else assert(await active(control))
  }
  const enterPanel = async (control) => {
    await control.press('Enter')
    if (control === add)
      await page
        .locator('dialog')
        .getByRole('button', { name: 'Effektbibliotek', exact: true })
        .press('Enter')
    await fx.waitFor()
    return fx.evaluate((el) => el.contains(document.activeElement))
  }
  async function check(control, label, viaEscape = true) {
    const entered = await enterPanel(control)
    await button('Stäng effektbibliotek').press(viaEscape ? 'Escape' : 'Enter')
    await fx.waitFor({ state: 'detached' })
    const restored = await active(control)
    console.log(label, { entered, restored, body: await active(page.locator('body')) })
    assert.equal(entered, !old || label === 'docka')
    assert.equal(restored, !old || label === 'docka')
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  for (const name of ['Rain Neon', 'Marimba Groove']) {
    await page.getByLabel('Sök loopar och ljud').fill(name)
    await button('Lägg till ' + name).click()
  }
  await check(dock('effect'), 'docka')
  await check(fromTrack.first(), 'spår')
  await check(add, 'lägg till', false)
  await dock('mix').press('Enter')
  await check(fromMix.nth(1), 'mixer')
  await pointer(fromMix.first())
  await pointer(dock('effect'))
  if (!old) {
    assert(await enterPanel(fromTrack.first()))
    assert(await enterPanel(fromMix.nth(1)))
    await page.keyboard.press('Escape')
    assert(await active(fromMix.nth(1)))
    assert(await enterPanel(fromTrack.first()))
    await dock('text').press('Enter')
    assert(await page.locator('.notebook').evaluate((el) => el.contains(document.activeElement)))
    await page.keyboard.press('Escape')
    assert(await active(dock('text')))
  }
  await button('Enkelt läge').click()
  assert.equal(await dock('effect').count(), 0)
  await check(fromTrack.first(), 'enkelt spår')
  await check(add, 'enkelt lägg till')
  await pointer(fromTrack.first())
  await pointer(add)
  if (!old) {
    // Drop the original opener without closing the effects panel.
    await button('Avsluta enkelt läge').click()
    await dock('mix').press('Enter')
    assert(await enterPanel(fromMix.first()))
    await dock('mix').press('Enter')
    await button('Stäng effektbibliotek').press('Escape')
    assert(await active(dock('effect')))
  } else await button('Avsluta enkelt läge').click()

  await dock('drums').press('Enter')
  await button('Trummix').click()
  const level = page.locator('.editor').getByLabel('Volym Bastrumma', { exact: true })
  const before = await level.inputValue()
  await level.focus()
  // Pointer leaves this window before pointerup/cancel or lostpointercapture.
  await level.dispatchEvent('pointerdown', { button: 0, bubbles: true })
  await level.fill('45')
  await level.fill('60')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await level.press('ArrowLeft')
  assert.notEqual(await level.inputValue(), '60')
  await level.press('Control+z')
  console.log('Efter ångra vid avbrutet drag', await level.inputValue())
  assert.equal(await level.inputValue(), old ? before : '60')
  if (!old) {
    await level.press('Control+z')
    assert.equal(await level.inputValue(), before)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
