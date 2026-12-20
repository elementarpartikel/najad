import assert from 'node:assert/strict'
import { takeTest } from './takeFixture.mjs'

await takeTest(
  async ({
    page,
    btn,
    click,
    field,
    length,
    mode,
    begin,
    finish,
    play,
    exportSong,
    setOffset,
    screenshot,
    errors,
  }) => {
    await click('Spela instrument')
    await click('MIDI')
    await field('MIDI-ingång').waitFor()
    await click('Inräkning')
    await length.selectOption('16')
    await click('Ångra toner')
    assert.equal(await length.inputValue(), 'auto')
    await click('Gör om toner')
    assert.equal(await length.inputValue(), '16')
    await length.selectOption('auto')
    await click('Ångra toner')
    assert.equal(await length.inputValue(), '16')
    await click('Gör om toner')
    await setOffset(-150)
    await begin()
    await play([[2, 60, 65], [3, 60, 0], [125, 64, 100], [126, 64, 0], [128.1]])
    await finish(true)
    assert.equal(await length.inputValue(), '32')
    await click('Ångra toner')
    await setOffset(150)
    assert.equal(await length.inputValue(), 'auto')
    await begin()
    await play([
      [2, 60, 55],
      [2, 'd', 1],
      [3, 60, 0],
      [3, 'd', 0],
      [6, 'a', 1],
      [7, 90, 120],
    ])
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await play([[8, 90, 0], [10, 'a', 0], [33]])
    await page.locator('.redTime').filter({ hasText: 'Takt 3' }).waitFor()
    await play([[34, 64, 70], [35, 64, 0], [36]])
    await finish()
    assert.equal(await length.inputValue(), '12')
    assert.equal(await mode.inputValue(), 'layer')
    await screenshot('tagning')
    // An empty replacement leaves the first take untouched and does not play over it.
    await mode.selectOption('replace')
    await begin()
    assert.equal(await page.evaluate(() => window.loops), 0)
    await play([[2]])
    await finish()
    await page.getByText(/Inga toner spelades in/).waitFor()
    await click('Inräkning')
    await begin()
    // The fake clock starts with the first metronome click, 16 steps before bar one.
    await play([[15.6, 60, 110], [15.8, 60, 0], [15.9]])
    await finish()
    await click('Inräkning')
    await page.getByText(/Inga toner spelades in/).waitFor()
    await begin()
    await play([[2, 62, 90], [3, 62, 0], [4]])
    await finish()
    await click('Ångra toner')
    await click('Lägg till i låten')
    const clip = (await exportSong()).tracks[0].clips[0]
    assert.equal(clip.len, 12)
    const describe = (notes) =>
      notes.map(([x, n, l, v]) => [+x.toFixed(3), n, +l.toFixed(3), Math.round(v * 127)])
    assert.deepEqual(describe(clip.sound.notes), [
      [1, 60, 1, 55],
      [2, 52, 1, 127],
      [6, 90, 1, 120],
      [6, 48, 4, 127],
      [33, 64, 1, 70],
    ])
    await page.locator('.clip').first().dblclick()
    await click('MIDI')
    await field('MIDI-ingång').waitFor()
    await click('Inräkning')
    await click('Auto-kvantisera')
    await click('MIDI-inställningar')
    await screenshot('midi')
    await page.locator('.midiSettings').getByText('Klar', { exact: true }).click()
    await begin()
    assert.equal(await page.evaluate(() => window.loops), 1)
    await play([[5.8, 67, 100], [5.98, 67, 0], [6.15, 67, 35], [6.35, 67, 0], [48.3]])
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    assert(await btn('Avsluta tagning').isVisible())
    await play([[48.6, 70, 50], [49.1]])
    await finish(true)
    await click('Spara ändringar')
    const out = (await exportSong()).tracks[0].clips[0].sound
    assert.deepEqual(describe(out.notes.slice(5)), [
      [4.8, 67, 0.18, 100],
      [5.15, 67, 0.2, 35],
      [47, 70, 1, 50],
    ])
    assert.equal(out.notes.length, 8)
    assert.deepEqual(errors, [])
    console.log(
      'Offline. Tre och åtta takter, separat MIDI-tid, avbruten inräkning, tom omtagning, ångra, pålägg, snabba omtag och sista MIDI-anslaget OK',
    )
  },
)
