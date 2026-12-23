import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

// Place an unpacked 0.1 distribution in checks/old-version before running.
const previous = [
  '0.1',
  '0.2',
  '0.3',
  '0.4',
  '0.5',
  '0.6',
  '0.7',
  '0.8',
  '0.9',
  '0.10',
  '0.10.1',
  '0.10.2',
  '0.10.3',
  '0.11.0',
  '0.11.1',
  '0.11.2',
  '0.11.3',
  '0.11.4',
  '0.11.5',
  '0.11.6',
  '0.11.7',
  '0.11.8',
  '0.11.9',
  '0.12.0',
  '0.12.1',
  '0.12.2',
  '0.12.3',
  '0.13.0',
  '0.13.1',
  '0.14.0',
  '0.14.1',
  '0.15.0',
  '0.15.1',
  '0.16.0',
  '0.16.1',
  '0.16.2',
  '0.17.0',
  '0.17.1',
  '0.18.0',
  '0.18.1',
  '0.18.2',
  '0.18.3',
  '0.19.0',
  '0.19.1',
  '0.20.0',
  '0.20.1',
  '0.20.2',
  '0.21.0',
  '0.21.1',
  '0.22.0',
  '0.22.1',
  '0.23.0',
  '0.23.1',
  '0.23.2',
  '0.24.0',
  '0.24.1',
  '0.24.2',
].includes(process.argv[2])
  ? process.argv[2]
  : '0.9'
if (process.argv[2] && previous !== process.argv[2]) throw Error('Okänd utgångsversion ' + process.argv[2])
const startsEmpty = [
  '0.10',
  '0.10.1',
  '0.10.2',
  '0.10.3',
  '0.11.0',
  '0.11.1',
  '0.11.2',
  '0.11.3',
  '0.11.4',
  '0.11.5',
  '0.11.6',
  '0.11.7',
  '0.11.8',
  '0.11.9',
  '0.12.0',
  '0.12.1',
  '0.12.2',
  '0.12.3',
  '0.13.0',
  '0.13.1',
  '0.14.0',
  '0.14.1',
  '0.15.0',
  '0.15.1',
  '0.16.0',
  '0.16.1',
  '0.16.2',
  '0.17.0',
  '0.17.1',
  '0.18.0',
  '0.18.1',
  '0.18.2',
  '0.18.3',
  '0.19.0',
  '0.19.1',
  '0.20.0',
  '0.20.1',
  '0.20.2',
  '0.21.0',
  '0.21.1',
  '0.22.0',
  '0.22.1',
  '0.23.0',
  '0.23.1',
  '0.23.2',
  '0.24.0',
  '0.24.1',
  '0.24.2',
].includes(previous)
const port = 4192,
  url = 'http://127.0.0.1:' + port + '/'
const host = (outDir) =>
  preview({
    build: { outDir },
    preview: { host: '127.0.0.1', port, strictPort: true },
  })
