import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { warm } from '../src/n5Presets.ts'

const old = process.argv.includes('--old')
const outDir = old
  ? 'checks/version-0241'
  : process.argv.includes('--isolated')
    ? 'checks/klang242/omprov'
    : 'dist'
const errors = []
const browser = await chromium.launch({ channel: 'chrome' })

// Use the same port for both builds, with a fresh profile for the older reader.
async function run(build, test) {
  const server = await preview({
    build: { outDir: build },
    preview: { host: '127.0.0.1', port: 4372, strictPort: true },
  })
  const page = await browser.newPage({ serviceWorkers: 'block' })
  try {
    page.setDefaultTimeout(10000)
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(server.resolvedUrls.local[0])
    await test(page)
  } finally {
    await page.context().close()
    await server.close()
  }
}

async function download(page) {
  await page.getByText('Sparat lokalt', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Exportera', exact: true }).click()
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Najad-projekt', { exact: true }).click(),
  ])
  return readFile(await file.path())
}
const instrument = (bytes) =>
  JSON.parse(bytes.subarray(8, 8 + bytes.readUInt32LE(4))).song.tracks[0].instrument
const upload = (page, buffer) =>
  page.locator('input[accept=".najad"]').setInputFiles({
    name: 'Klang.najad',
    mimeType: 'application/octet-stream',
    buffer,
  })
