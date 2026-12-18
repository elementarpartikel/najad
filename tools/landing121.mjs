import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { extname } from 'node:path'

const old = process.argv.includes('--old')
const root = old ? 'checks/review-0120/landing/' : 'landing/'
const local = 'http://127.0.0.1:4298/'
const headers = Object.fromEntries(
  [...readFileSync(root + 'netlify.toml', 'utf8').matchAll(/^\s*([A-Z][A-Za-z-]+) = "([^"]+)"/gm)].map(
    ([, k, v]) => [k, v],
  ),
)
const types = {
  '.html': 'text/html;charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.route('**/*', (route) => {
    const url = route.request().url(),
      file = url.slice(local.length) || 'index.html'
    if (!url.startsWith(local) || !file.match(/^[a-z0-9._-]+$/i)) {
      errors.push(url)
      return route.abort()
    }
    return route.fulfill({
      body: readFileSync(root + 'site/' + file),
      headers,
      contentType: types[extname(file)],
    })
  })
  await page.addInitScript(() => {
    window.devices = []
    window.AudioContext = class extends AudioContext {
      constructor() {
        if (window.blocked) throw Error('Enhet saknas')
        super()
        window.devices.push(this)
      }
    }
  })
  await page.goto(local)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  if (!old) assert.equal(await page.evaluate(() => document.activeElement.id), 'innehall')
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
  // Simulate a hidden tab where drawing stops. The actual audio device still runs.
  await page.evaluate(() => {
    window.realFrame = window.requestAnimationFrame
    window.requestAnimationFrame = () => 1
    document.getElementById('play').click()
  })
  await page.waitForFunction(
    () => window.devices[0]?.state === 'running',
    {},
    { polling: 100, timeout: 6000 },
  )
  await page.waitForFunction(
    () => window.devices[0].currentTime >= 12 || window.devices[0].state === 'closed',
    {},
    { polling: 100, timeout: 20000 },
  )
  const state = await page.evaluate(() => [
    window.devices[0].state,
    document.getElementById('play').textContent,
  ])
  console.log('Utan bildrutor', state)
  if (old) assert.deepEqual(state, ['running', 'Stoppa exempel'])
  else {
    assert.deepEqual(state, ['closed', 'Spela exempel'])
    await page.evaluate(() => {
      window.blocked = true
      document.getElementById('play').click()
    })
    assert.match(await page.locator('#hint').textContent(), /Kunde inte spela/)
    await page.evaluate(() => {
      window.blocked = false
      window.requestAnimationFrame = window.realFrame
      document.getElementById('play').click()
      document.getElementById('play').click()
      document.getElementById('play').click()
    })
    await page.waitForFunction(
      () => window.devices[1]?.state === 'closed' && window.devices[2]?.currentTime > 0.1,
      {},
      { polling: 100, timeout: 6000 },
    )
    assert.equal(await page.locator('#play').textContent(), 'Stoppa exempel')
    await page.locator('#play').click()
    await page.waitForFunction(() => window.devices.every((device) => device.state === 'closed'))
    assert.equal(await page.locator('#play').textContent(), 'Spela exempel')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
