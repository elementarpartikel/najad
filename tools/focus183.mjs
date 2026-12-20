import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0182'
  : process.argv.includes('--local')
    ? 'checks/fokus183/dist'
    : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4520, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  page.setDefaultTimeout(7500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const fx = page.locator('.fxPanel')
  const dock = page.locator('.dock [data-tool=effect]')
  const clip = page.locator('.clip').first()
  const selected = page.locator('.clip.selected')
  const search = page.getByLabel('Sök effekter')
  const active = (locator) => locator.evaluate((el) => el === document.activeElement)
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  const mismatches = () =>
    page.locator('.dock button').evaluateAll((buttons) =>
      buttons
        .filter((b) => !b.getAttribute('aria-label').toLowerCase().includes(b.textContent.trim().toLowerCase()))
        .map((b) => b.textContent.trim()),
    )
  assert.deepEqual(await mismatches(), old ? ['Beat', 'Noter', 'Form'] : [])
  const simple = page.locator('.simpleMode')
  for (const pressed of [true, false]) {
    await simple.press('Enter')
    assert.equal(await simple.getAttribute('aria-pressed'), String(pressed))
    assert.equal(await simple.getAttribute('aria-label'), old && pressed ? 'Avsluta enkelt läge' : 'Enkelt läge')
    assert.deepEqual(await mismatches(), old ? ['Beat', 'Noter', ...(pressed ? [] : ['Form'])] : [])
  }
  await page.getByLabel('Sök loopar och ljud').fill('Rain Neon')
  await button('Lägg till Rain Neon').click()
  async function check(action, target) {
    await clip.click({ position: { x: 27, y: 38 } })
    await selected.waitFor()
    await dock.press('Enter')
    await fx.waitFor()
    if (action === 'Rensa effektsökning') await search.fill('rev')
    await button(action).press('Enter')
    const body = await active(page.locator('body'))
    if (!old) assert(await active(target))
    await page.keyboard.press('Escape')
    const remains = await fx.isVisible()
    const marked = await selected.isVisible()
    console.log(action, { body, remains, marked })
    assert.deepEqual([body, remains, marked], [old, old, !old])
    if (old) await button('Stäng effektbibliotek').click()
    else assert(await active(dock))
  }
  await check('Lägg till Reverb', button('Aktivera Reverb'))
  await check('Ta bort Reverb', button('Lägg till Reverb'))
  await check('Rensa effektsökning', search)
  if (!old) {
    await dock.press('Enter')
    await button('Lägg till Reverb').click()
    await page.keyboard.press('Control+z')
    assert(await active(button('Lägg till Reverb')))
    await page.keyboard.press('Control+y')
    assert(await active(button('Aktivera Reverb')))
    // History deliberately clears the selection. Select again before testing Escape.
    await page.keyboard.press('Escape')
    assert(await active(dock))
    await clip.press('Enter')
    await selected.waitFor()
    await dock.press('Enter')
    await button('Lägg till Delay').click()
    const delay = page.locator('.processor').filter({ hasText: 'Delay' })
    await delay.locator('summary').press('Enter')
    await delay.getByText('Flytta upp').press('Enter')
    assert(await active(button('Aktivera Delay')))
    await search.fill('EQ')
    await button('Ta bort Delay').click()
    assert(await active(search))
    await page.keyboard.press('Escape')
    assert(await active(dock))
    assert(await selected.isVisible())
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
