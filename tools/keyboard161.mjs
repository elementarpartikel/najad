// Optional hardware check. Run separately on a computer with a connected USB keyboard.
// Only report aggregated input counts during an explicitly requested playing window.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
const live = process.argv.includes('--play')
const old = process.argv.includes('--old')
const server = await preview({
  build: { outDir: old ? 'checks/version-0160' : 'dist' },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 650 } })
  const url = server.resolvedUrls.local[0]

  const page = await ctx.newPage()
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // This test origin exists only in this throwaway Chrome profile. Chromium
  // can require both permission descriptors even for a non-SysEx request.
  await ctx.grantPermissions(['midi', 'midi-sysex'], { origin: new URL(url).origin })
  await page.goto(url)
  await ready()
  await server.close()
  await ctx.setOffline(true)
  await page.reload()
  await ready()
  // Observe the app's own grant. A second MIDIAccess would open a new port.
  await page.evaluate(() => {
    const request = navigator.requestMIDIAccess.bind(navigator)
    navigator.requestMIDIAccess = (options) => {
      if (options?.sysex !== false) throw Error('Expected MIDI input without SysEx')
      return (window.realAccess = request(options))
    }
  })
  console.log(
    await page.evaluate(async () => ({
      policy: document.featurePolicy.allowsFeature('midi'),
      perm: (await navigator.permissions.query({ name: 'midi', sysex: false })).state,
    })),
  )
  await btn('Spela instrument').click()
  const pattern = /MicroLab/i
  const keyboard = page.getByLabel('MIDI-ingång', { exact: true })
  for (let i = 0; i < 2; i++) {
    await btn('MIDI').click()
    await page.evaluate(async () => {
      if ((await window.realAccess).sysexEnabled) throw Error('SysEx enabled')
    })
    await keyboard.waitFor({ timeout: 10000 })
    const option = keyboard.locator('option').filter({ hasText: pattern }).first()
    await option.waitFor({ state: 'attached', timeout: 8000 })
    const id = await option.getAttribute('value')
    assert(id)
    await keyboard.selectOption({ value: id })
    assert.match(await keyboard.locator('option:checked').innerText(), pattern)
    await page.waitForFunction(
      async (id) => {
        const input = (await window.realAccess).inputs.get(id)
        return input?.state === 'connected' && input.connection === 'open'
      },
      id,
      { timeout: 5000 },
    )
    console.log('MicroLab valdes och öppnades offline', i + 1)
    if (i === 1 && live) {
      const result = await page.evaluate(async (id) => {
        const access = await window.realAccess
        const input = access.inputs.get(id)
        let down = 0,
          up = 0,
          starts = 0
        const count = (e) => {
          const cmd = e.data[0] & 240
          if (cmd === 144 && e.data[2]) down++
          if (cmd === 128 || (cmd === 144 && !e.data[2])) up++
        }
        input.addEventListener('midimessage', count)
        const start = AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start = function (...args) {
          const r = start.apply(this, args)
          if (this.context instanceof AudioContext && this.context.state === 'running') starts++
          return r
        }
        await new Promise((resolve) => setTimeout(resolve, 30000))
        input.removeEventListener('midimessage', count)
        return { down, up, starts }
      }, id)
      console.log(result)
      assert(result.down > 0 && result.up > 0 && result.starts > 0, 'Ofullständigt spelprov')
    }
    await btn(i === 0 ? 'Koppla från MIDI' : 'Stäng').click()
    await keyboard.waitFor({ state: 'detached' })
    if (old) await page.waitForTimeout(1000)
    await page.waitForFunction(
      async ({ id, expected }) => (await window.realAccess).inputs.get(id)?.connection === expected,
      { id, expected: old ? 'open' : 'closed' },
      { timeout: 5000 },
    )
    console.log(i === 0 ? 'Efter bortkoppling' : 'Efter stängd panel', old ? 'open' : 'closed')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
