import { automate, type Segment } from './curves'
import type { Effect, Curves } from './music'

export const settings: Record<Effect['type'], [string, number, string, number]> = {
  Reverb: ['Fördröjning', 0, 'Dämpning', 0],
  Delay: ['Ekotid', 0.5, 'Återkoppling', 0.5],
  EQ: ['Bas', 1 / 6, 'Diskant', 0.75],
  Distortion: ['Drivning', 0.5, 'Utgång', 0.5],
  Kompressor: ['Tröskel', 0.5, 'Förhållande', 0.5],
  Chorus: ['Hastighet', 0.5, 'Djup', 0.5],
}
const impulses = new Map<number, AudioBuffer>()
function room(ac: BaseAudioContext) {
  const rate = ac.sampleRate
  let buf = impulses.get(rate)
  if (!buf) {
    buf = ac.createBuffer(2, Math.floor(rate * 1.65), rate)
    let seed = 812
    for (let i = 0; i < 2; i++) {
      const data = buf.getChannelData(i)
      for (let j = 0; j < data.length; j++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        data[j] = (seed / 2147483648 - 1) * (1 - j / data.length) ** 3
      }
    }
    impulses.set(rate, buf)
  }
  return buf
}

// Keep processors alive while moving sliders so delay lines and room tails survive.
export function rack(ac: BaseAudioContext, input: GainNode, output: AudioNode, bpm: number) {
  let signature = ''
  let envelopes: ((curves: Curves, part: Segment) => void)[] = []
  let params: ((fx: Effect) => void)[] = []
  let oscillators: OscillatorNode[] = []
  let nodes: AudioNode[] = []
  function clear() {
    input.disconnect()
    oscillators.forEach((o) => o.stop())
    nodes.forEach((n) => n.disconnect())
    oscillators = []
    nodes = []
    params = []
    envelopes = []
  }
  function keep<T extends AudioNode>(node: T) {
    nodes.push(node)
    return node
  }
  function build(list: Effect[]) {
    clear()
    let last: AudioNode = input
    for (const { type } of list) {
      const dry = keep(ac.createGain()),
        wet = keep(ac.createGain()),
        sum = keep(ac.createGain())
      // Only blend time effects intentionally. EQ and compressor strength are
      // controlled on the processor itself, avoiding an unaligned parallel path.
      const serial = type === 'EQ' || type === 'Kompressor'
      const controls: [AudioParam, (v: number) => number][] = []
      if (type === 'Kompressor') last.connect(dry).connect(sum)
      if (!serial) {
        if (type === 'Distortion') {
          const match = keep(ac.createWaveShaper())
          match.oversample = '2x'
          match.curve = new Float32Array([-1, 0, 1])
          last.connect(match).connect(dry).connect(sum)
        } else last.connect(dry).connect(sum)
      }
      wet.connect(sum)
      let mix = 1
      const set = (p: AudioParam, n: number) =>
        ac.currentTime === 0 ? (p.value = n) : p.setTargetAtTime(n, ac.currentTime, 0.008)
      let adjust: (a: number, b: number) => void
      if (type === 'Reverb') {
        const roomNode = keep(ac.createConvolver())
        roomNode.buffer = room(ac)
        const pre = keep(ac.createDelay(0.2)),
          filter = keep(ac.createBiquadFilter())
        filter.type = 'lowpass'
        last.connect(pre).connect(roomNode).connect(filter).connect(wet)
        adjust = (a, b) => {
          set(pre.delayTime, a * 0.18)
          set(filter.frequency, 20000 * 0.02 ** b)
        }
        mix = 0.85
      } else if (type === 'Delay') {
        const delay = keep(ac.createDelay(2)),
          feedback = keep(ac.createGain())
        delay.delayTime.value = 45 / bpm
        feedback.gain.value = 0.38
        adjust = (a, b) => {
          set(delay.delayTime, (15 + 60 * a) / bpm)
          set(feedback.gain, b * 0.76)
        }
        last.connect(delay).connect(feedback).connect(delay)
        delay.connect(wet)
        mix = 0.85
      } else if (type === 'EQ') {
        const bass = keep(ac.createBiquadFilter()),
          treble = keep(ac.createBiquadFilter())
        bass.type = 'lowshelf'
        bass.frequency.value = 240
        bass.gain.value = -8
        treble.type = 'highshelf'
        treble.frequency.value = 3000
        treble.gain.value = 6
        last.connect(bass).connect(treble).connect(wet)
        adjust = (a, b) => {
          controls.push([bass.gain, (v) => v * (a * 24 - 12)], [treble.gain, (v) => v * (b * 24 - 12)])
        }
      } else if (type === 'Kompressor') {
        const comp = keep(ac.createDynamicsCompressor())
        comp.threshold.value = -24
        comp.ratio.value = 5
        comp.attack.value = 0.006
        comp.release.value = 0.2
        last.connect(comp).connect(wet)
        adjust = (a, b) => {
          set(comp.threshold, a * 48 - 48)
          controls.push([comp.ratio, (v) => 1 + v * b * 8])
        }
      } else if (type === 'Distortion') {
        const shaper = keep(ac.createWaveShaper())
        shaper.curve = Float32Array.from({ length: 2049 }, (_, i) => 0.44 * Math.tanh(10 * (i / 1024 - 1)))
        shaper.oversample = '2x'
        const drive = keep(ac.createGain()),
          out = keep(ac.createGain())
        last.connect(drive).connect(shaper).connect(out).connect(wet)
        adjust = (a, b) => {
          set(drive.gain, 10 ** (2 * a - 1))
          set(out.gain, 2 * b)
        }
      } else {
        const delay = keep(ac.createDelay(0.1)),
          lfo = keep(ac.createOscillator()),
          depth = keep(ac.createGain())
        delay.delayTime.value = 0.018
        depth.gain.value = 0.004
        lfo.frequency.value = 0.85
        lfo.connect(depth).connect(delay.delayTime)
        lfo.start()
        oscillators.push(lfo)
        last.connect(delay).connect(wet)
        adjust = (a, b) => {
          set(lfo.frequency, 0.1 + 1.5 * a)
          set(depth.gain, 0.008 * b)
        }
        mix = 0.5
      }
      envelopes.push((curves, part) => {
        for (const [param, map] of controls) automate(param, curves[type], part, map)
      })
      params.push((effect) => {
        if (type === 'Kompressor') {
          // Switch routes without clearing delay or reverb elsewhere in the rack.
          dry.gain.setValueAtTime(effect.bypass ? 1 : 0, ac.currentTime)
          wet.gain.setValueAtTime(effect.bypass ? 0 : 1, ac.currentTime)
        }
        const v = effect.bypass ? 0 : effect.amount
        const defaults = settings[effect.type]
        controls.length = 0
        adjust(effect.a ?? defaults[1], effect.b ?? defaults[3])
        if (!serial) controls.push([dry.gain, (x) => 1 - x * mix], [wet.gain, (x) => x * mix])
        for (const [param, map] of controls) {
          param.cancelScheduledValues(ac.currentTime)
          set(param, map(v))
        }
      })
      last = sum
    }
    last.connect(output)
  }
  return {
    clear,
    automate(list: Effect[] = [], curves: Curves = {}, part: Segment) {
      list.forEach((effect, i) => {
        if (!effect.bypass) envelopes[i](curves, part)
      })
    },
    update(list: Effect[] = []) {
      const id = JSON.stringify(list.map((e) => e.type))
      if (signature !== id) {
        build(list)
        signature = id
      }
      list.forEach((effect, i) => params[i](effect))
    },
  }
}
