import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const old = process.env.NAJAD_COMPARE_0190 === '1'
const root = old ? '/checks/src-0190/src/' : '/src/'
const load = (name) => server.ssrLoadModule(root + name + '.ts')
const { fresh, clip, track, meters, barLength } = await load('music')
const { sounding } = await load('sounding')
const { variation, barCount, fitsPatterns, wholePhrase } = await load('variations')
globalThis.indexedDB = { open: () => ({}) }
const { archive, openArchive } = await load('storage')

const chord = (beats) => ({
  kind: 2,
  name: 'C',
  category: 'Ackord',
  beats,
  notes: [48, 52, 55].map((n) => [0, n, beats * 4]),
})
test('Ingen extra takt vid en osparbar rest, kortaste sparbara anslaget finns kvar', async () => {
  for (const meter of meters) {
    const bar = barLength({ meter })
    const bars = Math.floor(32 / bar)
    for (const tail of [0, 0.0000004, 0.01 / 4, 0.25]) {
      const end = bars * bar + tail
      const source = clip(chord(bar), 0, 120, end)
      const p = { ...fresh(), meter, tracks: [track(2, [source])] }
      const spans = sounding(p, p.tracks[0].id, 0, end)
      const range = { start: 0, end }
      const extra = tail >= 0.01 / 4
      if (old && tail === 0.0000004) {
        assert.equal(barCount(p, range), bars + 1)
        assert.throws(() => variation(p, range, spans, 'Komp', 'Flygel', []), /för kort ackord/)
        continue
      }
      assert.equal(barCount(p, range), bars + Number(extra))
      const result = variation(p, range, spans, 'Komp', 'Flygel', [])
      assert.equal(result.clips.flatMap((c) => c.sound.notes).length, (bars + Number(extra)) * 3)
      if (extra) {
        const last = result.clips.at(-1)
        const [step, pitch, duration] = last.sound.notes.at(-3)
        assert.equal(last.start + step / 4, bars * bar)
        assert.equal(pitch, 48)
        if (tail === 0.01 / 4) assert.equal(duration, 0.01)
      }
      const reopened = await openArchive(await archive(result.song))
      assert.deepEqual(reopened.tracks[0].clips, [source])
      assert.deepEqual(reopened.tracks[1].clips, result.clips)
    }
  }
})

test('Del av sista takten ryms i ett fullt spår, nästa hela takt kräver eget klipp', () => {
  for (const meter of ['5/4', '3/4', '6/8']) {
    const bar = barLength({ meter })
    for (const len of [30, 31, 32]) {
      const sound = chord(len)
      const clips = Array.from({ length: 2000 }, (_, i) => clip(sound, i * 32, 120))
      const p = { ...fresh(), meter, tracks: [track(2, clips)] }
      const range = { start: 0, end: len }
      const spans = sounding(p, p.tracks[0].id, 0, len)
      const make = () => variation(p, range, spans, 'Komp', 'Flygel', [], clips[0])
      if (old && len > 30) {
        assert.throws(make, /2 000 klipp/)
        continue
      }
      const result = make()
      assert.deepEqual(
        result.clips.map((c) => c.len),
        [len],
      )
      assert.equal(result.song.tracks[0].clips.length, 2000)
      assert.equal(result.song.tracks[0].clips[1], clips[1])
      assert.equal(clips[0].sound, sound)
    }
    const end = 30 + bar
    const p = { ...fresh(), meter, tracks: [track(2, [clip(chord(bar), 0, 120, end)])] }
    const spans = sounding(p, p.tracks[0].id, 0, end)
    const result = variation(p, { start: 0, end }, spans, 'Komp', 'Flygel', [])
    assert.deepEqual(
      result.clips.map((c) => c.len),
      [30, bar],
    )
    assert.equal(fitsPatterns(p, { start: 0, end: 60002 }), !old)
    assert.equal(fitsPatterns(p, { start: 0, end: 60003 }), false)
  }
})

test('Helt genererat komp förblir ersättningsbart efter start mellan slag', async () => {
  for (const meter of meters) {
    const bar = barLength({ meter })
    const len = Math.floor(32 / bar) * bar + 32
    const start = 10.007,
      end = start + len
    const p = { ...fresh(), meter, tracks: [track(2, [clip(chord(bar), start, 120, len)])] }
    const spans = sounding(p, p.tracks[0].id, start, end)
    const result = variation(p, { start, end }, spans, 'Komp', 'Flygel', [])
    const saved = await openArchive(await archive(result.song))
    const [first, last] = saved.tracks[1].clips
    if (old && len === 62) {
      assert.equal(saved.tracks[1].clips.length, 3)
      continue
    }
    assert.equal(saved.tracks[1].clips.length, 2)
    assert.equal(last.len, old ? 32.00000000000001 : 32)
    assert(wholePhrase(first))
    assert.equal(wholePhrase(last), !old)
    assert.equal(wholePhrase({ ...last, len: 32.0000001 }), false)
  }
})
