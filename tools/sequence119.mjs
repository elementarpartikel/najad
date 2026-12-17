import assert from 'node:assert/strict'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const { values } = parseArgs({
  options: {
    seed: { type: 'string', default: '119' },
    steps: { type: 'string', default: '100' },
    old: { type: 'boolean' },
  },
})
function integer(name, min, max) {
  const raw = values[name]
  assert(
    /^(0|[1-9]\d*)$/.test(raw) && +raw >= min && +raw <= max,
    '--' + name + ' kräver ett heltal ' + min + '–' + max,
  )
  return +raw
}
const seed = integer('seed', 0, 0xffffffff)
const steps = integer('steps', 1, 10000)
let state = seed
function pick(items) {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0
  return items[Math.floor((state / 2 ** 32) * items.length)]
}

function fixture(title, bpm, pitch) {
  const clips = [0, 9.125].map((start, i) => ({
    id: title + i,
    start,
    offset: i / 8,
    len: i ? 4.875 : 8,
    sound: { name: title + i, category: 'Test', notes: [[3, pitch + i, 2]], kind: 2, beats: 8 },
  }))
  const track = { id: title, name: title, kind: 2, volume: 0.8, pan: 0, mute: false, solo: false, clips }
  return { title, version: 1, master: 0.8, bpm, tracks: [track], assets: {} }
}

