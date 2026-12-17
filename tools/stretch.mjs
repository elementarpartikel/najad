import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const port = 4184
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
const page = await ctx.newPage()
const cdp = await ctx.newCDPSession(page)
await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
const errors = []
page.on('pageerror', (err) => {
  errors.push(err.message)
  console.error(err.message)
})
const by = (name) => page.getByRole('button', { name, exact: true })
const btn = (name) => by(name).click()
const shot = (name) => page.screenshot({ path: 'checks/' + name + '.png' })
const field = (name) => page.getByLabel(name, { exact: true })
const exportFile = async (name) => {
  await btn('Exportera')
  const [f] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    page.getByText(name, { exact: true }).click(),
  ])
  return fs.readFileSync(await f.path())
}
const save = () => exportFile('Najad-projekt')
const decode = (b) => JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4))).song
const mix = () => exportFile('WAV · färdig mix')
const power = (b, at) => {
  let sum = 0
  for (let i = at; i < at + 2000; i++) sum += Math.abs(b.readInt16LE(44 + 4 * i))
  return sum / 2000
}
const fresh = async () => {
  await btn('Arkiv')
  await btn('Nytt projekt')
  await btn('Skapa nytt')
}
const rename = async (name) => {
  await btn('Byt projektnamn')
  await field('Värde').fill(name)
  await btn('Spara')
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
}
function wave() {
  const b = Buffer.alloc(44 + 44100 * 4)
  b.write('RIFF')
  b.writeUInt32LE(b.length - 8, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(44100, 24)
  b.writeUInt32LE(88200, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(b.length - 44, 40)
  for (let i = 0; i < 88200; i++)
    b.writeInt16LE(Math.round(10000 * Math.sin((i * 2 * Math.PI * 220) / 44100)), 44 + i * 2)
  return { name: 'Testton.wav', mimeType: 'audio/wav', buffer: b }
}
try {
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline').waitFor({ timeout: 60000 })
  await server.close()
  await ctx.setOffline(true)
  await page.reload()
  await page.getByText('Redo offline').waitFor()
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200))
  })
  page.setDefaultTimeout(18000)
  await fresh()
  await rename('Min testlåt')
  await page.locator('input[type=file]').first().setInputFiles(wave())
  const clip = page.locator('.clip').first()
  await clip.waitFor()
  const freq = (b) => {
    let count = 0
    const at = (i) => b.readInt16LE(44 + 4 * i)
    for (let i = 9000; i < 31050; i++) if (at(i) > 0 && at(i - 1) <= 0) count++
    return count * 2
  }
  async function edit(pitch, tempo) {
    await clip.dblclick()
    if (pitch) await field('Tonhöjd').press(pitch)
    if (tempo) await field('Ljudtempo').press(tempo)
    await shot('stretch')
    await btn('Använd på klipp')
    await page.locator('.waveEdit').waitFor({ state: 'detached' })
    const file = await mix()
    console.log('Ton', freq(file), 'Hz, längd', (file.length - 44) / 176400)
    await page.keyboard.press('Control+z')
    return file
  }
  const quick = await edit(null, 'End')
  assert(Math.abs(freq(quick) - 220) < 6)
  assert.equal(quick.length, 44 + 176400)
  for (const action of ['silence', 'cut', 'linked']) {
    await clip.dblclick()
    if (action === 'linked') {
      await btn('Länka tonhöjd och tempo')
      await field('Tonhöjd').press('End')
    } else {
      await field('Markering start').fill('0.5')
      await field('Markering slut').fill('1.5')
      await field('Redigera markering').selectOption(action)
    }
    await btn('Använd på klipp')
    await page.locator('.waveEdit').waitFor({ state: 'detached' })
    const file = await mix()
    assert.equal(file.length, 44 + (action === 'silence' ? 2 : 1) * 176400)
    assert(power(file, 5000) > 0)
    if (action === 'silence') assert.equal(power(file, 40000), 0)
    if (action === 'linked') assert(Math.abs(freq(file) - 440) < 6)
    await page.keyboard.press('Control+z')
  }
  const hi = await edit('End')
  assert(Math.abs(freq(hi) - 440) < 6)
  assert.equal(hi.length, 44 + 2 * 176400)
  const fast = await edit('End', 'End')
  assert(Math.abs(freq(fast) - 440) < 6)
  assert.equal(fast.length, 44 + 176400)
  const slow = await edit('Home', 'Home')
  assert(Math.abs(freq(slow) - 110) < 6)
  assert.equal(slow.length, 44 + 4 * 176400)
  assert.deepEqual(errors, [])
} catch (e) {
  console.log(await page.locator('.danger').allTextContents())
  await shot('edit-error')
  throw e
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
