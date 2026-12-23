import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Use the same mix with an empty offline recipient. Never use a user's profile or files.
const slow = process.argv.includes('--slow')
const old = process.argv.includes('--legacy')
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
const button = (page, name) => page.getByRole('button', { name, exact: true })
const field = (page, name) => page.getByLabel(name, { exact: true })
const saved = (page) => page.getByText('Sparat lokalt', { exact: true }).waitFor()
const decode = (bytes) => JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song
async function download(page, action) {
  const [file] = await Promise.all([page.waitForEvent('download'), action()])
  return readFile(await file.path())
}
async function file(page, name = 'Najad-projekt') {
  await button(page, 'Exportera').click()
  return download(page, () => page.getByText(name, { exact: true }).click())
}
const mix = (page) => file(page, 'WAV · färdig mix')
async function load(page, bytes) {
  const before = decode(bytes)
  await page
    .locator('input[accept=".najad"]')
    .setInputFiles({ name: 'Fyra.najad', mimeType: 'application/octet-stream', buffer: bytes })
  await page.locator('.title').getByText(before.title, { exact: true }).waitFor()
  await saved(page)
  assert.deepEqual(decode(await file(page)), before)
}
function compare(a, b) {
  assert.equal(a.length, b.length)
  let delta = 0,
    peak = 0
  for (let i = 44; i < a.length; i += 2) {
    delta = Math.max(delta, Math.abs(a.readInt16LE(i) - b.readInt16LE(i)))
    peak = Math.max(peak, Math.abs(a.readInt16LE(i)))
  }
  assert(peak > 1000)
  assert(delta <= 2, 'Skillnad i WAV ' + delta)
  return delta
}
async function offline(outDir = 'dist') {
  const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 }, hasTouch: true })
  page.on('pageerror', (e) => errors.push(e.message))
  try {
    await page.goto(server.resolvedUrls.local[0])
    await page.locator('.offline.ok').waitFor({ timeout: 90000 })
  } finally {
    await server.close()
  }
  await page.context().setOffline(true)
  await page.reload()
  await page.locator('.offline.ok').waitFor()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
  if (slow) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  page.setDefaultTimeout(18000)
  return page
}
async function template(page) {
  const click = (name) => button(page, name).click()
  await click('Musikmallar')
  await page.locator('.templates button').filter({ hasText: 'Fyra popackord' }).click()
  await page.locator('dialog').waitFor({ state: 'detached' })
  await saved(page)
  await page.locator('.clip').nth(1).click()
  await click('Ackordverktyg')
  await click('Variationer')
  await click('Lägg till basspår')
  await saved(page)
}
try {
  const owner = await offline()
  if (old) {
    const legacy = await offline('checks/version-0191')
    await template(legacy)
    const bytes = await file(legacy)
    const wav = await mix(legacy)
    await legacy.context().close()
    await load(owner, bytes)
    console.log('0.19.1 i aktuellt bygge, maximal skillnad i WAV', compare(wav, await mix(owner)))
  } else await template(owner)
  const click = (name) => button(owner, name).click()
  const original = decode(await file(owner))
  const originalWav = await mix(owner)
  const bass = (s) => s.tracks[2].clips[0].sound
  const edit = async () => {
    await owner.locator('.clip').nth(2).press('F2')
    await click('Syntstudio')
  }
  await edit()
  await click('Lyssna')
  await field(owner, 'Förinställning').selectOption({ label: 'Bas · Syra' })
  await field(owner, 'Anslag').press('ArrowRight')
  await field(owner, 'Filter').press('ArrowLeft')
  await button(owner.locator('.edTransport'), 'Stoppa').click()
  await click('Mina klanger')
  await field(owner, 'Favoritnamn').fill('Min skärgårdsbas')
  await click('Spara favorit')
  await owner.getByText('Favoriten sparades.', { exact: true }).waitFor()
  await click('Spara ändringar')
  await saved(owner)
  const bytes = await file(owner)
  const project = decode(bytes)
  assert.deepEqual(project.tracks.slice(0, 2), original.tracks.slice(0, 2))
  assert.deepEqual(bass(project).notes, bass(original).notes)
  assert.equal(bass(project).synth.cutoff, 720)
  assert.equal(bass(project).synth.attack, 5)
  assert(!bytes.includes('Min skärgårdsbas'))
  const wav = await mix(owner)
  assert(!wav.equals(originalWav))
  await click('Ångra (Ctrl+Z)')
  assert.deepEqual(decode(await file(owner)), original)
  compare(originalWav, await mix(owner))
  await click('Gör om (Ctrl+Y)')
  compare(wav, await mix(owner))
  await saved(owner)
  await click('Visa versionshistorik')
  await field(owner, 'Versionsnamn').fill('Egen bas')
  await click('Spara version')
  await button(owner, 'Hämta version Egen bas').waitFor()
  await click('Stäng')
  await edit()
  await click('Mina klanger')
  const favorites = field(owner, 'Välj favorit')
  await favorites.selectOption({ label: 'Min skärgårdsbas' })
  await field(owner, 'Favoritnamn').fill('Nytt namn')
  await click('Byt namn')
  await favorites.selectOption({ label: 'Nytt namn' })
  await click('Ta bort favorit')
  await click('Ja, ta bort')
  await owner.getByText('Favoriten togs bort.', { exact: true }).waitFor()
  await owner.keyboard.press('Escape')
  await owner.locator('dialog').waitFor({ state: 'detached' })
  await click('Visa versionshistorik')
  const archived = await download(owner, () => click('Hämta version Egen bas'))
  assert.deepEqual(decode(archived), project)
  await click('Stäng')
  assert.deepEqual(decode(await file(owner)), project)
  await click('Nytt notklipp på Bas')
  await click('Syntstudio')
  assert.equal(await field(owner, 'Filter').inputValue(), '720')
  await owner.keyboard.press('Escape')
  await owner.context().close()

  const receiver = await offline()
  await load(receiver, archived)
  await receiver.locator('.clip').nth(2).press('F2')
  await button(receiver, 'Syntstudio').click()
  await button(receiver, 'Mina klanger').click()
  await field(receiver, 'Välj favorit')
    .locator('option')
    .filter({ hasText: 'Ny favorit (0/48)' })
    .waitFor({ state: 'attached' })
  assert.equal(await field(receiver, 'Anslag').inputValue(), '5')
  await receiver.keyboard.press('Escape')
  await receiver.locator('dialog').waitFor({ state: 'detached' })
  await button(receiver, 'Spela').click()
  await button(receiver, 'Pausa').waitFor()
  await button(receiver, 'Stoppa').click()
  const maxDelta = compare(wav, await mix(receiver))
  await receiver.reload()
  await receiver.locator('.offline.ok').waitFor()
  assert.deepEqual(decode(await file(receiver)), project)
  compare(wav, await mix(receiver))
  console.log('Bas med komp och trummor, ångra/gör om, favorit, version och tom mottagare offline OK', {
    maxDelta,
    bytes: bytes.length,
  })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
