import fs from 'node:fs'
import { chromium } from 'playwright-core'
const dir = 'checks/audio/'
const output = dir + 'measure.json'
const stats = fs.existsSync(output) ? JSON.parse(fs.readFileSync(output)) : {}
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
const names = fs.readdirSync('public/sounds').filter((s) => s.endsWith('.ogg') && !stats[s.slice(0, -4)])
try {
  await page.evaluate(() => {
    self.decoder = new OfflineAudioContext(2, 1, 44100)
  })
  for (const path of names) {
    const id = path.slice(0, -4)
    stats[id] = await page.evaluate(
      async (data) => {
        const buf = await self.decoder.decodeAudioData(
          Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer,
        )
        const a = buf.getChannelData(0),
          bins = 36
        const bars = Array.from({ length: bins }, (_, i) => {
          let peak = 0
          for (let j = Math.floor((i * a.length) / bins); j < ((i + 1) * a.length) / bins; j++)
            peak = Math.max(peak, Math.abs(a[j]))
          return Math.round(100 * peak)
        })
        const peak = Math.max(...bars)
        if (!peak) throw Error('Empty')
        let note = 0,
          confidence = 0
        const start = Math.max(0, a.findIndex((f) => Math.abs(f) > 0.0005 * peak) - 180)
        if (buf.numberOfChannels === 1) {
          const at = start + 3000,
            count = Math.min(7500, a.length - at - 1150)
          for (let d = 29; d <= 1150; d++) {
            let x = 0,
              y = 0,
              z = 0
            for (let j = at; j < at + count; j += 3) {
              x += a[j] * a[j + d]
              y += a[j] * a[j]
              z += a[j + d] * a[j + d]
            }
            const score = (2 * x) / (y + z) - d * 0.000055
            if (score > confidence) {
              confidence = score
              note = 69 + 12 * Math.log2(44100 / d / 440)
            }
          }
        }
        return {
          duration: buf.duration,
          bars,
          note: Math.round(note * 100) / 100,
          confidence: Math.round(confidence * 100) / 100,
          offset: start / 44100,
        }
      },
      fs.readFileSync('public/sounds/' + path).toString('base64'),
    )
  }
} finally {
  fs.writeFileSync(output, JSON.stringify(stats))
  await browser.close()
}
console.log('Measured', names.length, 'total', Object.keys(stats).length)
