import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0231'
  : process.argv.includes('--isolated')
    ? 'checks/fokus232/dist'
    : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4295, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 650 },
  })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const field = (name) => page.getByLabel(name, { exact: true })
  const focus = async (label, lost = false) => {
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    const actual = await page.evaluate(
      () => document.activeElement.getAttribute('aria-label') || document.activeElement.tagName,
    )
    console.log(label, actual)
    assert.equal(actual, old && lost ? 'BODY' : label)
    assert((await page.locator(':focus:disabled').count()) === 0)
  }
  await page.goto(server.resolvedUrls.local[0])
  await button('Form – Låtstruktur').click()
  const starter = page.getByRole('button', { name: /Skapa popform/ })
  await starter.press('Enter')
  const rows = page.locator('.partList > div')
  assert.equal(await rows.count(), 6)
  await button('Flytta upp del 2').press('Enter')
  await focus('Namn på del 1', true)
  await button('Flytta ned del 5').press('Enter')
  await focus('Namn på del 6', true)
  await button('Flytta upp del 4').press('Enter')
  if (!old) await focus('Flytta upp del 3')
  await button('Ta bort del 2').press('Enter')
  await focus('Namn på del 2', true)
  await button('Ta bort del 5').press('Enter')
  await focus('Namn på del 4', true)
  for (let i = 4; i > 0; i--) await button('Ta bort del ' + i).press('Enter')
  if (!old) assert(await starter.evaluate((el) => el === document.activeElement))
  await starter.press('Enter')
  await button('Duplicera del 1').press('Enter')
  await focus('Duplicera del 1')
  await page
    .locator('.partTools button')
    .first()
    .evaluate(async (el) => {
      for (let i = 7; i < 63; i++) {
        el.click()
        await new Promise((resolve) => setTimeout(resolve, 0))
      }
    })
  await button('Duplicera del 63').press('Enter')
  assert.equal(await rows.count(), 64)
  await focus('Namn på del 64', true)
  await page.keyboard.press('Escape')
  await button('Spela instrument').click()
  await field('Instrument').selectOption('Najad Synth 1')
  await field('Filter').press('Control+Space')
  await button('Avsluta tagning').waitFor()
  await focus('Avsluta tagning', true)
  await button('Avsluta tagning').press('Enter')
  await focus('Spela in instrument')
  await button('N-5').click()
  await page.getByRole('region', { name: 'N-5', exact: true }).waitFor()
  await button('Spela in instrument').press('Enter')
  await focus('Avsluta tagning')
  await page.keyboard.press('Control+Space')
  await focus('Spela in instrument')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
