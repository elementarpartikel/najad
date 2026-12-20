import fs from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { projectReducer, projectState, withTrack } from '../src/projectState.ts'
import { fromFader, toFader, tailSeconds, tailFrames } from '../src/levels.ts'
import { renderPattern } from '../src/pattern.ts'

test('Täta reglageändringar delar ett historiksteg, ångra och gör om behåller låten', () => {
  const first = { tracks: [], master: 0.8 }
  const commit = (state, master, at) =>
    projectReducer(state, { type: 'commit', key: 'master', at, song: { ...first, master } })
  const state = commit(commit(projectState(first), 0.7, 100), 0.6, 200)
  assert.equal(state.past.length, 1)
  const restored = projectReducer(state, { type: 'undo' })
  assert.equal(restored.song, first)
  assert.equal(projectReducer(restored, { type: 'redo' }).song.master, 0.6)
  assert.equal(commit(restored, 0.2, 300).future.length, 0)
  let history = state
  for (let i = 1; i <= 50; i++) history = commit(history, i / 50, i * 1000)
  assert.equal(history.past.length, 40)
  assert.deepEqual(projectReducer(history, { type: 'open', song: first }), projectState(first))
})
test('Borttagning rensar grupper och effektkurvor utan att ändra originalet', () => {
  const song = {
    tracks: [{ id: 'a', effects: [{ type: 'EQ' }], automation: { EQ: {}, Volym: {} } }, { id: 'b' }],
    groups: [{ tracks: ['a', 'b'] }],
  }
  const after = withTrack(song, 'a', { effects: [] })
  assert.deepEqual(after.tracks[0].automation, { Volym: {} })
  assert.ok(song.tracks[0].automation.EQ)
  const result = projectReducer(projectState(song), {
    type: 'commit',
    song: { ...after, tracks: after.tracks.slice(0, 1) },
    key: '',
    at: 10,
  })
  assert.deepEqual(result.song.groups, [])
  assert.equal(result.past[0], song)
})
test('Fadern tar jämna dB-steg och når både tystnad och 0 dB', () => {
  assert.equal(fromFader(0), 0)
  assert.equal(fromFader(193), 1)
  for (let i = 1; i <= 193; i++) {
    assert.equal(toFader(fromFader(i)), i)
    assert(Math.abs(20 * Math.log10(fromFader(i)) - (i - 193) / 4) < 1e-8)
  }
})
test('Effektsvansen bevarar arrangemanget och avslutas efter sista hörbara kanal', () => {
  const delay = { type: 'Delay', amount: 0.5, a: 0.5, b: 0 }
  assert.equal(tailSeconds({ effects: [delay] }, 100), 0.45)
  assert.equal(tailSeconds({ effects: [{ ...delay, bypass: true }] }, 100), 0)
  assert.equal(tailSeconds({ effects: [{ ...delay, amount: 0 }] }, 100), 0)
  const left = new Float32Array(400),
    right = left.slice()
  assert.equal(tailFrames([left, right], 100, 1000), 100)
  right[260] = 0.1
  assert.equal(tailFrames([left, right], 100, 1000), 301)
})
test('Syntes ger samma ljud vid omrendering och bevarar samplerdata', () => {
  const sound = { kind: 2, notes: [[0, 69, 2]], beats: 1 }
  const job = { sound, bpm: 120, signals: [] }
  const samples = renderPattern(job)
  assert.equal(samples.length, 22050)
  assert(samples.some((v) => Math.abs(v) > 0.05))
  assert.deepEqual(samples, renderPattern(job))
  const signal = Float32Array.from([0.3, -0.5, 0.4])
  const before = signal.slice()
  const data = renderPattern({
    ...job,
    sound: { ...sound, sampler: { root: 69, loop: true } },
    signals: [signal],
  })
  assert(data.every(Number.isFinite))
  assert.deepEqual(signal, before)
})
test('Sista trumslaget lindas inte tillbaka till första slaget', () => {
  const sound = { kind: 0, beats: 1, notes: [[3, 0, 1]] }
  const out = renderPattern({ sound, bpm: 120, signals: [new Float32Array(10000).fill(0.5)] })
  assert(out.slice(0, 16000).every((v) => v === 0))
  assert(out.slice(17000).some((v) => v > 0))
})
test('Swing flyttar anslaget över taktstrecket utan att tappa det eller linda svansen', () => {
  const sound = { kind: 0, beats: 4, notes: [[15.85, 0, 0.12]], swing: 1 }
  const out = renderPattern({ sound, bpm: 100, signals: [new Float32Array(4000).fill(0.5)] })
  assert(out.slice(0, 1000).every((v) => v === 0))
  assert(out.slice(1000, 7000).some((v) => v > 0))
  assert(out.slice(7000).every((v) => v === 0))
})
test('Svansens hörbarhet tar hänsyn till normalisering', () => {
  const samples = new Float32Array(1000)
  samples[500] = 0.00002
  assert.equal(tailFrames([samples], 100, 1000, 2), 541)
})
test('Samma säkerhetspolicy online och offline och neutral installationsguide', () => {
  const csp = fs.readFileSync('netlify.toml', 'utf8').match(/Content-Security-Policy = "([^"]+)"/)[1]
  assert(fs.readFileSync('tools/worker.js', 'utf8').includes('"' + csp + '"'))
  const guide = fs.readFileSync('public/pilot.html', 'utf8')
  assert.match(guide, /Installera och använd Najad offline/)
  assert.doesNotMatch(guide, /skola|elever?|lärar|klassrum/i)
})

test('Trummix lämnar gamla komp i mono och följer anslag, nivå och panorering i stereo', () => {
  const signals = Array.from({ length: 5 }, () => Float32Array.of(1))
  const run = (sound) =>
    renderPattern({ sound: { kind: 0, beats: 1, notes: [[0, 4, 1, 0.8]], ...sound }, bpm: 120, signals })
  const mono = run({})
  assert.equal(mono.length, 22050)
  assert.deepEqual(run({ drumPan: [1, 0, 0, 0, 0] }), mono)
  assert.deepEqual(
    run({
      notes: [
        [0, 4, 1, 0.8],
        [0, 0, 1],
      ],
      drumPan: [1, 0, 0, 0, 0],
      drumLevels: [0, 1, 1, 1, 1],
    }),
    mono,
  )
  for (const pan of [-1, -0.5, 0.01, 0.5, 1]) {
    const stereo = run({ drumLevels: [1, 1, 1, 1, 0.5], drumPan: [0, 0, 0, 0, pan] })
    assert.equal(stereo.length, 44100)
    assert(Math.abs(stereo[0] - 0.4 * Math.cos(((pan + 1) * Math.PI) / 4)) < 1e-6)
    assert(Math.abs(stereo[22050] - 0.4 * Math.sin(((pan + 1) * Math.PI) / 4)) < 1e-6)
  }
})
