import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const port = 4333
const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0130' : 'dist' },
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-fake-device-for-media-stream'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const ready = () =>
    page.getByText('Redo offline', { exact: true }).waitFor({ state: 'attached', timeout: 90000 })
  const status = (text) => page.locator('.pilotPanel').getByText(text).waitFor()
  const pilot = async () => {
    await ready()
    await click('Arkiv')
    await page.locator('.dropdown').getByText('Lärarverktyg').click()
    await click('Pilot')
  }
  const check = async () => {
    const run = button('Kör kontroll med ljud')
    await run.press('Enter')
    const focused = await run.evaluate((el) => document.activeElement === el)
    assert.equal(focused, !old, 'Behåll fokus under kontrollen')
    await page.getByLabel('Jag hörde basen i hörlurarna').check({ timeout: 90000 })
  }
  await page.goto('http://127.0.0.1:' + port)
  await ready()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await click('Gitarrstudio')
  await page.evaluate(() => {
    const Device = AudioContext
    window.restoreDevice = () => {
      window.AudioContext = Device
    }
    window.AudioContext = class extends Device {
      constructor() {
        throw new DOMException('Ljudenhet saknas', 'NotSupportedError')
      }
    }
  })
  await page.locator('button[title="Lyssna på strängen"]').first().click()
  if (old) assert.match(errors.shift(), /Ljudenhet saknas/)
  else {
    await page.getByText(/Ljudenheten kunde inte starta/).waitFor()
    await click('Starta stämapparat')
    await page.getByText(/Ljudenheten kunde inte starta/).waitFor()
  }
  await page.evaluate(() => window.restoreDevice())
  await page.locator('button[title="Lyssna på strängen"]').first().click()
  await page.keyboard.press('Escape')
  await pilot()
  await check()
  await click('Förbered omstartsprov')
  await status('Provmarkören är sparad')
  await page.reload()
  await pilot()
  await status('Provmarkören finns kvar')
  await check()
  await page.setViewportSize({ width: 768, height: 650 })
  const style = await page.evaluate(async () => {
    const root = document.documentElement
    const css = (s) => getComputedStyle(document.querySelector(s))
    const primary = css('.pilotReport button').backgroundColor
    root.classList.add('largeRead', 'moreContrast', 'still')
    const heights = Array.from(document.querySelectorAll('.teacher .studyTabs button'), (b) => b.offsetHeight)
    return {
      primary,
      heights,
      type: ['dt', 'dd', '.kicker'].map((s) => parseFloat(css('.pilotPanel ' + s).fontSize)),
      link: css('.pilotPanel a').outlineStyle,
      restart: css('.restartCheck [role=status]').color,
      value: document.querySelector('.pilotPanel meter').getAttribute('aria-valuetext'),
    }
  })
  console.log('Pilot vid 768 px', style)
  if (old) assert(style.type.some((n) => n < 16))
  else {
    assert(style.type.every((n) => n >= 16))
    assert.equal(new Set(style.heights).size, 1)
    assert.notEqual(style.primary, 'rgb(128, 84, 234)')
    assert.notEqual(style.link, 'none')
    assert.notEqual(style.restart, 'rgb(255, 255, 255)')
    assert(style.value)
  }
  const confirm = 'Bekräfta omstart utan wifi'
  await page.setViewportSize({ width: 1280, height: 720 })
  const clear = 'Rensa provmarkör'
  const failOnce = (method) =>
    page.evaluate((method) => {
      const proto = IDBObjectStore.prototype
      const original = proto[method]
      proto[method] = function (key, ...args) {
        if (key === 'pilot:restart') {
          proto[method] = original
          throw new DOMException('Prov', 'UnknownError')
        }
        return original.call(this, key, ...args)
      }
    }, method)
  await failOnce('get')
  await click(confirm)
  await status('Kunde inte hantera provmarkören')
  if (!old) {
    const color = await page
      .locator('.restartCheck [role=status]')
      .evaluate((el) => getComputedStyle(el).color)
    assert.equal(color, 'rgb(255, 212, 153)')
  }
  assert.equal(await button(confirm).isVisible(), !old)
  assert.equal(await button('Förbered omstartsprov').isVisible(), old)
  if (old) {
    await page.reload()
    await pilot()
    await check()
  }
  await click(confirm)
  await status('Omstartsprovet är klart')
  if (!old) {
    await failOnce('delete')
    await click(clear)
    await status('Kunde inte hantera provmarkören')
    const [download] = await Promise.all([page.waitForEvent('download'), click('Hämta provrapport')])
    assert.match(readFileSync(await download.path(), 'utf8'), /Omstartsprov – .*bekräftad av användaren/)
  }
  // Queue a competing writer immediately behind the delete. Its value must
  // not be mistaken for the return value of the transaction we just ran.
  await page.evaluate(
    (version) => {
      const proto = IDBObjectStore.prototype
      const remove = proto.delete
      proto.delete = function (key) {
        const result = remove.call(this, key)
        if (key === 'pilot:restart') {
          proto.delete = remove
          const write = this.transaction.db.transaction('session', 'readwrite')
          write.objectStore('session').put({ version, created: Date.now(), bootId: 'other' }, key)
          write.oncomplete = () => {
            window.competingDone = true
          }
        }
        return result
      }
    },
    old ? '0.13.0' : JSON.parse(readFileSync('package.json')).version,
  )
  await click(clear)
  await page.waitForFunction(() => window.competingDone)
  await status(old ? 'Provmarkören är sparad' : 'Provmarkören är borttagen')
  if (!old) {
    await click('Förbered omstartsprov')
    await status('En annan flik har ändrat provmarkören')
  }
  console.log('Återförsök efter läsfel och atomiskt rensningsbesked', !old)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
