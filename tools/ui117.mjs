import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0116' : 'dist' },
  preview: { port: 4264, host: '127.0.0.1', strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const key = (k) => page.keyboard.press(k)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:4264/')
  await page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 60000 })
  await page.context().setOffline(true)
  await page.reload()
  page.setDefaultTimeout(old ? 30000 : 10000)
  const notes = Array.from({ length: 15 }, (_, i) => [1 + (i % 3), 48 + Math.floor(i / 3), 1])
  const clip = {
    id: 'c',
    start: 0,
    offset: 0,
    len: 8,
    sound: { name: 'Kort', category: 'Test', kind: 2, beats: 1, notes },
  }
  const track = {
    id: 't',
    name: 'Piano',
    kind: 2,
    volume: 0.8,
    pan: 0,
    mute: false,
    solo: false,
    clips: [clip, { ...clip, id: 'late', start: 96000 }],
  }
  const song = { title: 'Prov', version: 1, master: 0.8, bpm: 100, tracks: [track] }
  const data = Buffer.from(JSON.stringify({ song, index: [] }))
  const prefix = Buffer.from('NAJ1....')
  prefix.writeUInt32LE(data.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Prov.najad',
    mimeType: 'application/x-najad',
    buffer: Buffer.concat([prefix, data]),
  })
  await page.locator('.clip').first().waitFor()

  const barCount = await page.locator('.numbers > span').count()
  console.log('Antal utskrivna taktnummer i en tidslinje på 24 008 takter', barCount)
  if (old) assert.equal(barCount, 24008)
  else assert(barCount > 0 && barCount <= 96)
  const scroll = (end) =>
    page.locator('.timeline').evaluate((v, end) => (v.scrollLeft = end ? v.scrollWidth : 0), end)
  const aligned = async (label, index) => {
    const number = page.locator('.numbers').getByText(label, { exact: true })
    await number.waitFor()
    const pos = await number.boundingBox()
    const clip = await page.locator('.clip').nth(index).boundingBox()
    assert(
      pos && clip && Math.abs(pos.x - clip.x) < 1 && pos.x > 0 && pos.x < 1366,
      JSON.stringify({ pos, clip }),
    )
  }
  await aligned('1', 0)
  await scroll(true)
  await aligned('24001', 1)
  await btn('Zooma in').click()
  await scroll(true)
  await aligned('24001', 1)
  await scroll(false)
  await aligned('1', 0)
  const first = page.locator('.clip').first()
  await btn('Dela klipp (S)').click()
  await first.click()
  await page.waitForFunction(() => document.querySelectorAll('.clip').length === 3)
  await key('Control+z')
  await page.waitForFunction(() => document.querySelectorAll('.clip').length === 2)
  await first.focus()
  await key('Enter')
  assert.equal(await first.getAttribute('aria-pressed'), 'true')
  await key('F2')
  await page.locator('dialog[open]').waitFor()
  await key('Escape')
  await page.locator('dialog[open]').waitFor({ state: 'hidden' })
  assert.deepEqual(errors, [])
  console.log('Offline, lång tidslinje, zoom, delning, ångra och F2 OK')
} finally {
  await browser.close()
  await server.close()
}