let server = await host(
  previous === '0.1' ? 'checks/old-version' : 'checks/version-' + previous.replaceAll('.', ''),
)
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const ctx = await browser.newContext()
  ctx.on('requestfailed', (r) => console.log('fetch', r.url(), r.failure()?.errorText))
  let page = await ctx.newPage()
  await page.goto(url)
  await page.getByText('Redo offline').waitFor({ timeout: 30000 })
  assert.equal(await page.locator('.sound').count(), previous === '0.1' ? 101 : 40)
  if (startsEmpty) {
    await page.getByRole('button', { name: 'Arkiv', exact: true }).click()
    await page.getByRole('button', { name: 'Öppna exempellåt', exact: true }).click()
    await page.getByRole('button', { name: 'Öppna', exact: true }).click()
    await page.getByText('Midnattsljus', { exact: true }).first().waitFor()
  }
  await page.getByRole('button', { name: 'Byt projektnamn' }).click()
  await page.getByLabel('Värde').fill('Min gamla låt')
  await page.getByRole('button', { name: 'Spara', exact: true }).click()
  await page.getByText('Sparat lokalt').waitFor()
  const checkSimple = [
    '0.14.1',
    '0.15.0',
    '0.15.1',
    '0.16.0',
    '0.16.1',
    '0.16.2',
    '0.17.0',
    '0.17.1',
    '0.18.0',
    '0.18.1',
    '0.18.2',
    '0.18.3',
    '0.19.0',
    '0.19.1',
    '0.20.0',
    '0.20.1',
    '0.20.2',
    '0.21.0',
    '0.21.1',
    '0.22.0',
    '0.22.1',
    '0.23.0',
    '0.23.1',
    '0.23.2',
    '0.24.0',
    '0.24.1',
    '0.24.2',
  ].includes(previous)
  if (checkSimple) {
    const name = previous === '0.14.1' ? 'Elevläge' : 'Enkelt läge'
    await page.getByRole('button', { name, exact: true }).click()
    const active = [
      '0.18.3',
      '0.19.0',
      '0.19.1',
      '0.20.0',
      '0.20.1',
      '0.20.2',
      '0.21.0',
      '0.21.1',
      '0.22.0',
      '0.22.1',
      '0.23.0',
      '0.23.1',
      '0.23.2',
      '0.24.0',
      '0.24.1',
      '0.24.2',
    ].includes(previous)
      ? { name, pressed: true }
      : { name: 'Avsluta ' + name.toLowerCase() }
    await page.getByRole('button', { ...active, exact: true }).waitFor()
  }
  await server.close()
  server = await host('dist')
  console.log(
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready
      await reg.update()
      const sw = reg.installing || reg.waiting
      if (sw?.state === 'installing')
        await new Promise((resolve) => sw.addEventListener('statechange', resolve, { once: true }))
      const counts = await Promise.all(
        (await caches.keys()).map(async (key) => (await (await caches.open(key)).keys()).length),
      )
      return [sw?.state, reg.waiting?.state, reg.active?.state, counts]
    }),
  )
  console.log(
    await page.evaluate(async () => [
      await caches.keys(),
      (await navigator.serviceWorker.ready).waiting?.state,
    ]),
  )
  await page.close()
  await new Promise((resolve) => setTimeout(resolve, 1500))
  await ctx.setOffline(true)
  page = await ctx.newPage()
  await page.goto(url)
  await page.getByText('Min gamla låt').waitFor({ timeout: 5000 })
  await page.getByText('Redo offline').waitFor({ timeout: 10000 })
  const guide = await page.evaluate(async () => (await fetch('./pilot.html')).text())
  assert(guide.includes('Najad Studio · 0.24.3'))
  assert.match(guide, /Installera och använd Najad offline/)
  assert.doesNotMatch(guide, /pilotguide|klassrum|elevläge|lärarverktyg/i)
  if (checkSimple) {
    await page.locator('.app.simple').waitFor()
    assert.equal(await page.locator('.clip').count(), 16)
    assert.equal(await page.locator('dialog[open], .pupilStep').count(), 0)
    await page.getByRole('button', { name: 'Enkelt läge', exact: true, pressed: true }).click()
    await page.reload()
    await page.getByText('Redo offline').waitFor({ timeout: 10000 })
    await page.getByRole('button', { name: 'Enkelt läge', exact: true, pressed: false }).waitFor()
    await page.getByText('Min gamla låt', { exact: true }).waitFor()
    console.log('Ärvt enkelt läge går att avsluta och det nya valet sparas offline.')
  }
  console.log(
    await page.evaluate(async () => [
      await caches.keys(),
      (await navigator.serviceWorker.ready).waiting?.state,
      document.scripts[0].src,
      document.querySelector('.filters')?.textContent,
    ]),
  )
  await page.getByRole('button', { name: 'Instrument', exact: true }).click({ timeout: 4000 })
  assert.match(await page.locator('.libCount .more').innerText(), /70/)
  assert.equal(await page.locator('.clip').count(), 16)
  await page.getByRole('button', { name: 'Spela', exact: true }).click()
  await page.getByRole('button', { name: 'Pausa' }).waitFor({ timeout: 5000 })
  await page.getByRole('button', { name: 'Effektbibliotek', exact: true }).click()
  await page.getByRole('button', { name: 'Lägg till Chorus' }).waitFor()
  await page.getByRole('button', { name: 'Mixer', exact: true }).click()
  assert.equal(await page.locator('.strips .strip').count(), 5)
  await page.getByRole('button', { name: 'Mina projekt', exact: true }).click()
  await page.getByRole('button', { name: 'Öppna Min gamla låt', exact: true }).waitFor({ timeout: 5000 })
  const storageKeys = () =>
    page.evaluate(async () => {
      const db = await new Promise((ok, fail) => {
        const req = indexedDB.open('najad-studio')
        req.onsuccess = () => ok(req.result)
        req.onerror = fail
      })
      const keys = await new Promise((ok, fail) => {
        const req = db.transaction('session').objectStore('session').getAllKeys()
        req.onsuccess = () => ok(req.result)
        req.onerror = fail
      })
      db.close()
      return keys
    })
  const before = await storageKeys()
  if (
    [
      '0.5',
      '0.6',
      '0.7',
      '0.8',
      '0.9',
      '0.10',
      '0.10.1',
      '0.10.2',
      '0.10.3',
      '0.11.0',
      '0.11.1',
      '0.11.2',
      '0.11.3',
      '0.11.4',
      '0.11.5',
      '0.11.6',
      '0.11.7',
      '0.11.8',
      '0.11.9',
      '0.12.0',
      '0.12.1',
      '0.12.2',
      '0.12.3',
      '0.13.0',
      '0.13.1',
      '0.14.0',
      '0.14.1',
      '0.15.0',
      '0.15.1',
      '0.16.0',
      '0.16.1',
      '0.16.2',
      '0.17.0',
      '0.17.1',
      '0.18.0',
      '0.18.1',
      '0.18.2',
      '0.18.3',
      '0.19.0',
      '0.19.1',
      '0.20.0',
      '0.20.1',
      '0.20.2',
      '0.21.0',
      '0.21.1',
      '0.22.0',
      '0.22.1',
      '0.23.0',
      '0.23.1',
      '0.23.2',
      '0.24.0',
      '0.24.1',
      '0.24.2',
    ].includes(previous)
  ) {
    const project = before.find((key) => key.startsWith('project:'))
    assert(project)
    const prefix = 'versions:' + project.slice(8) + ':'
    if (startsEmpty) assert.equal(before.filter((k) => k.startsWith('project:')).length, 2)
    else
      assert.deepEqual(
        before.filter((k) => !k.startsWith(prefix)),
        ['active', 'info:' + project.slice(8), project],
      )
    if (previous === '0.9') assert(before.includes(prefix + 'list'))
    assert(before.some((key) => key.startsWith('project:') && before.includes('info:' + key.slice(8))))
  } else assert.deepEqual(before, ['active', 'info:legacy', 'song'])
  await page.locator('.projectTools .primary').click()
  await page.getByText('Namnlöst projekt', { exact: true }).waitFor()
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Mina projekt', exact: true }).click()
  page.once('dialog', (d) => d.accept())
  const remove = page.getByRole('button', {
    name: 'Radera Min gamla låt',
    exact: true,
  })
  await remove.click()
  await remove.waitFor({ state: 'detached' })
  const after = await storageKeys()
  if (startsEmpty) {
    const removed = before.filter((key) => key.startsWith('project:') && !after.includes(key))
    assert.equal(removed.length, 1)
    const id = removed[0].slice(8)
    assert(!after.some((key) => key === 'info:' + id || key.startsWith('versions:' + id + ':')))
  } else assert(!before.some((key) => key !== 'active' && after.includes(key)))
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Arkiv', exact: true }).click()
  await page.getByRole('button', { name: 'Tillgänglighet', exact: true }).waitFor()
  console.log('Verifierade migrering och radering i testprofilen utan kvarvarande kopia.')
  console.log(previous + ' → 0.24.3 med samma sparade projekt, 16 klipp och offlineuppspelning OK')
} finally {
  await browser.close()
  await server.close()
}