let neutral, effect
try {
  await run(outDir, async (page) => {
    const button = (name) => page.getByRole('button', { name, exact: true })
    const click = (name) => button(name).click()
    const open = () => click('Spela N-5 på N-5')
    const preset = page.getByLabel('Förinställning N-5')
    const slider = (name) => page.getByRole('slider', { name, exact: true })
    const cutoff = slider('Filterfrekvens')
    const room = slider('Rymd')
    const dialogs = []
    page.on('dialog', async (dialog) => {
      dialogs.push(dialog.message())
      await dialog.accept()
    })
    async function close(dirty) {
      // Let the editor notify its parent of the last change before Escape.
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      )
      await page.keyboard.press('Escape')
      await preset.waitFor({ state: 'detached' })
      assert.deepEqual(dialogs.splice(0), dirty ? ['Stäng och släng dina osparade ändringar i klippet?'] : [])
    }

    await click('Spela instrument')
    await click('N-5')
    await click('Skapa N-5-spår')
    await open()
    await preset.selectOption('2')
    await click('Ångra N-5')
    assert.equal(await cutoff.inputValue(), '1600')
    await cutoff.fill('900')
    await click('Återställ Filterfrekvens')
    assert.equal(await cutoff.inputValue(), old ? '410' : '1600')
    await click('Återställ klang')
    assert.equal(await preset.inputValue(), old ? '2' : '0')
    await close(old)

    await open()
    await preset.selectOption('2')
    await cutoff.press('Control+z')
    assert.equal(await preset.inputValue(), '0')
    await click('Gör om N-5')
    await cutoff.fill('900')
    await click('N-5')
    await click('N-5')
    await cutoff.press('Delete')
    assert.equal(await cutoff.inputValue(), old ? '900' : '410')
    await close(true)

    // The sound before loading the favorite is itself edited. Undo must restore
    // both this sound and its original reference, independently.
    await open()
    await cutoff.fill('850')
    await slider('Rum').fill('0.45')
    await click('Mina N-5-klanger')
    await page.getByLabel('Namn på ny N-5-klang').fill('Hall')
    await click('Spara ny klang')
    await page.getByText('Hall sparades.', { exact: true }).waitFor()
    await click('Stäng klanglistan')
    const loadFavorite = async () => {
      await click('Mina N-5-klanger')
      await page.getByLabel('Sparade N-5-klanger').selectOption({ label: '1. Hall' })
      await click('Hämta klang')
    }
    // Choosing an identical sound can still change its reset reference.
    await loadFavorite()
    await click('Ångra N-5')
    assert.equal(await cutoff.inputValue(), '850')
    assert.equal(await slider('Rum').inputValue(), '0.45')
    await click('Återställ klang')
    assert.equal(await cutoff.inputValue(), old ? '850' : '1600')
    await preset.selectOption('2')
    await cutoff.fill('570')
    await loadFavorite()
    await click('Ångra N-5')
    assert.equal(await cutoff.inputValue(), '570')
    await click('Återställ klang')
    assert.equal(await cutoff.inputValue(), old ? '850' : '410')
    await preset.selectOption('0')
    await loadFavorite()
    await cutoff.press('Control+z')
    await cutoff.press('Control+y')
    await click('Studie')
    await cutoff.fill('600')
    await click('Återställ Filterfrekvens')
    assert.equal(await cutoff.inputValue(), '850')
    await click('Enkelt')
    await room.fill('0.25')
    await click('Återställ klang')
    assert.equal(await room.inputValue(), '0.45')
    await close(true)

    await open()
    const fader = slider('Volymkurva Anslag')
    await fader.fill('0.4')
    await fader.press('Backspace')
    assert.equal(await fader.inputValue(), old ? '0.4' : '0.135')
    await fader.press('Delete')
    assert.equal(await fader.inputValue(), '0.135')
    await click('Enkelt')
    await room.fill('0.2')
    await room.press('Backspace')
    assert.equal(await room.inputValue(), old ? '0.2' : '0')
    assert(await room.evaluate((el) => document.activeElement === el))
    await room.fill('0.2')
    await room.press('Delete')
    assert.equal(await room.inputValue(), '0')
    assert.equal(await preset.inputValue(), old ? '-1' : '0')
    await close(old)

    // Check each extension separately and keep the last real effect when a
    // different control returns to zero.
    await open()
    for (const id of ['1', '2', '3', '0']) {
      await preset.selectOption(id)
      for (const name of ['Filterform', 'Drift', 'Chorus', 'Rum']) {
        await slider(name).fill('0.2')
        assert.equal(await preset.inputValue(), '-1')
        await click('Återställ ' + name)
        assert.equal(await preset.inputValue(), old ? '-1' : id)
      }
      await click('Bandpass')
      assert.equal(await preset.inputValue(), '-1')
      await click('Bandpass')
      assert.equal(await preset.inputValue(), old ? '-1' : id)
    }
    await click('Spara spårklang')
    neutral = await download(page)
    const zero = { ...warm, version: 2, morph: 0, drift: 0, chorus: 0, bandpass: false, room: 0 }
    assert.deepEqual(instrument(neutral), old ? zero : warm)
    await open()
    await slider('Rum').fill('0.2')
    await slider('Chorus').fill('0.1')
    await slider('Chorus').press('Home')
    await click('Spara spårklang')
    effect = await download(page)
    assert.deepEqual(instrument(effect), { ...zero, room: 0.2 })
    await open()
    await slider('Rum').press('Home')
    assert.equal(await slider('Rum').inputValue(), '0')
    await close(true)

    // A real v2 preset can also have its properties in a different order
    // after a round trip through the controls.
    await open()
    await preset.selectOption('4')
    await click('Spara spårklang')
    await open()
    await slider('Rum').press('Home')
    await click('Återställ Rum')
    assert.equal(await slider('Rum').inputValue(), '0.4')
    assert.equal(await preset.inputValue(), '4')
    await close(old)

    // Simulate a file saved by 0.24.1 with zeroed extension fields. Merely
    // opening the panel must not rewrite the saved patch.
    const data = JSON.parse(neutral.subarray(8, 8 + neutral.readUInt32LE(4)))
    data.song.tracks[0].name = 'Tidigare'
    data.song.tracks[0].instrument = zero
    const json = Buffer.from(JSON.stringify(data))
    const header = Buffer.from('NAJ1....')
    header.writeUInt32LE(json.length, 4)
    await upload(page, Buffer.concat([header, json]))
    await click('Öppna')
    await click('Spela N-5 på Tidigare')
    assert.equal(await preset.inputValue(), old ? '-1' : '0')
    await close(false)
    assert.deepEqual(instrument(await download(page)), zero)
    await click('Spela N-5 på Tidigare')
    await cutoff.fill('570')
    await click('Återställ klang')
    await click('Återställ klang')
    await click('Ångra N-5')
    assert.equal(await cutoff.inputValue(), '570', 'Upprepad återställning ska vara ett enda ångrasteg')
    console.log(outDir, 'Ångra, Gör om, panelbyte, favoriter, Delete, Backspace och utkast OK')
  })

  // The archived reader is local to release checks, outside the Git checkout.
  if (old || process.argv.includes('--prior')) {
    await run('checks/version-0232', async (page) => {
      const refused = page.getByText(/okänt spårinstrument|uppdatera Najad/i).first()
      await upload(page, effect)
      await refused.waitFor()
      await page.reload()
      await upload(page, neutral)
      if (old) await refused.waitFor()
      else {
        await page.getByRole('button', { name: 'Spela N-5 på N-5', exact: true }).waitFor()
        assert.deepEqual(instrument(await download(page)), warm)
      }
      console.log('0.23.2 avvisade v2 med Rum och', old ? 'avvisade' : 'öppnade', 'återställd klang')
    })
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
