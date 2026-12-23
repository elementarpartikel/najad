import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0200'
  : process.argv.includes('--isolated')
    ? 'checks/reglage201-dist'
    : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4213, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await page.context().setOffline(true)
  await page.reload()
  await ready()
  page.setDefaultTimeout(10000)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const control = (name) => page.getByLabel(name, { exact: true })
  const preset = control('Förinställning')
  const cutoff = control('Filter')
  const undo = () => click('Ångra toner')
  const redo = () => click('Gör om toner')
  const count = () => page.locator('.noteBlock').count()
  await click('Spela instrument')
  await click('Syntstudio')
  await preset.selectOption({ label: 'Digital · Prisma' })
  await click('Steginmatning')
  await page.keyboard.press('a')
  assert.equal(await count(), 1)
  await click('Fördjupning')
  const original = await cutoff.inputValue()
  await cutoff.scrollIntoViewIfNeeded()
  const box = await cutoff.boundingBox()
  const drag = (fraction) =>
    page.mouse.move(box.x + box.width * fraction, box.y + box.height / 2, { steps: 6 })
  await drag(0.25)
  await page.mouse.down()
  await drag(0.45)
  const before = await cutoff.inputValue()
  await page.keyboard.press('d')
  assert.equal(await count(), 2)
  await drag(0.75)
  await page.mouse.up()
  const after = await cutoff.inputValue()
  assert.notEqual(before, original)
  assert.notEqual(before, after)
  await undo()
  console.log({ original, before, after, undo: await cutoff.inputValue(), notes: await count() })
  assert.equal(await cutoff.inputValue(), before)
  assert.equal(await count(), old ? 1 : 2)
  if (!old) {
    await undo()
    assert.equal(await count(), 1)
    assert.equal(await cutoff.inputValue(), before)
  }
  await undo()
  assert.equal(await cutoff.inputValue(), original)
  assert.equal(await count(), 1)
  await redo()
  assert.equal(await cutoff.inputValue(), before)
  await redo()
  if (!old) await redo()
  assert.equal(await cutoff.inputValue(), after)
  assert.equal(await count(), 2)
  await preset.selectOption({ label: 'Digital · Prisma' })
  await cutoff.scrollIntoViewIfNeeded()
  await drag(0.25)
  await page.mouse.down()
  await drag(0.55)
  const picked = await cutoff.inputValue()
  const attack = control('Anslag')
  const baselineAttack = await attack.inputValue()
  await page.keyboard.press('Tab')
  await page.keyboard.press('ArrowRight')
  await page.mouse.up()
  assert.notEqual(await attack.inputValue(), baselineAttack)
  await undo()
  console.log({
    original,
    picked,
    afterArrow: await cutoff.inputValue(),
    beforeAttack: baselineAttack,
    restoredAttack: await attack.inputValue(),
  })
  assert.equal(await attack.inputValue(), baselineAttack)
  assert.equal(await cutoff.inputValue(), old ? original : picked)
  if (!old) await undo()
  assert.equal(await cutoff.inputValue(), original)
  // Undo the first part while the mouse is still down. The continued drag
  // is a new edit, but must still coalesce successive pointer moves.
  await cutoff.scrollIntoViewIfNeeded()
  await drag(0.25)
  await page.mouse.down()
  await drag(0.45)
  assert.notEqual(await cutoff.inputValue(), original)
  await page.keyboard.press('Control+z')
  assert.equal(await cutoff.inputValue(), original)
  await drag(0.75)
  await page.mouse.up()
  assert.equal(await cutoff.inputValue(), after)
  await undo()
  const restored = await cutoff.inputValue()
  console.log({ original, after, restored })
  if (old) {
    assert.notEqual(restored, original)
    assert.notEqual(restored, after)
    await preset.selectOption({ label: 'Digital · Prisma' })
  } else {
    assert.equal(restored, original)
    await redo()
    assert.equal(await cutoff.inputValue(), after)
    await undo()
    assert.equal(await cutoff.inputValue(), original)
  }
  // Observe the actual buffers scheduled for Lyssna, not the displayed labels.
  await page.evaluate(() => {
    window.renders = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop && this.buffer?.duration > 1) {
        const samples = this.buffer.getChannelData(0)
        if (!samples.some(Boolean)) throw Error('Tyst mönster')
        renders.push(
          crypto.subtle.digest('SHA-256', samples).then((data) => Array.from(new Uint8Array(data)).join(',')),
        )
      }
      return start.apply(this, args)
    }
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (...args) {
      if (window.holdNext) {
        window.holdNext = false
        const send = this.onmessage
        this.onmessage = (event) => {
          window.resumeJob = () => send.call(this, event)
        }
      }
      return post.apply(this, args)
    }
  })
  const rendered = async (run) => {
    const n = await page.evaluate(() => renders.length)
    await run()
    await page.waitForFunction((count) => renders.length > count, n)
    assert.equal(await page.evaluate(() => renders.length), n + 1)
    return page.evaluate(() => renders.at(-1))
  }
  const listen = () => rendered(() => click('Lyssna'))
  const reference = await listen()
  const distinct = new Set([reference])
  for (const name of [
    'Vågform',
    'Filter',
    'Anslag',
    'Utsläpp',
    'Resonans',
    'Svävning',
    'Avklingning',
    'Hållnivå',
    'Vibrato',
    'LFO-hastighet',
    'FM-djup',
    'FM-förhållande',
  ]) {
    const field = control(name)
    const value = await field.inputValue()
    const changed = await rendered(() =>
      name === 'Vågform' ? field.selectOption('triangle') : field.press('ArrowRight'),
    )
    assert.notEqual(await field.inputValue(), value, name)
    assert(!distinct.has(changed), name)
    distinct.add(changed)
    await field.press('Control+z')
    assert.equal(await field.inputValue(), value, name)
    assert.equal(await listen(), reference, name + ' efter Ångra')
    await redo()
    assert.equal(await listen(), changed, name + ' efter Gör om')
    await undo()
    assert.equal(await listen(), reference, name + ' efter andra Ångra')
  }
  console.log('Alla tolv reglage gav egna ljud och återställdes exakt.')
  // Finish the first render after a newer preset is selected. If even one
  // stale pattern reaches start(), it must not match the later clean preview.
  await page.evaluate(() => {
    window.holdNext = true
  })
  await preset.selectOption({ label: 'Bas · Syra' })
  await page.waitForFunction(() => !!window.resumeJob)
  const latest = await rendered(async () => {
    await preset.selectOption({ label: 'Elpiano · Kväll' })
    await page.evaluate(() => window.resumeJob())
  })
  await undo()
  const previous = await listen()
  assert.notEqual(previous, latest)
  assert.notEqual(previous, reference)
  await redo()
  assert.equal(await listen(), latest)
  await undo()
  await undo()
  assert.equal(await listen(), reference)
  console.log('Ett fördröjt svar kunde inte ersätta en nyare klang.')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
