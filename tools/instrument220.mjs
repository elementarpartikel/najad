import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 4260, strictPort: true } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(12000)
  await page.addInitScript(() => {
    const port = Object.assign(new EventTarget(), { id: 'piano', name: 'Prov', state: 'connected' })
    const midi = Object.assign(new EventTarget(), { inputs: new Map([[port.id, port]]) })
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => midi })
    window.hit = (v) =>
      port.dispatchEvent(
        Object.assign(new Event('midimessage'), { data: Uint8Array.of(v ? 144 : 128, 60, v) }),
      )
    const connect = AudioNode.prototype.connect
    const meters = []
    AudioNode.prototype.connect = function (destination, ...args) {
      if (this.context instanceof AudioContext && destination === this.context.destination) {
        const split = this.context.createChannelSplitter(2)
        connect.call(this, split)
        for (let i = 0; i < 2; i++) {
          const meter = this.context.createAnalyser()
          meter.fftSize = 2048
          split.connect(meter, i)
          meters.push([meter, i])
        }
      }
      return connect.call(this, destination, ...args)
    }
    const buffer = new Float32Array(2048)
    window.peaks = [0, 0]
    setInterval(() => {
      for (const [meter, i] of meters) {
        meter.getFloatTimeDomainData(buffer)
        for (const v of buffer) peaks[i] = Math.max(peaks[i], Math.abs(v))
      }
    }, 12)
  })
  const ready = () => page.locator('.offline.ok').waitFor({ state: 'attached', timeout: 90000 })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const reset = () => page.evaluate(() => (window.peaks = [0, 0]))
  const hearLeft = async (label) => {
    await page.waitForFunction(() => peaks[0] > 0.001 || peaks[1] > 0.001)
    const [left, right] = await page.evaluate(() => peaks)
    assert(left > 0.001 && right < 0.000001, label + ' ' + left + ' / ' + right)
    console.log(label, left, right)
  }
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  const track = {
    id: 'instrument',
    kind: 3,
    name: 'Synt',
    volume: 0.8,
    pan: 1,
    solo: false,
    mute: false,
    automation: {
      Panorering: {
        points: [
          [0, 1],
          [4, 0],
          [12, 0],
        ],
      },
    },
    sends: { room: 0, echo: 1 },
    clips: [
      {
        id: 'klipp',
        start: 4,
        len: 8,
        offset: 0,
        sound: { name: 'Spel', kind: 3, category: 'Synth', beats: 8, notes: [[0, 60, 2, 1]] },
      },
    ],
  }
  const other = { id: 'andra', kind: 2, name: 'Solo', volume: 1, pan: 0, mute: false, solo: true, clips: [] }
  const song = { version: 3, bpm: 100, title: 'Live', master: 0.8, tracks: [track, other] }
  const header = Buffer.from(JSON.stringify({ song, index: [] }))
  const intro = Buffer.from('NAJ1....')
  intro.writeUInt32LE(header.length, 4)
  await page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Live.najad',
    mimeType: 'application/octet-stream',
    buffer: Buffer.concat([intro, header]),
  })
  const clip = page.locator('.clip').first()
  await clip.press('F2')
  await page.getByText(/Spåret är tyst/).waitFor()
  await page.keyboard.down('a')
  await page.waitForTimeout(300)
  await page.keyboard.up('a')
  assert.deepEqual(await page.evaluate(() => peaks), [0, 0])
  await page.keyboard.press('Escape')
  await click('Mixer')
  await click('Mixer solo Solo')
  await page.keyboard.press('Escape')
  await clip.press('F2')
  await button('Lyssna').waitFor()
  await reset()
  await page.keyboard.down('a')
  await hearLeft('Tangentbord vid klippstart')
  await page.keyboard.up('a')
  await click('MIDI')
  await page.getByLabel('MIDI-ingång').waitFor()
  await page.waitForTimeout(4200)
  await reset()
  await page.evaluate(() => hit(120))
  await hearLeft('MIDI')
  await page.evaluate(() => hit(0))
  await click('Lyssna')
  await page.waitForTimeout(100)
  await reset()
  await hearLeft('Mönster genom spåret')
  await page.getByText('Stoppa', { exact: true }).click()
  await page.locator('select:has(option[value="replace"])').selectOption('replace')
  for (const name of ['Inräkning', 'Metronom vid inspelning'])
    if ((await button(name).getAttribute('aria-pressed')) === 'true') await click(name)
  await click('Spela in instrument')
  await page.waitForTimeout(350)
  await reset()
  await page.waitForTimeout(100)
  assert.deepEqual(await page.evaluate(() => peaks), [0, 0])
  await page.keyboard.down('s')
  await hearLeft('Inspelning')
  await page.keyboard.up('s')
  await click('Avsluta tagning')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
