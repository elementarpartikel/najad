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
export function rack(ac: BaseAudioContext, input: GainNode, output: AudioNode, bpm: number, liveMono = false) {
  let signature = ''
  let layout: Effect[] = []
  let envelopes: ((curves: Curves, part: Segment) => void)[] = []
  let params: ((fx: Effect, curves?: Curves) => boolean)[] = []
  let now = 0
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
    const addingRoom = liveMono && !!signature && !layout.some((e) => e.type === 'Reverb')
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
      let direct: GainNode | undefined
      let initial = true
      if (type === 'Kompressor') last.connect(dry).connect(sum)
      if (!serial) {
        if (type === 'Distortion') {
          // Oversampling delays even an identity curve, and a WaveShaper
          // clips inputs above unity. Bypass must skip both shapers.
          direct = keep(ac.createGain())
          last.connect(direct).connect(sum)
          const match = keep(ac.createWaveShaper())
          match.oversample = '2x'
          match.curve = new Float32Array([-1, 0, 1])
          // Match the wet path's latency without clipping summed audio at unity.
          const pad = keep(ac.createGain()),
            restore = keep(ac.createGain())
          pad.gain.value = 1 / 64
          restore.gain.value = 64
          last.connect(pad).connect(match).connect(restore).connect(dry).connect(sum)
        } else last.connect(dry).connect(sum)
      }
      wet.connect(sum)
      let connected = true
      let fade: ConstantSourceNode | undefined
      let mix = 1
      function set(p: AudioParam, n: number) {
        p.cancelScheduledValues(now)
        if (initial) p.setValueAtTime(n, now)
        else p.setTargetAtTime(n, now, 0.008)
      }
      let adjust: (a: number, b: number) => void
      if (type === 'Reverb') {
        // Keep downstream filters and delays running at a stable channel count.
        // The live mono mixer fades between the original two pan laws instead.
        if (liveMono) sum.channelCountMode = 'explicit'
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
      params.push((effect, curves) => {
        const curve = curves?.[type]
        const automated = !effect.bypass && !curve?.disabled && curve?.points.length
        const active = automated ? curve.points.some(([, y]) => y > 0) : !effect.bypass && effect.amount > 0
        // Even a silent stereo connection upmixes a mono source before the
        // panner, changing its centre level and pan law when bypassed.
        if (type === 'Kompressor' || type === 'Reverb') {
          if (active && fade) {
            fade.onended = null
            fade = undefined
          }
          if (active && !connected) {
            wet.connect(sum)
            connected = true
          } else if (!active && connected && !fade) {
            const disconnect = () => {
              if (nodes.includes(wet)) wet.disconnect(sum)
              connected = false
              fade = undefined
            }
            if (type === 'Reverb' && !initial && ac instanceof AudioContext) {
              // Let the gain decay for ten time constants on the audio clock,
              // even when the device is suspended during the fade.
              fade = ac.createConstantSource()
              fade.onended = disconnect
              fade.start(now)
              fade.stop(now + 0.08)
            } else disconnect()
          }
        }
        if (type === 'Kompressor') {
          // Switch routes without clearing delay or reverb elsewhere in the rack.
          dry.gain.cancelScheduledValues(now).setValueAtTime(active ? 0 : 1, now)
        }
        const v = effect.bypass ? 0 : effect.amount
        const defaults = settings[effect.type]
        controls.length = 0
        adjust(effect.a ?? defaults[1], effect.b ?? defaults[3])
        if (initial && type === 'Reverb' && addingRoom) {
          // A newly inserted room starts dry. The ordinary controls then
          // fade in its wet signal on the same clock as the pan transition.
          wet.gain.value = 0
          initial = false
        }
        if (!serial) controls.push([dry.gain, (x) => 1 - x * mix], [wet.gain, (x) => x * mix])
        if (type === 'Reverb' && automated && !active) {
          // A flat zero curve must also fade out instead of stepping to zero.
          set(dry.gain, 1)
          set(wet.gain, 0)
          controls.length = 0
        }
        if (direct) {
          set(direct.gain, active ? 0 : 1)
          if (!active) {
            set(dry.gain, 0)
            set(wet.gain, 0)
            // A flat zero curve must not turn the latency-matched path back on.
            controls.length = 0
          }
        }
        for (const [param, map] of controls) {
          if (automated) param.cancelScheduledValues(now)
          else set(param, map(v))
        }
        initial = false
        return active && (type === 'Reverb' || type === 'Kompressor')
      })
      last = sum
    }
    last.connect(output)
  }
  return {
    clear,
    automate(list: Effect[] = [], curves: Curves = {}, part: Segment) {
      // After a removal the internal layout includes a bypassed slot.
      const slots = layout.length === list.length ? list : layout
      slots.forEach((effect, i) => {
        if (!effect.bypass) envelopes[i](curves, part)
      })
    },
    update(list: Effect[] = [], time = ac.currentTime, curves?: Curves) {
      now = time
      // Removing only Reverb during playback can use the regular bypass
      // fade. Keep the silent slot until the next rebuild or stop so other
      // effects retain their state, including a quick undo of the removal.
      if (liveMono && list.length + 1 === layout.length) {
        const index = layout.findIndex((e) => e.type === 'Reverb')
        if (index >= 0 && list.every((e, i) => e.type === layout[i < index ? i : i + 1].type)) {
          list = list.slice()
          list.splice(index, 0, { ...layout[index], bypass: true })
        }
      }
      const id = JSON.stringify(list.map((e) => e.type))
      if (signature !== id) {
        build(list)
        signature = id
      }
      layout = list
      let stereo = false
      list.forEach((effect, i) => {
        if (params[i](effect, curves)) stereo = true
      })
      return stereo
    },
  }
}
