import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

// 0.23.1 can turn off N-5 but retains the newer monitor level as an unknown field.
// Each stage runs in a new profile so only the downloaded archive can carry the song.
const previous = fileURLToPath(new URL('../checks/version-0231', import.meta.url))
const browser = await chromium.launch({ channel: 'chrome' })
const header = (data) => JSON.parse(data.subarray(8, 8 + data.readUInt32LE(4)))
async function roundtrip(outDir, buffer) {
  const server = await preview({
    build: { outDir },
    preview: { host: '127.0.0.1', port: 4293, strictPort: true },
  })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(10000)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  try {
    await page.goto(server.resolvedUrls.local[0])
    if (!buffer) {
      await click('Spela instrument')
      await page.locator('[data-note="60"] [data-pos="0"]').click()
      await click('N-5')
      await page.getByLabel('Instrumentvolym', { exact: true }).fill('37')
      await click('Lägg till i låten')
    } else {
      await page.locator('input[accept=".najad"]').setInputFiles({
        name: 'Retur.najad',
        mimeType: 'application/octet-stream',
        buffer,
      })
      const clip = page.locator('.clip')
      const error = page.getByText('Projektet innehåller en ogiltig instrumentvolym.', { exact: true })
      await clip.or(error).first().waitFor()
      assert(await clip.isVisible(), 'En kvarlämnad instrumentvolym blockerade hela projektet')
      if (outDir === previous) {
        await clip.press('F2')
        await click('Använd klippklanger')
        await click('Spara ändringar')
      } else {
        await saved()
        await page.reload()
        await clip.waitFor()
      }
    }
    await saved()
    await click('Exportera')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const data = await readFile(await download.path())
    const { song, appVersion } = header(data)
    const track = song.tracks[0]
    console.log(
      appVersion,
      song.version,
      track.instrument?.id,
      track.instrumentLevel,
      track.clips[0].sound.level,
    )
    assert.deepEqual(errors, [])
    return data
  } finally {
    await page.context().close()
    await server.close()
  }
}
try {
  const first = await roundtrip('dist')
  const initial = header(first).song
  assert.equal(initial.version, 4)
  assert.equal(initial.tracks[0].instrumentLevel, 0.37)
  assert.equal(initial.tracks[0].clips[0].sound.level, 0.37)
  const second = await roundtrip(previous, first)
  const { appVersion, song } = header(second)
  assert.equal(appVersion, '0.23.1')
  assert.equal(song.version, 1)
  assert.equal(song.tracks[0].instrument, undefined)
  assert.equal(song.tracks[0].instrumentLevel, 0.37)
  assert.deepEqual(song.tracks[0].clips, initial.tracks[0].clips)
  const restored = header(await roundtrip('dist', second)).song
  delete song.tracks[0].instrumentLevel
  assert.deepEqual(restored, song)
  console.log('N-5 via 0.23.1 och klippklanger, hela låten bevarad efter omladdning')
} finally {
  await browser.close()
}
