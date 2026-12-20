import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const load = (name) => server.ssrLoadModule('/src/' + name + '.ts')
const { fresh, clip, find, library } = await load('music')
const { loopKey, librarySound } = await load('loopKey')
const { editedPattern, patternTitle } = await load('patternTitle')
const { analyzeHarmony, harmonySource, harmonyBarCount } = await load('harmony')
const p = fresh()
const rain = find('Rain Neon')
const bars = (s, song = p, offset = 0, len = s.beats) =>
  analyzeHarmony(song, { ...clip(s, 7.5, song.bpm, len), offset })
const names = (result) => result.map((b) => b.best?.name)
const notes = (events, beats = 4) => ({
  kind: 2,
  category: 'Ackord',
  name: 'Falsk rubrik',
  beats,
  notes: events,
})
const together = (pitches, at = 0, duration = 16) => pitches.map((n) => [at, n, duration])

test('Rain Neon och Marimba Groove följer ljudet, tonhöjden och vald del av loopen', () => {
  const result = bars(rain)
  assert.deepEqual(names(result), ['Dm', 'B♭', 'Gm', 'A'])
  assert.deepEqual(result[0].best.notes, [50, 53, 57])
  assert.equal(result[3].alternative.name, 'A7')
  assert.deepEqual(result[3].alternative.notes, [57, 61, 64, 67])
  assert.deepEqual(names(bars(rain, p, 4.125, 11.875)), ['B♭', 'Gm', 'A'])
  assert.deepEqual(names(bars(rain, p, 44, 8)), ['A', 'Dm'])
  assert.deepEqual(names(bars(rain, p, 15.75, 4)), ['Dm'])
  assert.deepEqual(names(bars(rain, p, 0, 32)), [...names(result), ...names(result)])
  assert.equal(bars(rain, p, 0, 0.2)[0].best, undefined)
  const em = { ...p, tonality: 'E moll' }
  assert.deepEqual(names(bars(librarySound(rain, em), em)), ['Em', 'C', 'Am', 'B'])
  assert.deepEqual(names(bars({ ...rain, loopPitch: 0 }, em)), names(result))
  const marimba = bars(find('Marimba Groove'))
  assert.deepEqual(names(marimba), ['C', 'F', 'C', 'G'])
  assert(marimba[1].uncertain)
})

test('Alla märkta ljudloopar tål tolv transponeringar med bevarade intervall och osäkerhet', () => {
  const loops = library.filter(loopKey)
  assert.equal(loops.length, 123)
  const summary = { bars: 0, clear: 0, uncertain: 0, empty: 0, alternatives: 0 }
  for (const s of loops) {
    const sound = librarySound(s, p)
    assert.equal(harmonySource(p, clip(sound, 0, p.bpm)), 'audio')
    const before = JSON.stringify(sound)
    const original = bars(sound)
    for (const b of original) {
      summary.bars++
      if (!b.best) {
        assert(b.uncertain)
        summary.empty++
      } else if (b.uncertain) summary.uncertain++
      else summary.clear++
      if (b.alternative) {
        assert.notEqual(b.best.name, b.alternative.name)
        summary.alternatives++
      }
    }
    for (let shift = -6; shift < 6; shift++) {
      const shifted = bars({ ...sound, loopPitch: shift })
      for (const [j, b] of shifted.entries()) {
        const message = s.name + ' takt ' + (j + 1) + ' steg ' + shift
        assert.equal(b.uncertain, original[j].uncertain, message)
        for (const candidate of ['best', 'alternative'])
          assert.deepEqual(
            b[candidate]?.notes.map((n) => n % 12),
            original[j][candidate]?.notes.map((n) => (n + shift + 12) % 12),
            message,
          )
      }
    }
    assert.equal(JSON.stringify(sound), before)
  }
  assert.equal(summary.bars, 492)
  assert(summary.empty && summary.uncertain && summary.clear && summary.alternatives)
  console.log('Tonartsmärkta loopar', summary)
})

test('Inga ljudgissningar för trummor, okända filer, egna ljud eller äldre tempoändrade effekter', () => {
  const wet = library.find((s) => loopKey(s) && s.fx && s.bpm !== p.bpm)
  for (const s of [
    find('Boom Bap'),
    wet,
    { ...rain, file: 'saknas' },
    { ...rain, file: 'toString' },
    { ...rain, key: undefined },
    { ...rain, beats: 2 },
    { ...rain, kind: 0 },
    { ...notes(together([0, 2, 4])), kind: 0 },
  ])
    assert.deepEqual(bars(s), [])
  assert.deepEqual(bars(rain, { ...p, assets: { [rain.file]: new Blob() } }), [])
  assert.equal(bars(wet, { ...p, bpm: wet.bpm }).length, 4)
  assert.equal(bars(librarySound(wet, p)).length, 4)
})

