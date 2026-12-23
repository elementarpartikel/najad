import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0201'
  : process.argv.includes('--isolated')
    ? 'checks/fokus202-dist'
    : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4223, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
try {
  const ctx = await browser.newContext()
  ctx.on('page', (tab) => tab.on('pageerror', (err) => errors.push(err.message)))
  const page = await ctx.newPage()
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  const field = (name, tab = page) => tab.getByLabel(name, { exact: true })
  const button = (name, tab = page) => tab.getByRole('button', { name, exact: true })
  const click = (name, tab) => button(name, tab).click()
  const focused = (target) => target.evaluate((el) => document.activeElement === el)
  const instrument = field('Instrument'),
    filter = field('Filter')
  const undo = () => click('Ångra toner')
  const notes = () => page.locator('.noteBlock').count()
  const synth = 'Najad Synth 1'
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await ctx.setOffline(true)
  await page.reload()
  await ready()

  await click('Spela instrument')
  const originalVoice = await instrument.inputValue()
  await instrument.press('Home')
  const initial = await instrument.inputValue()
  await page.keyboard.press('ArrowDown')
  assert.equal(await instrument.inputValue(), synth)
  assert.equal(await focused(instrument), !old)
  await page.keyboard.press('ArrowDown')
  const following = await instrument.inputValue()
  console.log('Två pilar från första instrumentet', initial, following, await focused(instrument))
  assert.equal(following === synth, old)
  if (!old) {
    assert.equal(following, originalVoice)
    assert(await button('Ångra toner').isDisabled())
    await page.keyboard.press('ArrowDown')
    assert.notEqual(await instrument.inputValue(), originalVoice)
    await undo()
    assert.equal(await instrument.inputValue(), originalVoice)
    await instrument.selectOption(synth)
    await filter.waitFor()
    await click('Fäll ihop Syntstudio')
    await button('Syntstudio').press('Enter')
    assert(await focused(button('Prova ton')))
  }

  await field('Förinställning').selectOption({ label: 'Digital · Prisma' })
  await click('Steginmatning')
  await page.keyboard.press('a')
  assert.equal(await notes(), 1)
  await filter.focus()
  const start = Number(await filter.inputValue())
  for (let i = 0; i < 50; i++) await page.keyboard.down('ArrowRight')
  await page.keyboard.up('ArrowRight')
  assert.equal(Number(await filter.inputValue()), start + 500)
  await undo()
  const restored = Number(await filter.inputValue())
  await undo()
  console.log('Efter upprepad pil, ångra och ångra', start, restored, await notes())
  assert.equal(restored, old ? start + 490 : start)
  assert.equal(await notes(), old ? 1 : 0)
  if (!old) {
    await click('Gör om toner')
    await click('Gör om toner')
    assert.equal(await notes(), 1)
    assert.equal(Number(await filter.inputValue()), start + 500)
    await filter.press('ArrowLeft')
    await filter.press('ArrowLeft')
    await undo()
    assert.equal(Number(await filter.inputValue()), start + 490)
  }
  const edited = await filter.inputValue()
  await instrument.press('ArrowDown')
  await instrument.press('ArrowUp')
  assert.equal(await instrument.inputValue(), synth)
  console.log('Återval av Syntstudio', edited, await filter.inputValue())
  assert.equal(edited === (await filter.inputValue()), !old)

  await click('Mina klanger')
  await field('Favoritnamn').fill('Natt')
  await click('Spara favorit')
  await page.getByText('Favoriten sparades.').waitFor()
  const picker = field('Välj favorit')
  await picker.selectOption({ label: 'Natt' })
  await click('Ta bort favorit')
  await button('Ja, ta bort').focus()
  const other = await ctx.newPage()
  await other.goto(page.url())
  await click('Spela instrument', other)
  await click('Syntstudio', other)
  await click('Mina klanger', other)
  const rename = async (before, after) => {
    await field('Välj favorit', other).selectOption({ label: before })
    await field('Favoritnamn', other).fill(after)
    await click('Byt namn', other)
    await other.getByText('Favoriten har bytt namn.').waitFor()
    await page.getByText(/Favoriten ändrades i en annan flik/).waitFor()
  }
  await rename('Natt', 'Dag')
  await page.bringToFront()
  console.log(
    'Fokus efter namnbyte',
    await page.evaluate(
      () => document.activeElement.getAttribute('aria-label') || document.activeElement.tagName,
    ),
  )
  assert.equal(await button('Ja, ta bort').count(), 0)
  assert.equal(await focused(picker), !old)
  await picker.selectOption({ label: 'Dag' })
  await click('Ta bort favorit')
  await filter.focus()
  await rename('Dag', 'Kväll')
  await page.bringToFront()
  assert(await focused(filter))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
