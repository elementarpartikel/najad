import assert from 'node:assert/strict'
import { takeTest } from './takeFixture.mjs'

const old = process.argv.includes('--old')
const outDir = old ? 'checks/version-0160' : process.argv.includes('--local') ? 'checks/spel162/dist' : 'dist'
await takeTest(
  async ({ page, btn, click, field, length, mode, begin, finish, play, exportSong, setOffset, errors }) => {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 2 })
    if (process.argv.includes('--slow')) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    const connect = async () => {
      await click('MIDI')
      await field('MIDI-ingång').waitFor()
      await click('Inräkning')
    }
    await click('Spela instrument')
    await connect()
    await begin()
    await play([[2, 60, 55]])
    // Chrome can revise its output latency while the same key is held.
    await page.evaluate(() => window.changeDelay(0.048))
    await play([[4, 60, 0], [6, 64, 100], [7, 64, 0], [8]])
    await page.evaluate(() => window.changeDelay(-0.048))
    // Hold a computer key while also touching and releasing its on-screen key.
    await play([[9, 'a', 1], [10]])
    await btn('Spela C3').click()
    const held = await btn('Spela C3').getAttribute('aria-pressed')
    await play([[12, 'a', 0], [125, 67, 92], [126, 67, 0], [128.1]])
    await finish(true)
    assert.equal(await length.inputValue(), '32')
    await click('Lägg till i låten')
    const first = (await exportSong()).tracks[0].clips[0]
    const melody = first.sound.notes.map(([x, n, l]) => [+x.toFixed(2), n, +l.toFixed(2)])
    console.log(outDir, { held, melody })
    assert.equal(held, old ? 'false' : 'true')
    if (old) assert(melody[2][2] <= 1.01)
    assert.deepEqual(
      melody,
      old
        ? [
            [2, 60, 1.68],
            [5.68, 64, 1],
            [9, 48, melody[2][2]],
            [125, 67, 1],
          ]
        : [
            [2, 60, 2],
            [6, 64, 1],
            [9, 48, 3],
            [125, 67, 1],
          ],
    )

    await page.locator('.clip').first().dblclick()
    await click('MIDI')
    await field('MIDI-ingång').waitFor()
    await setOffset(-150)
    await mode.selectOption('replace')
    await begin()
    // The delay places the tap inside the recorded interval even though it
    // arrived before the physical count-in ended. The new take is undoable.
    await play([[15.7, 62, 81], [15.9, 62, 0], [18]])
    await finish()
    const empty = await page.getByText(/Inga toner spelades in/).isVisible()
    console.log({ empty })
    assert.equal(empty, false)
    await click('Ångra toner')
    if (!old) {
      await begin()
      // Both attack and release precede the downbeat after correction.
      await play([[14.7, 62, 81], [14.9, 62, 0], [18]])
      await finish()
      await page.getByText(/Inga toner spelades in/).waitFor()
    }
    await click('Spara ändringar')
    await click('Lägg till spår')
    await page.getByText('Piano och orgel', { exact: true }).click()
    await connect()
    await setOffset(0)
    await begin()
    const backing = await page.evaluate(() => window.loops)
    assert(backing > 0)
    const events = []
    for (let i = 0; i < 128; i++) {
      for (const n of [60, 64, 67, 72]) events.push([i, n, 80])
      for (const n of [60, 64, 67, 72]) events.push([i + 0.6, n, 0])
    }
    await play([...events, [128.1]])
    await finish(true)
    assert.equal(await length.inputValue(), '32')
    await click('Lägg till i låten')
    const song = await exportSong()
    const clip = song.tracks[1].clips[0]
    assert.deepEqual(song.tracks[0].clips[0].sound.notes, first.sound.notes)
    assert.equal(clip.sound.notes.length, 512)
    assert.equal(clip.len, 32)
    assert.equal(Math.round(clip.sound.notes.at(-1)[0]), 127)
    await page.getByText('Sparat lokalt', { exact: true }).waitFor()
    await page.reload()
    await page.locator('.offline.ok').waitFor()
    assert.deepEqual((await exportSong()).tracks[1].clips[0].sound.notes, clip.sound.notes)
    assert.deepEqual(errors, [])
    console.log('Åtta takter med och utan komp, 512 toner, återstart och export offline OK')
  },
  outDir,
)