test('Notklipp tolkas från verkliga toner, även septimor, omvändningar och tonartsbyten', () => {
  const dm = { ...p, tonality: 'D moll' }
  for (const [keys, name] of [
    [[64, 67, 72], 'C'],
    [[60, 63, 67], 'Cm'],
    [[60, 63, 66], 'Cdim'],
    [[60, 64, 67, 70], 'C7'],
    [[60, 64, 67, 71], 'Cmaj7'],
    [[60, 63, 67, 70], 'Cm7'],
    [[60, 63, 66, 70], 'Cm7♭5'],
  ]) {
    const [bar] = bars(notes(together(keys)))
    assert.equal(bar.best.name, name)
    assert(!bar.uncertain)
    assert.equal(bars(notes(together(keys)), dm)[0].best.name, name.replace(/^C/, 'F'))
  }
  const extreme = bars(notes(together([119, 122, 127])), dm)
  assert.equal(extreme[0].uncertain, true)
})

test('Tysta takter och ensamma toner blir pauser. En melodi kan ha flera tolkningar.', () => {
  const mono = notes(
    [
      [0, 60, 8],
      [8, 72, 8],
    ],
    8,
  )
  for (const b of bars(mono)) {
    assert.equal(b.best, undefined)
    assert.equal(b.alternative, undefined)
    assert(b.uncertain)
  }
  const [chord] = bars(
    notes([
      [0, 60, 4],
      [4, 64, 4],
      [8, 67, 4],
    ]),
  )
  assert.equal(chord.best.name, 'C')
  assert(chord.uncertain)
  const [open] = bars(notes(together([60, 67])))
  assert(open.uncertain)
  assert.deepEqual([open.best.name, open.alternative.name].sort(), ['C', 'Cm'])
  for (const n of [61, 62, 66]) {
    const [bar] = bars(notes(together([60, n])))
    assert.deepEqual(bar, { uncertain: true })
  }
  assert.equal(bars(notes(together(Array.from({ length: 12 }, (_, i) => 60 + i))))[0].best, undefined)
})

test('Delning, hållen ton, kort avslut och varv i olika taktarter', () => {
  assert.equal(harmonyBarCount(p, 32.0000004), 8)
  assert.equal(harmonyBarCount(p, 32.25), 9)
  const two = notes([...together([60, 64, 67]), ...together([62, 65, 69], 16)], 8)
  assert.deepEqual(names(bars(two, p, 4, 4)), ['Dm'])
  assert.deepEqual(names(bars(two, p, 4, 6.375)), ['Dm', 'C'])
  assert.deepEqual(names(bars(two, p, 3.8, 4)), ['Dm'])
  assert.deepEqual(names(bars(two, p, 1.3, 1)), ['C'])
  assert.deepEqual(names(bars(two, p, 4, 4 + 1e-10)), ['Dm'])
  assert.deepEqual(names(bars(two, { ...p, meter: '2/4' })), ['C', 'C', 'Dm', 'Dm'])
  const triple = notes([...together([60, 64, 67], 0, 12), ...together([62, 65, 69], 12, 12)], 6)
  for (const meter of ['3/4', '6/8'])
    assert.deepEqual(names(bars(triple, { ...p, meter }, 3, 6)), ['Dm', 'C'])
  const short = notes(together([60, 64, 67], 0, 4), 1)
  assert.deepEqual(names(bars(short, { ...p, meter: '5/4' }, 0.1, 1000)), Array(6).fill('C'))
  assert.equal(bars(short, p, 0, 1000).length, 8)
})

test('En ton som förlängs in i en paus gör paustecknet i ackordrubriken inaktuellt', () => {
  const dm = { ...p, tonality: 'D moll' }
  const pulse = (duration) => ({
    ...notes(
      [0, 4, 8, 12].flatMap((at) => together([48, 52, 55], at, at === 12 ? duration : 3.1)),
      8,
    ),
    name: 'C · –',
  })
  const initial = pulse(3.1)
  const boundary = editedPattern(initial, pulse(4), dm)
  assert.equal(patternTitle(boundary, dm), 'F · –')
  assert.deepEqual(names(bars(boundary, dm)), ['F', undefined])
  const extended = editedPattern(initial, pulse(8), dm)
  assert.deepEqual(names(bars(extended, dm)), ['F', 'F'])
  assert.equal(extended.name, 'Redigerade ackord')
  assert.equal(editedPattern(initial, { ...pulse(8), name: 'Eget namn' }, dm).name, 'Eget namn')
  const repeated = { ...pulse(8), name: 'C · C' }
  assert.equal(patternTitle(repeated, dm), 'F · F')
})

test('Transponering förbi MIDI-gränsen döljer ackordsymbolen tills tonerna ryms igen', () => {
  for (const [tonality, base, validBase] of [
    ['D moll', 120, 115],
    ['F♯ dur', 0, 6],
  ]) {
    const song = { ...p, tonality }
    const chord = (n) => ({ ...notes(together([n, n + 4, n + 7])), name: 'C' })
    const initial = chord(base)
    const title = patternTitle(initial, song)
    assert.equal(bars(initial, song)[0].best, undefined)
    assert.equal(title, 'Ackord utanför MIDI-området')
    const saved = editedPattern(initial, { ...initial, name: title }, song)
    assert.equal(saved.name, 'C')
    assert.equal(patternTitle(saved, p), 'C')
    assert.equal(patternTitle(saved, song), title)
    assert.equal(editedPattern(initial, { ...initial, name: 'Eget namn' }, song).name, 'Eget namn')
    const edge = chord(validBase)
    assert.equal(patternTitle(edge, song), 'C')
    assert.equal(bars(edge, song)[0].best.name, 'C')
  }
})
