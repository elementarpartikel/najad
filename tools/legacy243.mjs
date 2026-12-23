import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { fixture, encode, decode, audio } from './legacy243Fixture.mjs'

// Use the original apps on the same origin. Block workers to ensure the selected
// build is running, and use fresh profiles for the two independent imports.
const browser = await chromium.launch({ channel: 'chrome' })
const profile = () => browser.newContext({ serviceWorkers: 'block' })
const errors = []
async function run(ctx, outDir, action) {
  const server = await preview({
    build: { outDir },
    preview: { host: '127.0.0.1', port: 4382, strictPort: true },
  })
  const page = await ctx.newPage()
  page.on('pageerror', (err) => errors.push(err.message))
  page.setDefaultTimeout(30000)
  const ready = () => page.locator('.clip').nth(1).waitFor()
  const upload = (buffer) =>
    page.locator('input[accept=".najad"]').setInputFiles({
      name: 'Tagningar.najad',
      mimeType: 'application/x-najad',
      buffer,
    })
  const save = async (label = 'Najad-projekt') => {
    await page.getByRole('button', { name: 'Exportera', exact: true }).click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText(label, { exact: true }).click(),
    ])
    return readFile(await download.path())
  }
  try {
    await page.goto(server.resolvedUrls.local[0])
    const script = await page.locator('script[type="module"]').first().getAttribute('src')
    assert((await readFile(outDir + '/index.html', 'utf8')).includes('"' + script + '"'), outDir)
    return await action({ page, ready, upload, save })
  } finally {
    await page.close()
    await server.close()
  }
}

try {
  const ctx = await profile()
  const before = 'checks/version-0242'
  const h = fixture()
  const modern = { ...h.song, version: 2 }
  const wav = await run(ctx, before, async ({ page, upload, ready, save }) => {
    await upload(encode({ ...h, appVersion: '0.24.2', song: modern }))
    await ready()
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    assert.deepEqual(decode(await save()).header.song, modern)
    const bytes = await save('WAV · färdig mix')
    assert(bytes.subarray(44).some(Boolean))
    return bytes
  })
  const old = await run(ctx, 'checks/version-0183', async ({ ready, save }) => {
    await ready()
    const bytes = await save()
    // A slow release of the previous tab's Web Lock can trigger the older
    // app's protected copy. Verify that even that title survives import.
    const title = decode(bytes).header.song.title
    if (title === h.song.title + ' (flikkopia)') h.song.title = modern.title = title
    assert.deepEqual(decode(bytes), { header: h, sound: audio })
    return bytes
  })
  await ctx.close()
  await run(await profile(), before, async ({ page, upload }) => {
    await upload(old)
    await page.getByText('Kunde inte öppna filen som ett Najad-projekt.', { exact: true }).waitFor()
    assert.equal(await page.locator('.clip').count(), 0)
    console.log('0.24.2 avvisade den intakta v1-filen från 0.18.3.')
  })
  const target = process.env.NAJAD_WEB ?? 'dist'
  await run(await profile(), target, async ({ page, upload, ready, save }) => {
    await upload(old)
    await ready()
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    const { header, sound } = decode(await save())
    assert.deepEqual(header.song, modern)
    assert.deepEqual(header.index, h.index)
    assert(sound.equals(audio))
    assert((await save('WAV · färdig mix')).equals(wav))
    console.log(header.appVersion, 'återläste båda klippen, samma inspelning, v2 och identisk WAV.')
  })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
