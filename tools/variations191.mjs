import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0190' : (process.env.NAJAD_WEB ?? 'dist') },
  preview: { host: '127.0.0.1', port: 47195, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const open = async () => {
    await button('Ackordverktyg').press('Enter')
    await button('Variationer').press('Enter')
  }
  const project = async () => {
    await button('Exportera').click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const data = await readFile(await download.path())
    return JSON.parse(data.subarray(8, 8 + data.readUInt32LE(4))).song
  }
  await page.addInitScript(() =>
    localStorage.setItem(
      'najad-access-v1',
      JSON.stringify({ moreContrast: true, largeRead: true, still: true }),
    ),
  )
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  page.setDefaultTimeout(12000)
  await button('Enkelt läge').click()
  const sound = {
    kind: 2,
    name: 'C',
    category: 'Ackord',
    beats: 4,
    notes: [48, 52, 55].map((n) => [0, n, 15.8]),
  }
  const clips = [{ id: 'piano1', start: 0, len: 48, offset: 0, sound }]
  const song = {
    version: 1,
    title: 'Tolv',
    bpm: 120,
    master: 0.8,
    meter: '4/4',
    tracks: [{ id: 'piano', kind: 2, name: 'Källa', mute: true, volume: 0.8, solo: false, pan: 0, clips }],
  }
  const payload = Buffer.from(JSON.stringify({ song, index: [] }))
  const header = Buffer.from('NAJ1....')
  header.writeUInt32LE(payload.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Tolv.najad',
    mimeType: 'application/x-najad',
    buffer: Buffer.concat([header, payload]),
  })
  await page.locator('.title').getByText(song.title, { exact: true }).waitFor()
  await saved()
  const before = await project()
  await open()
  const locks = page.locator('.variationBars button')
  await locks.first().press('Enter')
  assert.equal(await locks.first().getAttribute('aria-pressed'), 'true')
  for (const width of [1024, 512, 320]) {
    await page.setViewportSize({ width, height: 650 })
    const sizes = await page
      .locator('.partPages button')
      .evaluateAll((buttons) => buttons.map((b) => [b.clientWidth, b.scrollWidth]))
    const contrast = await locks.first().evaluate((b) => {
      function luminance(rgb) {
        const [r, g, blue] = rgb.match(/\d+/g).map((part) => {
          const x = Number(part) / 255
          return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
        })
        return r * 0.2126 + g * 0.7152 + blue * 0.0722 + 0.05
      }
      const ink = luminance(getComputedStyle(b.querySelector('strong')).color)
      const bg = luminance(getComputedStyle(b).backgroundColor)
      return Math.max(ink, bg) / Math.min(ink, bg)
    })
    console.log(width, 'sidknappar bredd/text', sizes, 'låst ackord kontrast', contrast.toFixed(2))
    assert.equal(sizes.length, 2)
    assert.equal(
      sizes.every(([button, text]) => button >= text),
      !old,
    )
    assert.equal(contrast >= 4.5, !old)
  }
  await locks.first().press('Enter')
  const turn = async (label, heading) => {
    const control = button(label)
    await control.press('Enter')
    await page.getByText(heading, { exact: true }).waitFor()
    assert(await control.isDisabled())
    // Native disabled controls can lose focus on the next frame.
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    const focused = await control.evaluate((b) => b.matches(':focus-visible'))
    assert.equal(focused, !old, label)
    if (!old) {
      await page.keyboard.press('Enter')
      assert.equal(await page.locator('.variation .partHeading span').innerText(), heading)
      await page.keyboard.press('Tab')
      const next = label === 'Nästa' ? locks.first() : button('Nästa')
      assert(await next.evaluate((b) => b.matches(':focus-visible')))
    }
  }
  await turn('Nästa', 'Takt 9–12 av 12')
  await turn('Föregående', 'Takt 1–8 av 12')
  await page.setViewportSize({ width: 1024, height: 650 })
  await button('Med förslag').press('Enter')
  await page.keyboard.press('Escape')
  assert.deepEqual(await project(), before)
  await open()
  await locks.nth(7).press('Space')
  await button('Nästa').press('Enter')
  await page.getByText('Takt 9–12 av 12', { exact: true }).waitFor()
  await locks.first().tap()
  await page.locator('.variationBars button[aria-pressed=true]').first().waitFor()
  await button('Prova igen').press('Enter')
  const variants = () => locks.locator('small:last-child').allTextContents()
  assert.deepEqual(await variants(), ['Variant 1', 'Variant 2', 'Variant 2', 'Variant 2'])
  await button('Föregående').press('Enter')
  assert.deepEqual(await variants(), [...Array(7).fill('Variant 2'), 'Variant 1'])
  await button('Lägg till basspår').press('Enter')
  await saved()
  const after = await project()
  assert.deepEqual(after.tracks[0], before.tracks[0])
  const [a, b] = after.tracks[1].clips
  assert.deepEqual([a.len, b.start, b.len], [32, 32, 16])
  assert.deepEqual(
    a.sound.notes.filter(([x]) => x >= 112).map(([x]) => x),
    [112, 120],
  )
  assert.deepEqual(
    b.sound.notes.filter(([x]) => x < 32).map(([x]) => x),
    [0, 8, 16, 20, 24, 28],
  )
  await button('Ångra (Ctrl+Z)').click()
  assert.deepEqual(await project(), before)
  await button('Gör om (Ctrl+Y)').click()
  await saved()
  await page.reload()
  await ready()
  assert.deepEqual((await project()).tracks, after.tracks)
  assert.deepEqual(errors, [])
  console.log(
    old
      ? '0.19.0 bekräftar kontrastfel, textspill och förlorat fokus. Avbrott och lås fungerar.'
      : 'Enkelt läge, kontrast, sidbyte, avbrott och lås över klippgränsen offline OK',
  )
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
