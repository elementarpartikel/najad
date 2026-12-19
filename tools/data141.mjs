import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const port = 4322
const server = await preview({
  build: { outDir: old ? 'checks/version-0140' : 'dist' },
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const clip = page.locator('.clip').first()
  const key = page.locator('.keyBtn')
  const label = () => clip.locator('.clipTitle').innerText()
  const history = page.locator('.revisionList>div')

  await page.goto('http://127.0.0.1:' + port + '/')
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await click('Lägg till Strandlinje · Melodi')
  assert.match(await label(), /Am/)
  // Successive project key changes must not fall under the one-minute debounce for minor edits.
  for (const root of ['D', 'F', 'G']) {
    await key.click()
    await page.locator('select[name=key]').selectOption(root + ' moll')
    await click('Spara')
    await saved()
    assert.match(await label(), new RegExp(root + 'm'))
  }
  await key.click()
  await page.locator('input[name=autoLoops]').uncheck()
  await click('Spara')
  await saved()
  // Saving without editing notes used to remove key and pack on every piano roll visit.
  await clip.press('F2')
  await click('Spara ändringar')
  await saved()
  await page.reload()
  await ready()
  const caption = await label()
  await click('Visa versionshistorik')
  await history.first().waitFor()
  const labels = await history.locator('b').allTextContents()
  console.log({ old, caption, labels })
  if (old) {
    assert.doesNotMatch(caption, /Gm/)
    assert(labels.includes('Före tempo- eller taktbyte'))
    assert(!labels.includes('Före tonartsbyte'))
  } else {
    assert.match(caption, /Gm/)
    assert.equal(labels.filter((name) => name === 'Före tonartsbyte').length, 3)
    assert.equal(labels.filter((name) => name === 'Före ändrad loopanpassning').length, 1)
    assert(!labels.includes('Före tempo- eller taktbyte'))
    const lastKey = history.filter({ hasText: 'Före tonartsbyte' }).first()
    page.once('dialog', (d) => d.accept())
    await lastKey.getByRole('button', { name: 'Återställ', exact: true }).click()
    await page.locator('dialog').waitFor({ state: 'detached' })
    assert.match(await key.innerText(), /F moll/)
    assert.match(await label(), /Fm/)
    await click('Ångra (Ctrl+Z)')
    assert.match(await key.innerText(), /G moll/)
    assert.match(await label(), /Gm/)
    await key.click()
    assert.equal(await page.locator('input[name=autoLoops]').isChecked(), false)
    await page.locator('select[name=meter]').selectOption('3/4')
    await click('Spara')
    await saved()
    await click('Visa versionshistorik')
    await history.first().waitFor()
    assert.match(await history.first().innerText(), /Före tempo- eller taktbyte/)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
