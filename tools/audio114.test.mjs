import assert from 'node:assert/strict'
import test from 'node:test'
import { pitch, tunerWindow } from '../src/amp.ts'
import { matchTempo } from '../src/stretch.ts'

const tone = (hz, rate, length) =>
  Float32Array.from({ length }, (_, n) => 0.6 * Math.sin((2 * Math.PI * hz * n) / rate))

test('Stämapparaten känner igen en låg bassträng även vid 192 kHz', () => {
  for (const rate of [44100, 48000, 96000, 192000]) {
    const length = tunerWindow(rate)
    assert(length <= 32768 && Number.isInteger(Math.log2(length)))
    assert.equal(pitch(new Float32Array(length), rate), 0)
    for (const hz of [32.7, 37, 41.2, 440]) {
      const actual = pitch(tone(hz, rate, length), rate)
      assert(Math.abs(actual - hz) < 0.1, rate + ' Hz, ' + hz + ' → ' + actual)
    }
  }
})

test('Tempomatchning kopierar aldrig första attacken till slutet av loopen', () => {
  class Buffer {
    constructor({ length, sampleRate, numberOfChannels }) {
      Object.assign(this, { length, sampleRate, numberOfChannels })
      this.data = Array.from({ length: numberOfChannels }, () => new Float32Array(length))
    }
    getChannelData(i) {
      return this.data[i]
    }
  }
  globalThis.AudioBuffer = Buffer
  try {
    const input = new Buffer({
      length: Math.round((44100 * 240) / 135),
      sampleRate: 44100,
      numberOfChannels: 2,
    })
    input.data[0].fill(1, 0, 512)
    input.data[1].fill(-1, 0, 512)
    for (const bpm of [100, 87, 190]) {
      const loop = matchTempo(input, 240 / bpm)
      assert.equal(loop.length, Math.round((44100 * 240) / bpm))
      assert.equal(loop.data[0][0], 1)
      assert.equal(loop.data[1][0], -1)
      for (const channel of loop.data) assert(channel.subarray(-4096).every((x) => x === 0))
    }
  } finally {
    delete globalThis.AudioBuffer
  }
})

test('Körstämman en oktav under 220 Hz ger 110 Hz utan luckor', async () => {
  const rate = 44100
  let audio
  globalThis.self = {}
  globalThis.postMessage = ({ out }) => {
    if (out) audio = out
  }
  try {
    await import('../src/vocal.worker.ts')
    self.onmessage({
      data: {
        data: tone(220, rate, rate * 2),
        rate,
        scale: Array.from({ length: 12 }, (_, i) => i),
        strength: 0,
        gate: 0,
        speed: 0.5,
        harmony: -7,
        split: true,
        blend: 1,
      },
    })
    const middle = audio.subarray(rate / 2, rate * 1.5)
    const zeros = middle.filter((x) => x === 0).length
    const crossings = middle.filter((x, i) => x > 0 && middle[i - 1] <= 0).length
    assert(zeros < 50, zeros + ' tysta samplingar under en sekund')
    assert(Math.abs(crossings - 110) <= 1, crossings + ' Hz')
  } finally {
    delete globalThis.self
    delete globalThis.postMessage
  }
})