const port = 4283
const outDir = values.old ? 'checks/version-0118' : 'dist'
const server = await preview({
  build: { outDir },
  preview: { host: '127.0.0.1', port, strictPort: true },
})
const errors = []
const trace = []
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://127.0.0.1:' + port + '/')
  await page.getByText('Redo offline', { exact: true }).waitFor({ timeout: 60000 })
  await page.context().setOffline(true)
  await page.reload()
  const button = (name) => page.getByRole('button', { name, exact: true })
  const saved = () => page.getByText('Sparat lokalt', { exact: true }).waitFor()
  const press = (key) => page.keyboard.press(key)
  await saved()
  const emptyId = await page.evaluate(() => sessionStorage.getItem('najad-tab-project'))
  assert(emptyId)
  const projects = []
  const seen = new Set()
  let current
  const past = [],
    future = []

  async function check() {
    // A previous project's saved badge alone cannot confirm a successful switch.
    await page.locator('button.title b').filter({ hasText: current.song.title }).waitFor()
    await saved()
    const snapshot = await page.evaluate(
      async (ids) => {
        const read = (req) =>
          new Promise((resolve, reject) => {
            req.onsuccess = () => resolve(req.result)
            req.onerror = () => reject(req.error)
          })
        const db = await read(indexedDB.open('najad-studio'))
        const store = db.transaction('session').objectStore('session')
        db.close()
        const keys = ['active', ...ids.map((id) => 'project:' + id)]
        const [all, ...data] = await Promise.all([
          read(store.getAllKeys()),
          ...keys.map((k) => read(store.get(k))),
        ])
        return {
          projects: all.filter((k) => k.startsWith('project:')),
          storage: Object.fromEntries(keys.map((k, i) => [k, data[i]])),
          tab: sessionStorage.getItem('najad-tab-project'),
          title: document.querySelector('button.title b').textContent,
          offline: !navigator.onLine && !!navigator.serviceWorker.controller,
          tick: parseFloat(document.querySelector('.timeline').style.getPropertyValue('--tick')),
          clips: Array.from(document.querySelectorAll('.clip'), (c) => ({
            id: c.dataset.clip,
            label: c.getAttribute('aria-label'),
            timing: c.getAttribute('aria-description'),
            left: parseFloat(c.style.left),
            width: parseFloat(c.style.width),
          })),
        }
      },
      projects.map((p) => p.id),
    )
    const { storage, clips } = snapshot
    assert.deepEqual(errors, [])
    assert(snapshot.offline)
    assert.equal(snapshot.tab, current.id)
    assert.equal(snapshot.title, current.song.title)
    assert.equal(storage.active, current.id)
    assert.deepEqual(
      snapshot.projects,
      [emptyId, ...projects.map((p) => p.id)].map((id) => 'project:' + id).sort(),
    )
    const track = current.song.tracks[0]
    assert.equal(clips.length, track.clips.length)
    const decimal = (n) => n.toFixed(2).replace('.', ',')
    track.clips.forEach((c, i) => {
      const actual = clips[i]
      // Only a newly created clip gets its opaque identifier from the DOM.
      if (!c.id) {
        assert(actual.id && !seen.has(actual.id))
        c.id = actual.id
      }
      seen.add(c.id)
      assert.equal(actual.id, c.id)
      assert.equal(actual.label, c.sound.name + ' på ' + track.name)
      assert(Math.abs(actual.left - c.start * snapshot.tick) < 0.1, 'Fel klipposition')
      assert(Math.abs(actual.width - Math.max(5, c.len * snapshot.tick - 2)) < 0.1, 'Fel klippbredd')
      assert(
        actual.timing.startsWith(
          'Start vid slag ' + decimal(c.start + 1) + ', längd ' + decimal(c.len) + ' slag.',
        ),
        actual.timing,
      )
    })
    for (const { id, song } of projects) assert.deepEqual(storage['project:' + id], song)
    assert.equal(await button('Ångra (Ctrl+Z)').isEnabled(), !!past.length)
    assert.equal(await button('Gör om (Ctrl+Y)').isEnabled(), !!future.length)
  }

  for (const song of [fixture('Alfa', 120, 60), fixture('Beta', 90, 67)]) {
    trace.push('Importera ' + song.title)
    const header = Buffer.from(JSON.stringify({ song, index: [] }))
    const prefix = Buffer.from('NAJ1....')
    prefix.writeUInt32LE(header.length, 4)
    await page.locator('input[accept=".najad"]').setInputFiles({
      name: song.title + '.najad',
      mimeType: 'application/x-najad',
      buffer: Buffer.concat([prefix, header]),
    })
    if (projects.length) await button('Öppna').click()
    await page.locator('button.title b').filter({ hasText: song.title }).waitFor()
    await saved()
    const id = await page.evaluate(() => sessionStorage.getItem('najad-tab-project'))
    assert(id && !projects.some((p) => p.id === id))
    current = { id, song }
    projects.push(current)
    await check()
  }

  const start = ['dela', 'ångra', 'gör om', 'byt', 'duplicera', 'ladda om', 'byt']
  for (let step = 0; step < steps; step++) {
    const track = current.song.tracks[0]
    const clips = track.clips
    const long = clips.filter((c) => c.len > 0.25)
    const actions = ['flytta', 'flytta', 'byt', 'ladda om']
    if (clips.length > 1) actions.push('radera', 'radera')
    if (clips.length < 24) {
      actions.push('duplicera', 'duplicera')
      if (long.length) actions.push('dela', 'dela')
    }
    if (past.length) actions.push('ångra', 'ångra', 'ångra')
    if (future.length) actions.push('gör om', 'gör om', 'gör om', 'gör om')
    const action = start[step] ?? pick(actions)
    trace.push(step + 1 + ' ' + current.song.title + ' ' + action)
    if (action === 'byt' || action === 'ladda om') {
      past.length = future.length = 0
      if (action === 'byt') {
        current = projects.find((p) => p !== current)
        await button('Mina projekt').click()
        await button('Öppna ' + current.song.title).click()
        await page.locator('dialog').waitFor({ state: 'hidden' })
      } else await page.reload()
    } else if (action === 'ångra' || action === 'gör om') {
      const undo = action === 'ångra'
      ;(undo ? future : past).push(clips)
      track.clips = (undo ? past : future).pop()
      await press(undo ? 'Control+z' : 'Control+y')
    } else {
      const c = pick(action === 'dela' ? long : clips)
      const i = clips.indexOf(c)
      trace[trace.length - 1] += ' klipp ' + (i + 1)
      past.push(clips)
      if (past.length > 40) past.shift()
      future.length = 0
      const snap = button('Fäst mot rutnätet')
      if ((await snap.getAttribute('aria-pressed')) === 'true') await snap.click()
      await page.locator('.clip').nth(i).press('Enter')
      if (action === 'dela') {
        const n = pick([1, 3, 5, 7].filter((k) => k / 4 < c.len))
        trace[trace.length - 1] += ' +' + n + '/4'
        const d = n / 4
        track.clips = clips.toSpliced(
          i,
          1,
          { ...c, len: d },
          { ...c, id: null, start: c.start + d, offset: c.offset + d, len: c.len - d },
        )
        for (let j = 0; j < n; j++) await press('ArrowRight')
        await press('s')
      } else if (action === 'duplicera') {
        const end = c.start + c.len
        track.clips = clips.map((x) => (x.start < end ? x : { ...x, start: x.start + c.len }))
        track.clips.push({ ...c, id: null, start: end })
        await press('Control+d')
      } else if (action === 'radera') {
        track.clips = clips.toSpliced(i, 1)
        await press('Delete')
      } else {
        track.clips = clips.with(i, { ...c, start: c.start + 0.25 })
        await press('Shift+ArrowRight')
      }
    }
    await check()
  }
  console.log(outDir, { seed, steps, status: 'OK offline' })
} catch (error) {
  console.error(
    'node tools/sequence119.mjs' + (values.old ? ' --old' : '') + ' --seed=' + seed + ' --steps=' + steps,
  )
  console.error(trace.join('\n'), errors)
  throw error
} finally {
  await browser?.close()
  await server.close()
}
