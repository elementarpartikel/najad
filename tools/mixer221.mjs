import { chromium } from 'playwright-core'
import { createServer, preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const old = process.argv.includes('--old')
const whole = process.argv.includes('--whole')
const seek = process.argv.includes('--seek')
const prior = process.argv.includes('--prior231')
assert(!prior || (seek && !old))
const outDir = prior
  ? 'checks/version-0231'
  : old
    ? 'checks/version-0220'
    : process.argv.includes('--isolated')
      ? 'checks/mixer221-dist/dist'
      : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4272, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
const rate = 44100
const seconds = 24
const audio = Buffer.alloc(44 + rate * seconds * 4)
audio.write('RIFF')
audio.writeUInt32LE(audio.length - 8, 4)
audio.write('WAVEfmt ', 8)
audio.writeUInt32LE(16, 16)
audio.writeUInt16LE(1, 20)
audio.writeUInt16LE(2, 22)
audio.writeUInt32LE(rate, 24)
audio.writeUInt32LE(rate * 4, 28)
audio.writeUInt16LE(4, 32)
audio.writeUInt16LE(16, 34)
audio.write('data', 36)
audio.writeUInt32LE(audio.length - 44, 40)
for (let i = 0; i < seconds * rate; i++) {
  for (const ch of [0, 1])
    audio.writeInt16LE(
      Math.round(10000 * Math.sin((i * 2 * Math.PI * (220 + ch * 110)) / rate)),
      44 + 4 * i + 2 * ch,
    )
}
const page = await browser.newPage({ viewport: { width: 1024, height: 690 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('dialog', (d) => d.accept())
const button = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const field = (name) => page.getByLabel(name, { exact: true })
const ready = () => page.locator('.offline.ok').waitFor({ state: 'attached', timeout: 90000 })
const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor({ state: 'attached' })
const archive = async () => {
  await click('Exportera')
  const [f] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  const b = await readFile(await f.path())
  return JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4))).song
}
try {
  const app = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
  })
  let buffer
  try {
    globalThis.indexedDB = { open: () => ({}) }
    const { fresh, track, clip } = await app.ssrLoadModule('/src/music.ts')
    const { archive } = await app.ssrLoadModule('/src/storage.ts')
    const sound = {
      kind: 6,
      category: 'Eget ljud',
      name: 'Ton',
      file: 'user-00000000-0000-0000-0000-000000000221',
      seconds,
    }
    const channel = (name, pan, volume, amount) => ({
      ...track(6, [clip(sound, 0, 100)], name),
      volume,
      pan,
      sends: { room: amount, echo: amount },
    })
    const song = {
      ...fresh(),
      title: 'Mixprov',
      cycle: { start: 0, end: 2 },
      tracks: [channel('A', -1, 0.8, 0.2), channel('B', 1, 0.5, 0.1)],
      assets: { [sound.file]: new Blob([audio], { type: 'audio/wav' }) },
    }
    if (whole) {
      delete song.cycle
      song.tracks[1].clips[0].len /= 2
    }
    buffer = Buffer.from(await (await archive(song)).arrayBuffer())
  } finally {
    await app.close()
  }
  await page.addInitScript(() => {
    // Read the two existing master meters without changing the signal path.
    const levels = []
    window.peaks = () =>
      levels.slice(-2).map((node) => {
        const data = new Float32Array(node.fftSize)
        node.getFloatTimeDomainData(data)
        return Math.max(...data.map(Math.abs))
      })
    const create = AudioContext.prototype.createAnalyser
    AudioContext.prototype.createAnalyser = function () {
      const node = create.call(this)
      levels.push(node)
      return node
    }
    window.offsets = []
    window.starts = 0
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext) {
        window.starts++
        window.offsets.push(args[1] ?? 0)
      }
      return start.apply(this, args)
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Mixprov.najad',
    mimeType: 'application/octet-stream',
    buffer,
  })
  await page.locator('.title').getByText('Mixprov', { exact: true }).waitFor()
  await saved()
  const check = async (label, left, right) => {
    const peaks = await page.waitForFunction(
      ([a, b]) => {
        const [x, y] = window.peaks()
        const ok = (v, level) => (level === 0 ? v < 0.003 : v > level * 0.7 && v < level * 1.35)
        return ok(x, a) && ok(y, b) && [x, y]
      },
      [left, right],
      { timeout: 6500 },
    )
    console.log(label, await peaks.jsonValue())
  }
  await click('Spela')
  await check('Båda', 0.23, 0.145)
  await click('Tysta A')
  await check('Tyst A', 0, 0.145)
  await click('Tysta A')
  await click('Solo A')
  await check('Solo A', 0.23, 0)
  await click('Solo A')
  await field('Volym A').press('Home')
  await check('A på noll', 0, 0.145)
  await field('Volym A').press('End')
  await check('A på max', 0.29, 0.145)
  await click('Spårmeny A')
  const running = () => page.locator('.play').getAttribute('aria-label')
  const menu = await running()
  await page.keyboard.press('Escape')
  assert.equal(await running(), old ? 'Spela' : 'Pausa')
  if (old) await click('Spela')
  await check('Stängd meny', 0.29, 0.145)
  await button('Spårmeny A').press('Enter')
  await button('Ta bort spår').press('Enter')
  const focus = await page.evaluate(
    () => document.activeElement.getAttribute('aria-label') || document.activeElement.tagName,
  )
  assert.equal(focus, old ? 'BODY' : 'Spårmeny B')
  const removed = await running()
  console.log({ menu, removed })
  if (old) {
    assert.equal(menu, 'Spela')
    assert.equal(removed, 'Spela')
  } else {
    assert.equal(menu, 'Pausa')
    assert.equal(removed, 'Pausa')
    await check('B kvar', 0, 0.145)
    assert.equal(await page.evaluate(() => window.starts), 2)
    await click('Stoppa')
  }
  await click('Ångra (Ctrl+Z)')
  await button('Solo A').waitFor()
  await saved()
  await page.reload()
  await ready()
  const restored = await archive()
  assert.deepEqual(
    restored.tracks.map((t) => [t.name, t.volume, t.pan, t.sends]),
    [
      ['A', 1, -1, { room: 0.2, echo: 0.2 }],
      ['B', 0.5, 1, { room: 0.1, echo: 0.1 }],
    ],
  )
  assert.equal(restored.tracks[0].clips[0].sound.file, restored.tracks[1].clips[0].sound.file)
  await click('Solo A')
  await click('Upprepa loopområde')
  await click('Spela')
  await check('Ensam A', 0.29, 0)
  const width = () => page.locator('.region.active').evaluate((el) => parseFloat(el.style.width))
  const original = await width()
  await click('Spårmeny A')
  await click('Ta bort spår')
  if (old) await click('Spela')
  await check('B efter solo', 0, 0.145)
  if (whole) {
    assert.equal(await width(), old ? original / 2 : original)
  } else {
    const count = await page.evaluate(() => window.starts)
    await page.waitForFunction((n) => window.starts >= n + 2, count, {
      timeout: 5500,
    })
    await check('B vid upprepning', 0, 0.145)
  }
  if (seek) {
    const count = await page.evaluate(() => window.starts)
    // Below the loop handles. A repeated loop starts at zero and cannot satisfy this check.
    await page.locator('.ruler .numbers').click({ position: { x: 18, y: 34 } })
    await page.waitForFunction((n) => window.offsets.slice(n).some((offset) => offset > 0), count, {
      timeout: 5000,
    })
    await check('B efter sökning', 0, 0.145)
    const next = await width()
    console.log('Sökning i aktiv loop', { whole, original, next })
    assert(Math.abs(next - (whole && !prior ? original / 2 : original)) < 0.01)
  }
  await click('Stoppa')
  assert(Math.abs((await width()) - (whole ? original / 2 : original)) < 0.01)
  await saved()
  await page.reload()
  await ready()
  assert.deepEqual((await archive()).tracks, [restored.tracks[1]])
  await click('Spela')
  await check('B efter omstart', 0, 0.145)
  await click('Spårmeny B')
  await click('Ta bort spår')
  await button('Spela').waitFor()
  assert(await page.evaluate((old) => document.activeElement.matches(old ? 'body' : '.addTrack'), old))
  assert.deepEqual(errors, [])
  console.log(outDir, 'OK')
} catch (e) {
  console.error(
    errors,
    await page.evaluate(() => window.peaks?.()),
    (await page.locator('body').innerText()).slice(-400),
  )
  throw e
} finally {
  await browser.close()
  await server.close()
}
