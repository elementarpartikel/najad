import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0210' : 'dist' },
  preview: { host: '127.0.0.1', port: 4250, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
try {
  page.setDefaultTimeout(45000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  await page.addInitScript(() => {
    // Hold permission and vary which request receives a stream first.
    window.jobs = []
    window.starts = []
    const ctx = () => (window.generator ??= new AudioContext())
    navigator.mediaDevices.getUserMedia = () =>
      new Promise((resolve, reject) => {
        const n = window.jobs.length
        const item = {
          deny: () => reject(new DOMException('Nekad', 'NotAllowedError')),
          allow: async () => {
            const ac = ctx()
            await ac.resume()
            const out = ac.createMediaStreamDestination(),
              gain = ac.createGain(),
              osc = ac.createOscillator()
            gain.gain.value = 0.15
            osc.frequency.value = 220 + 10 * n
            osc.connect(gain).connect(out)
            osc.start()
            item.track = out.stream.getAudioTracks()[0]
            resolve(out.stream)
          },
        }
        window.jobs.push(item)
      })
    const start = MediaRecorder.prototype.start
    MediaRecorder.prototype.start = function (...args) {
      window.starts.push(window.jobs.findIndex((j) => j.track === this.stream.getAudioTracks()[0]))
      window.lastRecorder = this
      return start.apply(this, args)
    }
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (...args) {
      if (window.hold) {
        window.delayed = () => post.apply(this, args)
        return
      }
      return post.apply(this, args)
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  const request = async (n, panel = false) => {
    if (panel) {
      await click('Redigera')
      await click('Tagningar')
      await click('Spela in ny tagning')
    } else await click('Spela in')
    await page.waitForFunction((n) => window.jobs.length === n + 1, n)
  }
  const release = (n) => page.evaluate((n) => window.jobs[n].allow(), n)
  const ended = (n) => page.waitForFunction((n) => window.jobs[n].track.readyState === 'ended', n)
  const starts = () => page.evaluate(() => window.starts)
  const done = async () => {
    await btn('Avsluta inspelning').waitFor()
    await page.waitForTimeout(700)
    await click('Stoppa')
    await page.locator('.clip').first().waitFor()
    await page.getByText('Sparat lokalt', { exact: true }).waitFor({ state: 'attached' })
  }
  const archive = async () => {
    await click('Exportera')
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Najad-projekt', { exact: true }).click(),
    ])
    const bytes = await readFile(await file.path())
    return JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4)))
  }
  async function checkLead(n) {
    await page.locator('.takeStudio').waitFor()
    await click('Stäng')
    const recording = async () => (await archive()).song.tracks[0].clips[0]
    const before = await recording()
    assert(before.takeLead > 0)
    const first = page.locator('.clip').first()
    await first.click()
    await page.keyboard.press('F2')
    await click('Använd på klipp')
    const edited = await recording()
    assert.notEqual(before.sound.file, edited.sound.file)
    assert.equal(edited.sound.category, old ? 'Eget ljud' : 'Tagning')
    assert.equal(edited.takeLead, old ? undefined : before.takeLead)
    await page.keyboard.press('Control+z')
    assert.deepEqual(await recording(), before)
    await first.click()
    await click('Sångstudio')
    await click('Bearbeta röst')
    await click('Använd sång')
    const vocals = await recording()
    assert.notEqual(before.sound.file, vocals.sound.file)
    assert.equal(vocals.sound.category, old ? 'Egen sång' : 'Tagning')
    assert.equal(vocals.takeLead, old ? undefined : before.takeLead)
    await first.click()
    await request(n, true)
    await release(n)
    await done()
    await page.locator('.takeStudio').waitFor()
    await click('Stäng')
    const { song } = await archive()
    const take = song.tracks.at(-1).clips[0]
    assert(take.takeLead > 0)
    const origin = take.start - (take.takeLead * song.bpm) / 60
    assert(Math.abs(origin - (old ? before.start : 0)) < 1e-7)
    console.log('F2, ångra, Sångstudio och omtag med -250 ms. Start i slag', origin)
  }
  await page.evaluate(() => localStorage.setItem('najad-recording-adjustment', '-250'))
  await request(0, true)
  assert.equal(await btn('Stoppa').isDisabled(), old)
  await page.keyboard.press('Escape')
  if (old) {
    assert(await btn('Spela in').isDisabled())
    await release(0)
    await btn('Avsluta inspelning').waitFor()
    assert.deepEqual(await starts(), [0])
    await done()
    await checkLead(1)
    console.log('0.21.0 kunde inte avbryta väntan, sent svar startade inspelning även efter Escape')
  } else {
    await request(1)
    await click('Stoppa')
    await request(2, true)
    await release(2)
    await btn('Avsluta inspelning').waitFor()
    await release(0)
    await ended(0)
    await page.evaluate(() => window.jobs[1].deny())
    assert(await btn('Avsluta inspelning').isVisible())
    await done()
    await ended(2)
    assert.deepEqual(await starts(), [2])
    await checkLead(3)
    assert.equal(await page.locator('.clip').count(), 2)
    await request(4)
    await page.keyboard.press('Escape')
    await click('Arkiv')
    await click('Öppna exempellåt')
    await click('Öppna')
    await page.locator('.clip').nth(4).waitFor()
    await release(4)
    await ended(4)
    assert.deepEqual(await starts(), [2, 3])
    await request(5)
    await page.evaluate(() => (window.hold = true))
    await release(5)
    await page.waitForFunction(() => !!window.delayed)
    await click('Stoppa')
    await ended(5)
    await page.evaluate(() => {
      window.hold = false
      window.delayed()
    })
    await click('Spela')
    await btn('Pausa').waitFor()
    await click('Stoppa')
    assert.deepEqual(await starts(), [2, 3])
    const h = await archive()
    assert.equal(h.index.length, 0)
    assert(!h.song.tracks.some((t) => t.clips.some((c) => c.sound.category === 'Tagning')))
    console.log(
      'Escape och Stoppa före behörighet, sent ja och nej, nytt omtag, projektbyte och stopp under ljudförberedelse OK',
    )
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
