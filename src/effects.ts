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
export function room(ac: BaseAudioContext) {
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
export function rack(
  ac: BaseAudioContext,
  input: GainNode,
  output: AudioNode,
  bpm: number,
  liveMono = false,
) {
  const stereoEffect = (type: Effect['type']) => type === 'Reverb' || type === 'Kompressor'
  const live = ac instanceof AudioContext
  let now = 0
  let layout: Effect[] = []
  const slots = new Map<Effect['type'], ReturnType<typeof processor>>()
  const retiring = new Map<ReturnType<typeof processor>, number>()
  let wired = false
  function processor(type: Effect['type'], appended: boolean) {
    const nodes: AudioNode[] = []
    const oscillators: OscillatorNode[] = []
    function keep<T extends AudioNode>(node: T) {
      nodes.push(node)
      return node
    }
    const last = keep(ac.createGain())
    const dry = keep(ac.createGain()),
      wet = keep(ac.createGain()),
      sum = keep(ac.createGain())
    // Only blend time effects intentionally. EQ and compressor strength are
    // controlled on the processor itself, avoiding an unaligned parallel path.
    const serial = type === 'EQ' || type === 'Kompressor'
    const controls: [AudioParam, (v: number) => number][] = []
    let direct: GainNode | undefined
    let initial = true
    if (type === 'Kompressor') {
      last.connect(dry).connect(sum)
      if (liveMono) sum.channelCountMode = 'explicit'
    }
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
    let warmup = 0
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
    function schedule(curves: Curves, part: Segment) {
      for (const [param, map] of controls) automate(param, curves[type], part, map)
    }
    function update(effect: Effect, curves?: Curves) {
      const curve = curves?.[type]
      const automated = !effect.bypass && !curve?.disabled && curve?.points.length
      const active = automated ? curve.points.some(([, y]) => y > 0) : !effect.bypass && effect.amount > 0
      // Even a silent stereo connection upmixes a mono source before the
      // panner, changing its centre level and pan law when bypassed.
      if (stereoEffect(type)) {
        if (initial && appended) {
          wet.gain.value = 0
          initial = false
        }
        if (type === 'Kompressor' && active && !initial && (!connected || appended)) {
          // Let the compressor fill its look-ahead buffer before crossing over.
          warmup = now + 0.008
        }
        appended = false
        if (active && fade) {
          fade.onended = null
          fade = undefined
        }
        if (active && !connected) {
          wet.connect(sum)
          connected = true
        } else if (!active && connected && !fade) {
          const disconnect = () => {
            wet.disconnect(sum)
            connected = false
            fade = undefined
          }
          if (!initial && ac instanceof AudioContext) {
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
        const at = active ? Math.max(now, warmup) : now
        for (const [param, audible] of [
          [dry.gain, !active],
          [wet.gain, active],
        ] as const) {
          param.cancelScheduledValues(now)
          if (initial) param.setValueAtTime(audible ? 1 : 0, now)
          else param.setTargetAtTime(audible ? 1 : 0, at, 0.008)
        }
      }
      const v = effect.bypass ? 0 : effect.amount
      const defaults = settings[effect.type]
      controls.length = 0
      // Keep the compressor's gain compensation stable while it fades.
      if (type !== 'Kompressor' || active) adjust(effect.a ?? defaults[1], effect.b ?? defaults[3])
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
    }

    return {
      input: last,
      output: sum,
      schedule,
      update,
      get fading() {
        return !!fade
      },
      clear() {
        if (fade) fade.onended = null
        oscillators.forEach((o) => o.stop())
        nodes.forEach((n) => n.disconnect())
      },
    }
  }

  function clear() {
    input.disconnect()
    slots.forEach((slot) => slot.clear())
    retiring.forEach((_, slot) => slot.clear())
    retiring.clear()
    slots.clear()
    layout = []
    wired = false
  }
  function connect(list: Effect[]) {
    // Each effect type occurs at most once. Rewire only external links,
    // keeping delay feedback, filter state and compressor history intact.
    for (const slot of retiring.keys()) {
      if (slot.fading) continue
      slot.clear()
      retiring.delete(slot)
    }
    for (const [type, slot] of slots) {
      const i = list.findIndex((item) => item.type === type)
      const old = layout.findIndex((item) => item.type === type)
      if (i < 0) {
        slot.clear()
        slots.delete(type)
      } else if (old !== i && slot.fading) {
        // A rapid re-add at a different index must let the old tail finish
        // where it started. Its processor disconnects after the fade, then
        // we drop the silent slot on the next layout change or stop.
        retiring.set(slot, old)
        slots.delete(type)
      }
    }
    for (const { type } of list) {
      if (!slots.has(type)) slots.set(type, processor(type, live && wired))
    }
    input.disconnect()
    const chain = list.map((effect) => slots.get(effect.type)!)
    for (const [slot, i] of retiring) chain.splice(i, 0, slot)
    for (const slot of chain) slot.output.disconnect()
    let previous: AudioNode = input
    let stereo = false
    for (const slot of chain) {
      // Delay must retain its two-channel history if a preceding stereo
      // processor moves to the end of a mono chain.
      if (liveMono) {
        stereo ||= previous.channelCountMode === 'explicit' || slot.input.channelCountMode === 'explicit'
        if (stereo) slot.input.channelCountMode = 'explicit'
      }
      previous.connect(slot.input)
      previous = slot.output
    }
    previous.connect(output)
    wired = true
  }
  return {
    clear,
    automate(list: Effect[] = [], curves: Curves = {}, part: Segment) {
      for (const effect of list) if (!effect.bypass) slots.get(effect.type)?.schedule(curves, part)
    },
    update(list: Effect[] = [], time = ac.currentTime, curves?: Curves) {
      now = time
      if (live) {
        // Fade removed stereo processors in place. A subsequent re-add at
        // another index reuses that slot rather than duplicating the effect.
        layout.forEach((effect, i) => {
          if (stereoEffect(effect.type) && !list.some((e) => e.type === effect.type))
            list = [...list.slice(0, i), { ...effect, bypass: true }, ...list.slice(i)]
        })
      }
      if (!wired || list.length !== layout.length || list.some((e, i) => layout[i].type !== e.type))
        connect(list)
      layout = list
      let stereo = false
      for (const effect of list) if (slots.get(effect.type)!.update(effect, curves)) stereo = true
      return stereo
    },
  }
}
