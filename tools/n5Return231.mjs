import { preview } from 'vite'
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

// Both fixtures were generated locally by checks/demo230.mjs with synthetic notes.
function fixture(ext, sha256) {
  const b = readFileSync('checks/Sista-farjan-N5.' + ext)
  assert.equal(createHash('sha256').update(b).digest('hex'), sha256)
  return b
}
const buffer = fixture('najad', '0f536816a33fc5c7dbaffb30315d29df7415ea040e95cad49585c276e8792409')
const before = fixture('wav', 'a25e49cc44ee22fd861992899f29268ed1f1a250eec23da7c014740fe7de6222')
const header = (b) => JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4)))
const original = header(buffer)
assert.equal(original.appVersion, '0.23.0')
const host = await preview({ preview: { host: '127.0.0.1', port: 4287, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(host.resolvedUrls.local[0])
  await page.locator('.offline.ok').waitFor({ timeout: 90000 })
  await host.close()
  await page.context().setOffline(true)
  await page.reload()
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Sista-farjan-N5.najad',
    mimeType: 'application/octet-stream',
    buffer,
  })
  await page.locator('.clip').nth(5).waitFor()
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await page.reload()
  await page.locator('.clip').nth(5).waitFor()
  async function download(name) {
    await page.getByRole('button', { name: 'Exportera', exact: true }).click()
    const [file] = await Promise.all([
      page.waitForEvent('download', { timeout: 90000 }),
      page.getByText(name, { exact: true }).click(),
    ])
    return readFileSync(await file.path())
  }
  const after = header(await download('Najad-projekt'))
  assert.deepEqual(after.song, original.song)
  const wav = await download('WAV · färdig mix')
  assert.equal(wav.length, before.length)
  let delta = 0
  for (let i = 44; i < wav.length; i += 2)
    delta = Math.max(delta, Math.abs(wav.readInt16LE(i) - before.readInt16LE(i)))
  assert(delta <= 2, 'Skillnad i PCM ' + delta)
  assert.deepEqual(errors, [])
  console.log('Sista färjan offline', original.appVersion, after.appVersion, { delta, bytes: wav.length })
} finally {
  await browser.close()
  if (host.httpServer.listening) await host.close()
}
