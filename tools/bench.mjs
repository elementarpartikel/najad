import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const old = process.argv.includes('--old')
const production = process.argv.includes('--production') && !old
const server = await preview({
  build: { outDir: old ? 'checks/version-05' : 'dist' },
  preview: { host: '127.0.0.1', port: 4196, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 690 } })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  if (production) await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  page.setDefaultTimeout(90000)
  const by = (name) => page.getByRole('button', { name, exact: true })
  const btn = (name) => by(name).click()
  await page.goto('http://127.0.0.1:4196/')
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  await ctx.setOffline(true)
  if (!old) {
    await btn('Arkiv')
    await btn('Öppna exempellåt')
    await btn('Öppna')
  }
  await btn('Exportera')
  const [f] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const b = fs.readFileSync(await f.path())
  const header = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4)))
  const tracks = header.song.tracks
  const size = process.argv.includes('--large') ? 12 : 8
  header.song.tracks = Array.from({ length: size }, (_, i) => {
    const t = tracks[i % tracks.length]
    return {
      ...t,
      id: 't' + i,
      volume: 0.22,
      clips: Array.from({ length: size }, (_, j) => ({
        ...t.clips[j % t.clips.length],
        id: 'c' + i + '-' + j,
        start: j * 8,
        len: 8,
      })),
    }
  })
  if (production) {
    header.song.sections = Array.from({ length: size }, (_, i) => ({
      id: 's' + i,
      name: 'Del ' + i,
      color: i % 8,
      lyrics: 'Test med sångtext',
      chords: 'Am',
      bars: 2,
    }))
    header.song.mastering = { profile: 1, amount: 0.7, normalize: true }
    header.song.lesson = {
      id: 'test',
      done: [],
      task: { title: 'Test', focus: 'Spela', minutes: 10, steps: ['Spela'] },
    }
  }
  const body = Buffer.from(JSON.stringify(header)),
    intro = b.subarray(0, 8)
  intro.writeUInt32LE(body.length, 4)

  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles({
      name: 'stress.najad',
      mimeType: 'application/octet-stream',
      buffer: Buffer.concat([intro, body]),
    })
  await btn('Öppna')
  await page
    .locator('.clip')
    .nth(size * size - 1)
    .waitFor()
  if (production) {
    await btn('Till studion')
    await btn('Textstudio')
    await page.getByLabel('Följ låten').check()
    await page.locator('.app.lean').waitFor()
    await by('Spela').focus()
  }
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await page.waitForTimeout(700)
  const start = Date.now()
  await btn('Spela')
  await by('Pausa').waitFor()
  const play = Date.now() - start
  await page.waitForTimeout(1500)
  assert.notEqual(await page.locator('.timer').textContent(), '00:00:00')
  const result = {
    version: old ? '0.5' : JSON.parse(fs.readFileSync('package.json')).version,
    production,
    clips: await page.locator('.clip').count(),
    svgNotes: await page.locator('.clip svg rect').count(),
    nodes: await page.locator('*').count(),
    playMs: play,
  }
  if (production) {
    assert.equal(await page.getByLabel('Låttext', { exact: true }).inputValue(), 'Test med sångtext')
    assert((await page.locator('.levels i').first().getAttribute('style')).includes('scaleX('))
  }
  console.log(result)
  fs.mkdirSync('checks', { recursive: true })
  fs.writeFileSync(
    'checks/bench-' + result.version + '-' + size + (production ? '-production' : '') + '.json',
    JSON.stringify(result),
  )
} finally {
  await browser.close()
  await server.close()
}
