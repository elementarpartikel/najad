import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const old = process.argv.includes('--old')
const port = 4332
const server = await preview({
  build: { outDir: old ? 'checks/version-0130' : 'dist' },
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-fake-device-for-media-stream'] })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.setDefaultTimeout(12000)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const ready = () => page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 90000 })
  const wait = (text) => page.getByRole('region', { name: 'Mikrofonprov' }).getByText(text).waitFor()
  await page.goto('http://127.0.0.1:' + port + '/')
  await ready()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  // Use real Web Audio nodes and MediaStreamTracks, with a synthetic source only.
  await page.evaluate(() => {
    const mock = (window.mock = { mode: 'deny', calls: 0, tracks: [], devices: [] })
    const Device = AudioContext
    window.AudioContext = class extends Device {
      constructor() {
        super({ sampleRate: 48000 })
        mock.contexts = (mock.contexts || 0) + 1
      }
      get currentTime() {
        return mock.mode === 'frozen' ? 0 : super.currentTime
      }
      resume() {
        if (mock.mode === 'blocked') return Promise.reject(new DOMException('Prov', 'NotAllowedError'))
        if (mock.mode === 'pending') return new Promise(() => {})
        return super.resume()
      }
      createAnalyser() {
        const node = super.createAnalyser()
        if (mock.mode === 'burst') {
          // A loud 140 ms opening transient followed by quiet background.
          // Four short syllables separated by pauses must still register.
          const at = performance.now()
          node.getFloatTimeDomainData = (samples) => {
            mock.length = samples.length
            const ms = performance.now() - at
            const level = ms <= 140 ? 0.6 : mock.speaking && ++mock.callsAfterSpeech % 2 ? 0.07 : 0.002
            for (let i = 0; i < samples.length; i++) samples[i] = i % 2 ? level : -level
          }
        }
        return node
      }
    }
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      mock.calls++
      mock.constraints = constraints
      if (mock.mode === 'deny') throw new DOMException('Privat provnamn', 'NotAllowedError')
      const source = new Device()
      const tone = source.createOscillator()
      const gain = source.createGain()
      const target = source.createMediaStreamDestination()
      gain.gain.value = 0
      tone.connect(gain).connect(target)
      tone.start()
      mock.volume = (value) => {
        gain.gain.value = value
      }
      mock.tracks.push(target.stream.getAudioTracks()[0])
      if (mock.mode === 'muted') Object.defineProperty(mock.tracks.at(-1), 'muted', { value: true })
      mock.devices.push(source)
      if (mock.mode === 'late')
        await new Promise((resolve) => {
          mock.grant = resolve
        })
      return target.stream
    }
  })
  async function report(state, file = 'ej genomfört') {
    const [download] = await Promise.all([page.waitForEvent('download'), click('Hämta provrapport')])
    const text = readFileSync(await download.path(), 'utf8')
    assert(text.includes('Mikrofon – ' + state), text)
    assert(text.includes('Provfil – ' + file), text)
    assert(!text.includes('Privat provnamn'))
  }
  async function closed() {
    await page.waitForFunction(() => window.mock.tracks.every((track) => track.readyState === 'ended'))
    await page.evaluate(async () => {
      await Promise.all(window.mock.devices.splice(0).map((ac) => ac.close()))
    })
  }
  async function start(mode) {
    await page.evaluate((mode) => {
      window.mock.mode = mode
    }, mode)
    await click('Testa mikrofon')
  }
  await click('Arkiv')
  await page.locator('.dropdown').getByText('Lärarverktyg').click()
  await click('Pilot')
  await click('Kör kontroll med ljud')
  await page.getByLabel('Jag hörde basen i hörlurarna').check({ timeout: 90000 })
  assert.equal(await page.evaluate(() => window.mock.calls), 0)
  await report('ej genomfört')
  await start('deny')
  await wait('Åtkomst nekad')
  await report('misslyckat')
  assert.deepEqual(
    await page.evaluate(() => window.mock.constraints),
    old
      ? { audio: true }
      : { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } },
  )
  await start('burst')
  await wait('Tala nu.')
  await page.evaluate(() => {
    window.mock.callsAfterSpeech = 0
    window.mock.speaking = true
  })
  await wait(old ? 'Ingen tydlig signal.' : 'Mikrofonen tog emot en tydlig signal.')
  await closed()
  assert.equal(await page.evaluate(() => window.mock.length), old ? 1024 : 2048)
  await start('muted')
  await wait(old ? 'Tala nu.' : 'Mikrofonen är tystad')
  if (old) await click('Avbryt mikrofonprov')
  await closed()
  await start('blocked')
  await wait(old ? 'Åtkomst nekad' : 'Ljudenheten kunde inte starta')
  await closed()
  console.log(
    old
      ? '0.13.0 missade avbruten signal, bad användaren tala trots tystad mikrofon och misstog pausat ljud för nekad mikrofon.'
      : 'Rå ljudingång, korta ljud efter startklick, tystad mikrofon och fel vid ljudstart OK',
  )
  if (!old) {
    await start('pending')
    await wait('Ljudenheten svarade inte')
    await closed()
    await start('frozen')
    await wait('Ljudklockan står stilla')
    await closed()
    const before = await page.evaluate(() => {
      const original = navigator.mediaDevices.getUserMedia
      window.restoreMedia = () => {
        navigator.mediaDevices.getUserMedia = original
      }
      navigator.mediaDevices.getUserMedia = undefined
      return window.mock.contexts
    })
    await start('unavailable')
    await wait('Mikrofonåtkomst saknas')
    assert.equal(await page.evaluate(() => window.mock.contexts), before)
    await page.evaluate(() => window.restoreMedia())
  }
  await start('silent')
  await wait('Tala nu.')
  if (!old) assert.match(await page.getByLabel('Mikrofonnivå').getAttribute('aria-valuetext'), /decibel/)
  assert(await button('Kör kontroll med ljud').isDisabled())
  assert(await button('Hämta provfil').isDisabled())
  assert(await button('Hämta provrapport').isDisabled())
  await wait('Ingen tydlig signal.')
  await closed()
  await report('misslyckat')

  // A stale permission grant must release only the stale stream.
  await start('late')
  await click('Avbryt mikrofonprov')
  await start('tone')
  await wait('Tala nu.')
  await page.evaluate(() => window.mock.grant())
  await page.waitForFunction(() => window.mock.tracks.at(-2).readyState === 'ended')
  assert.equal(await page.evaluate(() => window.mock.tracks.at(-1).readyState), 'live')
  await page.evaluate(() => window.mock.volume(0.1))
  await wait('Mikrofonen tog emot en tydlig signal.')
  await closed()
  await click('Lektionsbank')
  await click('Pilot')
  await report('signal upptäckt')

  // Running another check must preserve the outcome of the first one.
  const [probe] = await Promise.all([page.waitForEvent('download'), click('Hämta provfil')])
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), click('Välj provfil')])
  await picker.setFiles({
    name: 'Prov.najad',
    mimeType: 'application/x-najad',
    buffer: readFileSync(await probe.path()),
  })
  await page.getByText('Filprovet är klart.', { exact: false }).waitFor()
  await report('signal upptäckt', 'samma fil återläst')
  await start('silent')
  await button('Avbryt mikrofonprov').waitFor()
  await click('Lektionsbank')
  await closed()
  await click('Pilot')
  await report('ej genomfört', 'samma fil återläst')
  await start('silent')
  await button('Avbryt mikrofonprov').waitFor()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
  })
  await closed()
  await start('silent')
  await button('Avbryt mikrofonprov').waitFor()
  await page.keyboard.press('Escape')
  await closed()
  assert.deepEqual(errors, [])
  console.log('Pilot offline med simulerad mikrofon, nekad och sen åtkomst, tystnad, ton och avbrott OK')
} finally {
  await browser.close()
  await server.close()
}
