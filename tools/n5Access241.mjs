import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0240' : process.argv.includes('--isolated') ? 'checks/access241' : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4361, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    hasTouch: true,
  })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.noteEvents = []
    const post = MessagePort.prototype.postMessage
    MessagePort.prototype.postMessage = function (data, ...args) {
      if (['on', 'off'].includes(data?.type)) window.noteEvents.push(data.type)
      return post.call(this, data, ...args)
    }
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await page.goto(server.resolvedUrls.local[0])
  await click('Spela instrument')
  await click('N-5')
  const panel = page.locator('.n5Panel')
  const hz = panel.getByRole('slider', { name: 'Filterfrekvens' })
  await hz.press('End')
  await hz.scrollIntoViewIfNeeded()
  const r = await hz.boundingBox()
  await page.mouse.move(r.x + 23, r.y + 23)
  await page.mouse.down()
  await page.mouse.move(r.x + 23, r.y - 60)
  await page.mouse.move(r.x + 23, r.y - 45)
  await page.mouse.up()
  console.log('Vändning från 16 kHz', await hz.inputValue())
  assert.equal((await hz.inputValue()) === '16000', old)
  await hz.press('Home')
  await page.mouse.move(r.x + 23, r.y + 23)
  await page.mouse.down()
  await page.mouse.move(r.x + 23, r.y + 83)
  await page.mouse.move(r.x + 23, r.y + 68)
  await page.mouse.up()
  assert.equal((await hz.inputValue()) === '40', old)
  await hz.press('Delete')
  await click('Mina N-5-klanger')
  const field = page.getByLabel('Namn på ny N-5-klang')
  await field.pressSequentially('asdf ghjk')
  assert.equal(await field.inputValue(), 'asdf ghjk')
  await field.press('Escape')
  await hz.press('a')
  await page.waitForFunction(() => window.noteEvents.includes('off'))
  assert.deepEqual(await page.evaluate(() => window.noteEvents), ['on', 'off'])
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  for (const [view, count] of [
    ['Avancerat', 25],
    ['Studie', 11],
    ['Enkelt', 6],
  ]) {
    await click(view)
    for (const action of ['click', 'tap', 'press']) {
      for (const toggle of await panel.locator('.n5Row button[aria-pressed]').all()) {
        const bandpass = await toggle.evaluate((e) => e.classList.contains('n5Bandpass'))
        const activate = () => (action === 'press' ? toggle.press('Space') : toggle[action]())
        await activate()
        assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
        if (bandpass) {
          await activate()
          assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
        }
      }
    }
    await click('Återställ klang')
    const controls = panel.getByRole('slider')
    assert.equal(await controls.count(), count)
    const { nodes } = await cdp.send('Accessibility.getFullAXTree')
    for (const control of await controls.all()) {
      const name = await control.getAttribute('aria-label')
      const text = await control.getAttribute('aria-valuetext')
      const ax = nodes.filter((n) => n.role.value === 'slider' && n.name.value === name)
      assert.equal(ax.length, 1, name)
      // Chrome's DevTools protocol can expose the raw range number as valuetext.
      assert.equal(ax[0].description.value.startsWith(text + '. '), !old, name)
      if (!old || !name.endsWith('Oktav')) assert.match(text, /\d.*(%|Hz|s|cent|okt|oktaver?)$/)
      await control.press('Home')
      const min = Number(await control.inputValue())
      await control.press('ArrowUp')
      assert(Number(await control.inputValue()) > min, name)
      await control.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      assert(
        await control.evaluate(
          (e) =>
            e.matches(':focus-visible') &&
            getComputedStyle(e.closest('.n5Dial') ?? e).outlineStyle !== 'none',
        ),
        name,
      )
      const box = await control.boundingBox()
      const x = box.x + box.width / 2
      const y = box.y + box.height - 6
      const top = box.y + 6
      await control.press('Home')
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, top, { steps: 3 })
      await page.mouse.up()
      assert(Number(await control.inputValue()) > min, 'Mus ' + name)
      await control.press('Home')
      await touch('touchStart', [{ x, y }])
      await touch('touchMove', [{ x, y: top }])
      await touch('touchEnd', [])
      assert(Number(await control.inputValue()) > min, 'Pek ' + name)
      await control.press('Delete')
      assert.equal(await control.getAttribute('aria-valuetext'), text)
    }
    console.log(view, count, 'reglage med namn, värde, fokus, tangentbord, mus och pek')
  }
  for (const [width, height] of [
    [1093, 614],
    [819, 480],
    [390, 720],
  ]) {
    await page.setViewportSize({ width, height })
    for (const view of ['Avancerat', 'Studie', 'Enkelt']) {
      await click(view)
      const last = panel.getByRole('slider').last()
      await last.focus()
      assert(
        await last.evaluate((el) => {
          const key = document.querySelector('.keyboard button')
          const panel = el.closest('.n5Panel')
          return (
            panel.scrollWidth <= panel.clientWidth + 1 &&
            [el, key].every((e) => {
              const b = e.getBoundingClientRect()
              return e.contains(document.elementFromPoint(b.x + b.width / 2, b.bottom - 7))
            })
          )
        }),
        width + ' ' + view,
      )
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
