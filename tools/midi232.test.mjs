import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { parseMidi } from 'midi-file'

const old = process.env.NAJAD_COMPARE_0231 === '1'
const root = old ? '/checks/src-0231/src/' : '/src/'
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const load = (file) => server.ssrLoadModule(root + file)
globalThis.indexedDB = { open: () => ({}) }
const { fresh, track, clip, meters, barLength } = await load('music.ts')
const { replaceBar } = await load('beats.ts')
const { n5Presets } = await load('n5.ts')
const { midi } = await load('midiFile.tsx')

function part(kind, notes, start = 0, beats = 8) {
  return clip({ kind, voice: 'Elpiano', name: 'Prov', category: 'Prov', notes, beats }, start, 100)
}
async function events(t, meter = '4/4') {
  const blob = midi({ ...fresh(), meter }, [t])
  const [, lane] = parseMidi(new Uint8Array(await blob.arrayBuffer())).tracks
  let tick = 0
  return lane.map((event) => ({ ...event, tick: (tick += event.deltaTime) }))
}
async function attacks(t, meter) {
  return (await events(t, meter)).filter((e) => e.type === 'noteOn').map((e) => e.tick)
}

test('Sena toner och slag får ett eget tick före nästa takts anslag i alla taktarter', async () => {
  for (const meter of meters) {
    const bar = barLength({ meter })
    for (const kind of [0, 2]) {
      const pitch = kind ? 60 : 4
      const notes = [0, 2, bar * 4 - 2e-7, bar * 4].map((x) => [x, pitch, 1])
      const t = track(kind, [part(kind, notes, 0, bar * 2)])
      const tick = bar * 480
      assert.deepEqual(await attacks(t, meter), old ? [0, 240, tick] : [0, 240, tick - 1, tick])
    }
  }
})

test('Sista slaget efter taktbyte ligger kvar även när klippet flyttas och upprepas', async () => {
  const notes = replaceBar([], 0, 16, [[16, 4, 1]])
  for (const start of [0, 4, 32]) {
    const t = track(0, [{ ...part(0, notes, start), len: 16 }])
    const first = start * 480 + (old ? 1920 : 1919)
    assert.deepEqual(await attacks(t), [first, first + 3840])
  }
})

test('Andra klippet börjar på taktstrecket även med avrundningsrester vid delning', async () => {
  for (const delta of [0, -1e-14, 1e-14]) {
    const first = part(2, [[0, 60, 1]], 0, 4)
    const next = part(2, [[0, 62, 1]], 4 + delta)
    assert.deepEqual(await attacks(track(2, [first, next])), [0, 1920])
    const cut = { ...part(2, [[16, 62, 1]], 1), offset: 1 + delta, len: 6 }
    assert.deepEqual(await attacks(track(2, [cut])), [1920])
  }
  for (const shift of [1e-7, 1.4e-7]) {
    const moved = part(2, [[16 - 2e-7, 60, 1]], shift)
    assert.deepEqual(await attacks(track(2, [moved])), [1920])
  }
})

test('En sen ton i ett förskjutet klipp behåller sin sluttid', async () => {
  const t = track(2, [part(2, [[11.9999998, 60, 1 + 1 / 240]], 1)])
  const lane = await events(t)
  assert.equal(lane.find((e) => e.type === 'noteOn').tick, old ? 1920 : 1919)
  assert.equal(lane.find((e) => e.type === 'noteOff').tick, 2040)
})

test('N-5 ger program 80, elpiano behåller 4 och trummor saknar programbyte', async () => {
  const t = track(2, [part(2, [[0, 60, 1]])])
  const program = async (lane) => (await events(lane)).find((e) => e.type === 'programChange')?.programNumber
  assert.equal(await program(t), 4)
  const instrument = n5Presets[0].patch
  assert.equal(await program({ ...t, instrument }), old ? 4 : 80)
  assert.equal(await program({ ...track(0, [part(0, [[0, 4, 1]])]), instrument }), undefined)
})
