import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0150' : 'dist' },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const key = (k) => page.keyboard.press(k)
  const menu = page.locator('.dropdown')
  const file = button('Arkiv')
  const cdp = await page.context().newCDPSession(page)
  const props = async () => {
    const { nodes } = await cdp.send('Accessibility.getFullAXTree')
    return Object.fromEntries(
      nodes
        .filter(
          (n) =>
            n.role?.value === 'button' &&
            ['Byt projektnamn', 'Installation och offline', 'Ändra tempo', 'Tonart', 'Taktart'].includes(
              n.name.value,
            ),
        )
        .map((n) => [n.name.value, n.description?.value || '']),
    )
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  const before = await props()
  await button('Lägg till Boom Bap').click()
  const clip = page.locator('.clip').first()
  await clip.focus()
  await key('Enter')
  const selected = () => page.locator('.srStatus').first().textContent()
  const selection = await selected()
  assert(selection)
  const focused = () => file.evaluate((b) => document.activeElement === b)
  await file.focus()
  await key('Enter')
  await key('Tab')
  await key('Escape')
  const escape = { arkiv: await focused(), retained: (await selected()) === selection }
  await file.focus()
  await key('Enter')
  const last = menu.locator('button').last()
  await last.focus()
  await key('Tab')
  const left = await menu.isVisible()
  console.log({ old, before, escape, left })
  if (old) {
    assert.deepEqual(escape, { arkiv: false, retained: false })
    assert(left)
  } else {
    assert.deepEqual(before, {
      'Byt projektnamn': 'Namnlöst projekt',
      'Installation och offline': 'Redo offline',
      Tonart: 'Ingen tonart',
      'Ändra tempo': '100 BPM',
      Taktart: '4/4',
    })
    assert.deepEqual(escape, { arkiv: true, retained: true })
    assert(!left)
    await button('Musikmallar').click()
    await page.locator('.templates button').filter({ hasText: 'Fyra popackord' }).click()
    await page.locator('dialog').waitFor({ state: 'detached' })
    const after = await props()
    assert.equal(after['Byt projektnamn'], 'Fyra popackord')
    assert.equal(after['Ändra tempo'], '108 BPM')
    assert.equal(after.Tonart, 'C dur')
    await file.focus()
    await key('Enter')
    await key('Tab')
    await key('Enter')
    await page.getByRole('dialog', { name: 'Mina projekt' }).waitFor()
    await key('Escape')
    await page.locator('dialog').waitFor({ state: 'detached' })
    assert(await focused())
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
