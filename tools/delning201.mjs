import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

// A 0.20.0 library may already contain two distinct names with the same
// option text. Keep their IDs and patches intact until the owner acts.
const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0200'
  : process.argv.includes('--isolated')
    ? 'checks/delning201-dist/dist'
    : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port: 4212, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
const field = (page, name) => page.getByLabel(name, { exact: true })
const click = (page, name) => page.getByRole('button', { name, exact: true }).click()
const favorites = (page) => field(page, 'Välj favorit')
const choose = (page, label) => favorites(page).selectOption({ label })
const status = (page, text) => page.locator('.synthFavorites').getByText(text).waitFor()
const open = async (page) => {
  await page.locator('.clip').nth(1).press('F2')
  await click(page, 'Syntstudio')
  await click(page, 'Mina klanger')
}
async function save(page, name, action = 'Spara favorit') {
  await field(page, 'Favoritnamn').fill(name)
  await click(page, action)
}
// Read the stored project and version directly, independently of the editor.
async function data(page, legacy) {
  return page.evaluate(async (legacy) => {
    const request = (r) =>
      new Promise((resolve, reject) => {
        r.onsuccess = () => resolve(r.result)
        r.onerror = () => reject(r.error)
      })
    const db = await request(indexedDB.open('najad-studio'))
    try {
      const store = db.transaction('session', legacy ? 'readwrite' : 'readonly').objectStore('session')
      const profile = 'profile:synth:1'
      if (legacy) await request(store.put(legacy, profile))
      const keys = (await request(store.getAllKeys())).filter((key) => /^(project|versions):/.test(key))
      const songs = await Promise.all(keys.map((key) => request(store.get(key))))
      return { songs, keys, list: await request(store.get(profile)) }
    } finally {
      db.close()
    }
  }, legacy)
}
const labels = (page) => favorites(page).evaluate((el) => Array.from(el.options, (option) => option.label))
try {
  const ctx = await browser.newContext()
  ctx.on('page', (tab) => tab.on('pageerror', (e) => errors.push(e.message)))
  const page = await ctx.newPage()
  const ready = () => page.locator('.offline.ok').waitFor({ timeout: 90000 })
  await page.goto(server.resolvedUrls.local[0])
  await ready()
  await server.close()
  await ctx.setOffline(true)
  await page.reload()
  await ready()
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await click(page, 'Musikmallar')
  await page.locator('.templates button').filter({ hasText: 'Fyra popackord' }).click()
  await page.locator('dialog').waitFor({ state: 'detached' })
  await saved()
  await open(page)
  await field(page, 'Förinställning').selectOption({ label: 'Bas · Syra' })
  await save(page, 'Min ton')
  await status(page, 'Favoriten sparades.')
  const [first] = (await data(page)).list
  const names = ['Min  ton', '\u200B', 'Ny favorit (4/48)']
  if (old) {
    for (const [i, name] of names.entries()) {
      await field(page, 'Filter').press('ArrowRight')
      await save(page, name)
      await favorites(page)
        .locator('option')
        .nth(i + 2)
        .waitFor({ state: 'attached' })
    }
    assert.deepEqual(await labels(page), [
      'Ny favorit (4/48)',
      'Min ton',
      'Min ton',
      '\u200B',
      'Ny favorit (4/48)',
    ])
    console.log('0.20.0 godtog fyra klanger med överlappande och osynliga etiketter')
  } else {
    await click(page, 'Spara ändringar')
    await saved()
    await click(page, 'Visa versionshistorik')
    await field(page, 'Versionsnamn').fill('Min egen klang')
    await click(page, 'Spara version')
    await page.getByRole('button', { name: 'Hämta version Min egen klang' }).waitFor()
    await click(page, 'Stäng')
    const legacy = [
      first,
      ...names.map((name, i) => ({
        id: crypto.randomUUID(),
        name,
        patch: { ...first.patch, cutoff: first.patch.cutoff + (i + 1) * 10 },
      })),
    ]
    const before = await data(page, legacy)
    assert(before.keys.some((key) => key.startsWith('project:')))
    assert(before.keys.some((key) => key.includes(':state:')))
    await open(page)
    await choose(page, '2. Min ton')
    assert.deepEqual(await labels(page), [
      'Ny favorit (4/48)',
      '1. Min ton',
      '2. Min ton',
      '3. Utan namn',
      '4. Ny favorit (4/48)',
    ])
    assert.deepEqual(await data(page), before)
    await click(page, 'Ta bort favorit')
    await page.getByText('Ta bort ”2. Min ton” från Mina klanger?').waitFor()
    const tab = await ctx.newPage()
    await tab.goto(page.url())
    await open(tab)
    await choose(tab, '2. Min ton')
    await save(tab, 'Min\u200B ton', 'Byt namn')
    await status(tab, 'Det namnet används redan.')
    await save(tab, 'Åska', 'Byt namn')
    await status(tab, 'Favoriten har bytt namn.')
    await status(page, /Favoriten ändrades i en annan flik/)
    assert.equal(await page.getByRole('button', { name: 'Ja, ta bort' }).count(), 0)
    await tab.close()
    await choose(page, '3. Utan namn')
    await click(page, 'Ta bort favorit')
    await click(page, 'Ja, ta bort')
    await status(page, 'Favoriten togs bort.')
    for (const name of ['Min  ton', 'A\u030aska', '\u200B']) {
      await save(page, name)
      await status(page, name === '\u200B' ? /Skriv ett namn/ : 'Det namnet används redan.')
    }
    await save(page, 'A\u030a 🎵')
    await status(page, 'Favoriten sparades.')
    await favorites(page).locator('option').nth(4).waitFor({ state: 'attached' })
    const { list, ...after } = await data(page)
    assert.deepEqual(after, { keys: before.keys, songs: before.songs })
    assert.deepEqual(list.slice(0, 3), [first, { ...legacy[1], name: 'Åska' }, legacy[3]])
    assert.equal(list.length, 4)
    assert.equal(list[3].name, 'A\u030a 🎵')
    assert.equal(new Set(await labels(page)).size, 5)
    console.log(
      'Offline, gamla favoritnamn, namnbyte i annan flik och radering med bevarat projekt och historik OK',
    )
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (server.httpServer.listening) await server.close()
}
