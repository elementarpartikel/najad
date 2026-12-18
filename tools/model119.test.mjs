import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

// The reference model is a tape of numbered bars. It knows nothing about
// Najad's interval mapping, clip splitting, curve interpolation or history stacks.
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const load = (name) => server.ssrLoadModule('/src/' + name + '.ts')
const { fresh, track, clip } = await load('music')
const { arrange, newSection } = await load('arrange')
const { projectState, projectReducer } = await load('projectState')
const { checkLimits } = await load('projectLimits')
const { valueAt } = await load('curves')
globalThis.indexedDB = { open: () => ({}) }
const { archive, openArchive } = await load('storage')

test('En fallande volymkurva når exakt noll vid en klippgräns', () => {
  const points = [
    [2.9999000000000002, 0.8333277777777778],
    [3, 0],
    [4, 1],
  ]
  assert.equal(valueAt(points, 3), 0)
  assert.equal(valueAt(points, 3.5), 0.5)
  assert.equal(valueAt(points, 4), 1)
})

const meters = [
  ['2/4', 2],
  ['3/4', 3],
  ['4/4', 4],
  ['5/4', 5],
  ['6/8', 3],
]
const tail = 5
function fixture(seed, bar, meter) {
  const sections = Array.from({ length: tail }, (_, i) => newSection(i, 1))
  const file = 'user-00000000-0000-4000-8000-000000000001'
  const span = (tail + 1) * bar
  const sound = { kind: 6, category: 'Prov', name: 'Tagning', seconds: span * 0.6, file }
  // A continuous take, split off-grid. The unlabelled final bar must survive every edit.
  const cut = bar + 1 / 3
  const t = track(6, [clip(sound, 0, 100, cut), { ...clip(sound, cut, 100, span - cut), offset: cut }])
  t.automation = {
    Volym: {
      points: [
        [0, 0],
        [span, 1],
      ],
    },
  }
  return {
    ...fresh(),
    meter,
    sections,
    tracks: [t],
    assets: { [file]: new Blob(['test-' + seed], { type: 'audio/wav' }) },
  }
}
test('Flytta femte låtdelen först och duplicera sedan den andra i 3/4', async () => {
  const song = fixture(119, 3, '3/4')
  const [a, b, c, d, e] = song.sections
  const moved = arrange(song, [e, a, b, c, d], true)
  const copy = { ...a, id: 'copy' }
  const next = arrange(moved, [e, a, copy, b, c, d], true, { source: a.id, id: copy.id })
  assert.deepEqual(next.tracks[0].automation.Volym.points.find(([x]) => x === 6), [6, 0])
  verify(await openArchive(await archive(next)), [4, 0, 0, 1, 2, 3], 3)
})

function verify(song, tape, bar) {
  checkLimits(song)
  assert.equal(song.sections.length, tape.length)
  const { clips, automation } = song.tracks[0]
  assert.equal(new Set(clips.map((c) => c.id)).size, clips.length)
  assert.equal(Object.keys(song.assets).length, 1)
  let end = 0
  for (const c of clips) {
    assert(Math.abs(c.start - end) < 1e-8, 'Lucka eller överlapp')
    assert(song.assets[c.sound.file])
    end += c.len
  }
  assert(Math.abs(end - (tape.length + 1) * bar) < 1e-8)
  for (const [i, source] of [...tape, tail].entries()) {
    for (const fraction of [0.01, 0.5, 0.99]) {
      const x = (i + fraction) * bar
      const c = clips.find((c) => c.start <= x && x < c.start + c.len)
      const expected = (source + fraction) * bar
      assert(Math.abs(c.offset + x - c.start - expected) < 1e-8, 'Fel del av inspelningen')
      const level = valueAt(automation.Volym.points, x)
      assert(Math.abs(level - expected / ((tail + 1) * bar)) < 1e-7, 'Volymkurvan följde inte musiken')
    }
  }
}

async function scenario(seed) {
  let random = seed
  const pick = (limit) => {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0
    return Math.floor((random / 2 ** 32) * limit)
  }
  const [meter, bar] = meters[seed % meters.length]
  let state = projectState(fixture(seed, bar, meter))
  let history = [[0, 1, 2, 3, 4]],
    pos = 0
  const steps = []
  try {
    for (let n = 0; n < 64; n++) {
      const tape = history[pos],
        choice = pick(12)
      if (choice <= 3) {
        const back = choice < 3
        steps.push(back ? 'undo' : 'redo')
        state = projectReducer(state, { type: steps.at(-1) })
        pos = Math.min(history.length - 1, Math.max(0, pos + (back ? -1 : 1)))
      } else if (choice === 4 && n > 0) {
        steps.push('reload')
        state = projectState(await openArchive(await archive(state.song)))
        assert.equal(await Object.values(state.song.assets)[0].text(), 'test-' + seed)
        history = [tape]
        pos = 0
      } else {
        const copy = choice >= 10 && tape.length < 20
        const src = pick(tape.length)
        let dest = pick(tape.length + Number(copy))
        if (!copy && src === dest) dest = (dest + 1) % tape.length
        steps.push([copy ? 'copy' : 'move', src, dest])
        const next = tape.slice(),
          parts = state.song.sections.slice()
        const part = parts[src]
        const id = 'copy-' + n
        if (!copy) {
          next.splice(src, 1)
          parts.splice(src, 1)
        }
        next.splice(dest, 0, tape[src])
        parts.splice(dest, 0, copy ? { ...part, id } : part)
        const song = arrange(state.song, parts, true, copy ? { source: part.id, id } : undefined)
        state = projectReducer(state, { type: 'commit', song, key: '', at: n * 100 })
        history = [...history.slice(0, pos + 1), next].slice(-41)
        pos = history.length - 1
      }
      assert.equal(state.past.length, pos)
      assert.equal(state.future.length, history.length - 1 - pos)
      verify(state.song, history[pos], bar)
    }
  } catch (error) {
    throw new Error('NAJAD_SEED=' + seed + ' steg ' + steps.length + ' ' + JSON.stringify(steps), {
      cause: error,
    })
  }
}
test('Låtdelar, fria klippgränser, automation, ångra och filrundtur i reproducerbara följder', async () => {
  const only = process.env.NAJAD_SEED
  if (only !== undefined) assert(/^(0|[1-9]\d*)$/.test(only), 'Ange NAJAD_SEED som heltal i decimalform')
  const seeds = only === undefined ? Array.from({ length: 128 }, (_, i) => 119 + i) : [Number(only)]
  for (const seed of seeds) {
    assert(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff)
    await scenario(seed)
  }
  console.log(seeds.length, 'följder med 64 steg')
})
