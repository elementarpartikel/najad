import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const server = await preview({
  build: {
    outDir: old ? 'checks/version-0241' : (process.env.NAJAD_WEB ?? 'dist'),
  },
  preview: { host: '127.0.0.1', port: 4373, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(7000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  async function archive() {
    await saved()
    await click('Exportera')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const bytes = await readFile(await download.path())
    return JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song
  }
  await page.goto(server.resolvedUrls.local[0])
  await click('Spela instrument')
  await click('N-5')
  await click('Skapa N-5-spår')
  const blank = await archive()
  assert.equal(blank.version, 4)
  await click('Spela N-5 på N-5')
  await click('Använd klippklanger')
  const save = page.locator('.edBottom .primary')
  assert.equal(await save.isDisabled(), old)
  console.log('Tomt spår', await save.textContent(), {
    disabled: await save.isDisabled(),
  })
  if (!old) {
    await click('Spara spårklang')
    await saved()
    await page.reload()
    const after = await archive()
    assert.equal(after.tracks.length, 1)
    assert.equal(after.tracks[0].name, 'Synth')
    assert.equal(after.tracks[0].instrument, undefined)
    assert.deepEqual(after.tracks[0].clips, [])
    assert.equal(after.version, 1)
  } else await page.reload()

  const sound = {
    name: 'C',
    kind: 2,
    voice: 'Flygel',
    category: 'Ackord',
    beats: 4,
    notes: [48, 52, 55].map((n) => [0, n, 16]),
  }
  const clips = [{ id: 'piano1', start: 0, len: 4, offset: 0, sound }]
  const song = {
    ...blank,
    title: 'Komp',
    tracks: [{ ...blank.tracks[0], kind: 2, name: 'Piano', clips }],
  }
  const payload = Buffer.from(JSON.stringify({ song, index: [] }))
  const header = Buffer.from('NAJ1....')
  header.writeUInt32LE(payload.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Komp.najad',
    mimeType: 'application/x-najad',
    buffer: Buffer.concat([header, payload]),
  })
  await click('Öppna')
  await page.locator('.title').getByText(song.title, { exact: true }).waitFor()
  async function cover(n5) {
    await saved()
    await click('Mina projekt')
    const color = await page
      .locator('.active .cover > div')
      .first()
      .evaluate((el) => el.style.color)
    console.log({ n5, color })
    assert.equal(color, n5 && !old ? 'rgb(245, 137, 185)' : 'rgb(255, 191, 105)')
    await page.keyboard.press('Escape')
  }
  async function replace(n5, voice) {
    await page.locator('.clip').first().click()
    await click('Ackordverktyg')
    await click('Variationer')
    const panel = page.locator('.variation')
    await panel.getByLabel('Stämma').selectOption('Komp')
    const instrument = panel.locator('.variationVoice select')
    const check = panel.getByLabel('Ersätt bara markerat klipp')
    const hint = panel.getByText(/N-5.*Använd klippklanger/)
    assert.equal(await hint.count(), 0)
    await check.check()
    console.log({ n5, hint: await hint.allTextContents() })
    assert.equal(await hint.count(), Number(n5 && !old))
    if (n5 && !old) assert.match(await instrument.getAttribute('aria-describedby'), /variationN5/)
    await check.uncheck()
    assert.equal(await hint.count(), 0)
    await check.check()
    await instrument.selectOption(voice)
    await click('Ersätt markerat klipp')
    const result = await archive()
    assert.equal(result.tracks.length, 1)
    const t = result.tracks[0]
    assert.equal(!!t.instrument, n5)
    assert.equal(t.clips[0].sound.voice, voice)
    return t
  }
  await cover(true)
  const varied = await replace(true, 'Elpiano')
  await page.locator('.row.track .instrument').first().click()
  await click('Använd klippklanger')
  await click('Spara spårklang')
  const restored = (await archive()).tracks[0]
  assert.equal(restored.instrument, undefined)
  assert.equal(restored.name, 'Piano')
  assert.deepEqual(restored.clips, varied.clips)
  await cover(false)
  await replace(false, 'Flygel')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
