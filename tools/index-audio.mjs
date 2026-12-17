import { chromium } from 'playwright-core'
import fs from 'node:fs'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage()
  const meta = {}
  for (const [name] of JSON.parse(fs.readFileSync('src/samples.json'))) {
    meta[name] = await page.evaluate(
      async (data) => {
        const audio = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(
          Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer,
        )
        const raw = audio.getChannelData(0),
          bins = 48
        const bars = Array.from({ length: bins }, (_, i) => {
          let peak = 0
          for (let j = Math.floor((i * raw.length) / bins); j < ((i + 1) * raw.length) / bins; j++)
            peak = Math.max(peak, Math.abs(raw[j]))
          return Math.round(100 * peak)
        })
        return { duration: audio.duration, bars }
      },
      fs.readFileSync('public/pack/' + name + '.flac').toString('base64'),
    )
    if (name.includes('BPM')) console.log(name, meta[name].duration)
  }
  fs.writeFileSync('src/meta.json', JSON.stringify(meta))
} finally {
  await browser.close()
}
