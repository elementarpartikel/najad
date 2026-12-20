import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
})
after(() => server.close())
const { detectPulse } = await server.ssrLoadModule('/src/pulse.ts')
const rate = 44100
const none = { uncertain: true }

function clicks(bpm, offset, beats = 16, odd = 1) {
  const data = new Float32Array(Math.ceil((offset + (beats * 60) / bpm) * rate))
  for (let n = 0; n < beats; n++) {
    const start = Math.round((offset + (n * 60) / bpm) * rate)
    for (let i = 0; i < 1800; i++) {
      data[start + i] = (n % 2 ? odd : 1) * Math.sin((2 * Math.PI * 85 * i) / rate) * Math.exp(-i / 550)
    }
  }
  return data
}

function checkPulse(channels, bpm, offset) {
  const result = detectPulse(channels, rate)
  assert.equal(result.bpm, bpm)
  assert(Math.abs(result.offset - offset) < 0.012, `Slag vid ${result.offset} s, väntade ${offset} s`)
  return result
}

test('Tystnad, enstaka anslag och för få slag ger inget tempo', () => {
  const data = new Float32Array(rate * 6)
  assert.deepEqual(detectPulse([data], rate), none)
  data[rate] = 1
  assert.deepEqual(detectPulse([data], rate), none)
  assert.deepEqual(detectPulse([clicks(120, 0.12, 3)], rate), none)
})

test('Svävningar i en hållen låg treklang räknas inte som upprepade anslag', () => {
  const data = new Float32Array(rate * 8)
  for (let i = 0; i < data.length; i++) {
    const t = (2 * Math.PI * 98 * i) / rate
    data[i] = 0.25 * (Math.sin(t) + Math.sin(1.26 * t) + Math.sin(1.498307 * t))
  }
  assert.deepEqual(detectPulse([data], rate), none)
})

test('Tydliga slag från 50 till 200 BPM bevarar inledande tystnad även över ett slag', () => {
  const examples = [
    [50, 0],
    [93, 0.178],
    [120, 0.84],
    [137, 0.028],
    [200, 0.293],
  ]
  for (const [bpm, offset] of examples) {
    assert.equal(checkPulse([clicks(bpm, offset)], bpm, offset).uncertain, false)
  }
})

test('Kvartspuls över C, G, Am och F kräver stöd av fler anslag än enbart ackordbyten', () => {
  const chords = [
    [261.63, 329.63, 392],
    [196, 246.94, 293.66],
    [220, 261.63, 329.63],
    [174.61, 220, 261.63],
  ]
  const data = new Float32Array(rate * 8.25)
  const first = rate / 4
  for (const [bar, notes] of chords.entries()) {
    for (let i = 0; i < 2 * rate; i++) {
      for (const hz of notes)
        data[first + bar * 2 * rate + i] += 0.13 * Math.sin((2 * Math.PI * hz * i) / rate)
    }
  }
  assert.deepEqual(detectPulse([data], rate), none)
  for (let i = first; i < data.length; i++) {
    const t = ((i - first) % (rate / 2)) / rate
    data[i] += 0.46 * Math.sin(2 * Math.PI * 72 * t) * Math.exp(-t / 0.04)
  }
  assert.equal(checkPulse([data], 120, 0.25).uncertain, false)
})

test('Motfas i stereo bevarar pulsen och analysen lämnar kanalerna orörda', () => {
  const left = clicks(127, 0.167)
  const right = left.map((v) => -v)
  const original = [left.slice(), right.slice()]
  assert.equal(checkPulse([left, right], 127, 0.167).uncertain, false)
  assert.deepEqual([left, right], original)
})

test('Få regelbundna slag markeras som osäkra och oregelbundna anslag kan sakna förslag', () => {
  assert(checkPulse([clicks(110, 0.25, 4)], 110, 0.25).uncertain)
  const data = new Float32Array(rate * 8)
  for (const time of [0.1, 0.58, 1.83, 2.19, 3.4, 3.66, 4.67, 6.03, 6.57, 7.91]) {
    data[Math.round(time * rate)] = 1
  }
  assert.deepEqual(detectPulse([data], rate), none)
})

test('Svaga mellanslag ger halvt tempo, jämna slag dubbelt och mellanfallet osäkerhet', () => {
  assert.equal(checkPulse([clicks(164, 0.23, 20, 0.15)], 82, 0.23).uncertain, false)
  assert.equal(checkPulse([clicks(164, 0.23, 20)], 164, 0.23).uncertain, false)
  assert(checkPulse([clicks(164, 0.23, 20, 0.35)], 82, 0.23).uncertain)
})

test('90 sekunder med korta impulser och en tyst stereokanal', () => {
  const data = new Float32Array(rate * 90)
  for (let n = 0; n < 180; n++) data[Math.round((0.106 + n / 2) * rate)] = 0.6
  assert.equal(checkPulse([new Float32Array(data.length), data], 120, 0.106).uncertain, false)
})

test('När avrundat tempo ger hörbar förskjutning markeras förslaget som osäkert', () => {
  assert(checkPulse([clicks(116.3, 0.07, 72)], 116, 0.07).uncertain)
})
