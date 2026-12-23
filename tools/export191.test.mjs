import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { parseMidi } from 'midi-file'

const old = process.env.NAJAD_COMPARE_0190 === '1'
const root = old ? '/checks/src-0190/src/' : '/src/'
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const load = (file) => server.ssrLoadModule(root + file)
globalThis.indexedDB = { open: () => ({}) }
const { fresh, meters, track, clip, barLength, transpose } = await load('music.ts')
const { archive, openArchive } = await load('storage.ts')
const { timelineNotes, midi } = await load('midiFile.tsx')
const { sounding } = await load('sounding.ts')
const attacks = async (p) => {
  const file = parseMidi(new Uint8Array(await midi(p, p.tracks).arrayBuffer()))
  let tick = 0
  return file.tracks[1].flatMap((e) => {
    tick += e.deltaTime
    return e.type === 'noteOn' ? [[tick, e.noteNumber]] : []
  })
}
const part = (meter, tones, offset, len, kind = 2, start = 0) => {
  const p = { ...fresh(), meter, tonality: 'D dur' }
  const sound = { kind, category: 'Prov', name: 'Delning', beats: barLength(p) * 2, notes: tones }
  p.tracks = [track(kind, [{ ...clip(sound, start, p.bpm, len), offset }])]
  return p
}
test('Notblad och MIDI efter fri delning följer samma ackord som den hörbara delen i alla taktarter', async () => {
  for (const meter of meters) {
    const bar = barLength({ meter }),
      step = bar * 4
    const notes = [
      [48, 52, 55],
      [53, 57, 60],
    ].flatMap((a, i) => a.map((n) => [step * i, n, step]))
    for (const residue of [0, 1e-14, -1e-14, 1 / 4096]) {
      for (const right of [false, true]) {
        const drift = right ? -residue : residue
        const song = await openArchive(
          await archive(part(meter, notes, right ? bar + drift : 0, right ? bar - 0.25 : bar + drift)),
        )
        const lane = song.tracks[0]
        const symbols = sounding(song, lane.id, 0, lane.clips[0].len).map((s) => s.symbol)
        const real = residue === 1 / 4096
        const both = real || (old && residue > 0)
        assert.deepEqual(
          symbols.filter((s, i) => s !== symbols[i - 1]),
          real ? ['D', 'G'] : right ? ['G'] : ['D'],
        )
        const pitches = (both ? notes : right ? notes.slice(3) : notes.slice(0, 3)).map(
          (n) => n[1] + transpose(song),
        )
        assert.deepEqual(
          timelineNotes(lane, song).map((n) => n[1]),
          pitches,
        )
        assert.deepEqual(
          (await attacks(song)).map((n) => n[1]),
          pitches,
        )
      }
    }
  }
})
test('Ett trumslag precis vid höger klippstart finns kvar, ett tidigare slag får inte följa med', async () => {
  for (const offset of [4, 4 + 1e-14, 4.0002]) {
    const p = part(
      '4/4',
      [
        [16, 4, 1],
        [20, 3, 1],
      ],
      offset,
      3,
      0,
    )
    const expected =
      offset === 4.0002 || (old && offset > 4)
        ? [[480, 38]]
        : [
            [0, 36],
            [480, 38],
          ]
    assert.deepEqual(await attacks(p), expected)
  }
})
test('Sista anslaget i ett avklippt mönster flyttas inte till nästa takt i MIDI', async () => {
  for (const meter of meters) {
    const bar = barLength({ meter }),
      tick = 480 * bar
    const late = part(meter, [[bar * 4 - 0.001, 60, 1]], 0, bar)
    assert.deepEqual(await attacks(late), [[old ? tick : tick - 1, 62]])
    const exact = part(meter, [[0, 60, 1]], 0, bar, 2, bar)
    assert.deepEqual(await attacks(exact), [[tick, 62]])
    const earlier = part(meter, [[bar * 4 - 0.02, 60, 1]], 0, bar)
    assert.deepEqual(await attacks(earlier), [[tick - 2, 62]])
  }
})
