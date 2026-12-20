import assert from 'node:assert/strict'
import { takeTest } from './takeFixture.mjs'

// A negative adjustment can admit an attack before the usual start tolerance.
// While that key is held Chrome revises outputLatency by 48 ms.
await takeTest(async ({ click, field, begin, setOffset, play, page, finish, exportSong, errors }) => {
  await click('Spela instrument')
  await click('MIDI')
  await field('MIDI-ingång').waitFor()
  await setOffset(-150)
  await begin()
  await play([[15.1, 60, 80]])
  await page.evaluate(() => window.changeDelay(0.048))
  await play([[16.1, 60, 0], [17, 64, 80], [18, 64, 0], [19]])
  await finish()
  await click('Lägg till i låten')
  const song = await exportSong()
  const notes = song.tracks[0].clips[0].sound.notes.map(([x, n, l]) => [+x.toFixed(2), n, +l.toFixed(2)])
  console.log('Ändrad utgångslatens efter tidigt MIDI-anslag', notes)
  assert.deepEqual(notes, [
    [0.1, 60, 1],
    [2, 64, 1],
  ])
  assert.deepEqual(errors, [])
})
