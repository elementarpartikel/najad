import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const server = await preview({
  build: {
    outDir: old ? 'checks/version-0150' : process.env.NAJAD_ACCESS_BUILD || 'dist',
  },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const key = (name) => page.keyboard.press(name)
  const focused = (locator) => locator.evaluate((el) => el === document.activeElement)
  const exposed = (locator) =>
    locator.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    })
  const library = button('Ljudbibliotek')
  const search = page.getByRole('textbox', { name: 'Sök loopar och ljud' })
  const panel = page.locator('aside')
  const closed = () => panel.waitFor({ state: 'detached' })
  const ready = () => page.locator('.offline.ok').waitFor({ state: 'attached', timeout: 90000 })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await page.context().setOffline(true)
  await server.close()
  await page.reload()
  await ready()
  await button('Stäng ljudbibliotek').press('Enter')
  await closed()
  assert.equal(await focused(library), !old)
  await button('Öppna tillgänglighet').press('Enter')
  for (const name of ['Större text och knappar i menyer', 'Hög kontrast']) await page.getByLabel(name).check()
  await key('Escape')
  await page.locator('dialog').waitFor({ state: 'detached' })
  for (const [width, height] of [
    [1024, 650],
    [683, 384],
    [512, 325],
  ]) {
    await page.setViewportSize({ width, height })
    await page.locator('.simpleMode').press('Enter')
    const templates = button('Musikmallar')
    await templates.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Musikmallar' })
    await dialog.waitFor()
    const choices = page.locator('.templates button')
    assert.equal(await choices.count(), 6)
    for (let i = 0; i < 6; i++) {
      await key('Tab')
      assert(await focused(choices.nth(i)))
      assert(await exposed(choices.nth(i)))
    }
    await key('Escape')
    await dialog.waitFor({ state: 'detached' })
    assert(await focused(templates))
    await library.press('Enter')
    await panel.waitFor()
    if (!old) {
      assert(await focused(search))
      assert(await exposed(search))
      assert.equal(await page.getByRole('complementary', { name: 'Ljudbibliotek' }).count(), 1)
    }
    const list = page.locator('.sounds')
    const available = await list.evaluate((el) => el.clientHeight)
    console.log(width, height, 'Höjd på ljudlistan', available)
    if (old && width < 800) assert(available < 20)
    else assert(available >= 58)
    if (old) {
      await button('Stäng ljudbibliotek').press('Enter')
      await closed()
      continue
    }
    await search.fill('Boom Bap')
    const add = button('Lägg till Boom Bap')
    for (let i = 0; !(await focused(add)) && i < 16; i++) await key('Tab')
    assert(await focused(add))
    assert(await exposed(add))
    await key(width === 512 ? 'Enter' : 'Escape')
    await closed()
    assert(await focused(library))
  }
  if (!old) await page.locator('.clip').first().waitFor()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
