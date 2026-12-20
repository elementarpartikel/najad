import { openDevice } from './openDevice.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

// Use a fresh Chrome profile and corrupt only its synthetic offline installation.
const old = process.argv.includes('--old')
const before = process.argv.includes('--before')
const outDir = old
  ? 'checks/version-0121'
  : before
    ? 'checks/version-0122'
    : process.argv.includes('--local')
      ? 'checks/sw123-dist'
      : 'dist'
const port = 4313
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext()
  const page = await ctx.newPage()
  const status = (text) => page.locator('.offline').filter({ hasText: text }).waitFor({ timeout: 60000 })
  const retry = async () => {
    await ctx.setOffline(false)
    await page.locator('.offline').click()
    await page.getByRole('button', { name: 'Försök igen' }).click()
    await page.keyboard.press('Escape')
    await status('Redo offline')
    await ctx.setOffline(true)
  }
  const verify = () =>
    page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const channel = new MessageChannel()
          const timeout = setTimeout(() => reject(Error('Inget svar från offlinekontroll')), 60000)
          channel.port1.onmessage = ({ data }) => {
            clearTimeout(timeout)
            channel.port1.close()
            resolve(data)
          }
          navigator.serviceWorker.controller.postMessage('verify', [channel.port2])
        }),
    )
  await page.goto('http://127.0.0.1:' + port)
  await status('Redo offline')
  await ctx.setOffline(true)
  await page.reload()
  await status('Redo offline')
  // An unrelated 404 is not part of the application bundle.
  await page.evaluate(() => fetch('./unknown.html').catch(() => null))
  assert.equal(await verify(), true)
  await status('Redo offline')
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await openDevice(page, old)
  await click('Kör kontroll med ljud')
  await page.getByLabel('Jag hörde basen i hörlurarna').check({ timeout: 90000 })
  const passed = page.getByText('Grundkontrollen är klar.')
  await passed.waitFor()
  const guide = await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys())[0])
    await cache.delete('./pilot.html')
    return fetch('./pilot.html?test').then(
      () => true,
      () => false,
    )
  })
  assert.equal(guide, false)
  if (old) {
    await page.waitForTimeout(500)
    assert.match(await page.locator('.offline').innerText(), /Redo offline/)
    console.log('0.12.1 behöll Redo offline efter saknad guide')
    assert.equal(await verify(), false)
  }
  await status('Kontrollera offline')
  if (old) assert(await passed.isVisible())
  else await passed.waitFor({ state: 'detached' })
  await page.keyboard.press('Escape')
  await retry()
  assert(await page.evaluate(() => fetch('./pilot.html').then((r) => r.ok)))
  // A correct hash alone is insufficient. Module scripts require JavaScript MIME.
  const rejected = await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys())[0])
    const url = document.querySelector('script[type=module]').src
    const source = await cache.match(url)
    await cache.put(url, new Response(source.body, { headers: { 'Content-Type': 'text/html' } }))
    return import(url + '?test').then(
      () => false,
      () => true,
    )
  })
  assert.equal(rejected, true)
  assert.equal(await verify(), old)
  if (old) console.log('0.12.1 godkände en JS-modul med rätt hash men fel MIME som Chrome vägrade köra')
  else {
    await status('Kontrollera offline')
    await retry()
    await page.reload()
    await status('Redo offline')
    assert.equal(await verify(), true)
    console.log('Saknad guide och felaktig modultyp upptäcks, reparation och omladdning offline OK')
    // Keep every key present when retrying, including a different unreadable
    // asset. A count-only retry would immediately approve the broken package.
    await page.evaluate(async () => {
      const cache = await caches.open((await caches.keys())[0])
      const guide = await cache.match('./pilot.html')
      await cache.delete('./pilot.html')
      await fetch('./pilot.html').catch(() => undefined)
      await cache.put('./pilot.html', guide)
      const icon = await cache.match('./icon.svg')
      await cache.put('./icon.svg', new Response(icon.body, { headers: { 'Content-Type': 'text/html' } }))
    })
    await status('Kontrollera offline')
    await retry()
    const iconType = () => page.evaluate(async () => (await fetch('./icon.svg')).headers.get('Content-Type'))
    assert.match(await iconType(), before ? /^text\/html/ : /^image\/svg\+xml/)
    if (!before) {
      // Check wrong type in a full scan too, independent of the repair.
      await page.evaluate(async () => {
        const cache = await caches.open((await caches.keys())[0])
        const icon = await cache.match('./icon.svg')
        await cache.put('./icon.svg', new Response(icon.body, { headers: { 'Content-Type': 'text/plain' } }))
      })
      assert.equal(await verify(), false)
      await status('Kontrollera offline')
      await retry()
      assert.match(await iconType(), /^image\/svg\+xml/)
    }
    console.log(outDir, 'SVG-typ efter reparation', await iconType())
  }
} finally {
  await browser.close()
  await server.close()
}
