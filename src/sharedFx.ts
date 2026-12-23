import type { BusLevels, Song } from './music'
import { room } from './effects'
import { tailThreshold, tailPadding } from './levels'

type Bus = keyof BusLevels
const feedback = 0.32
// The first repeat is at full send level. Render through the first
// sub-threshold repeat, allowing one feedback block per interval in Chrome.
const repeats = 1 + Math.ceil(Math.log(tailThreshold) / Math.log(feedback))
const echoTime = (bpm: number) => 45 / bpm
const returns = (p: Song, key: Bus) => p.returns?.[key] ?? 0.5

export function sharedTail(p: Song, sends?: BusLevels) {
  if (!sends) return 0
  const echo = sends.echo && returns(p, 'echo') ? (echoTime(p.bpm) + 128 / 44100) * repeats + tailPadding : 0
  return Math.max(echo, sends.room && returns(p, 'room') ? 1.65 : 0)
}

// Offline sums have a stable order even if the browser reorders its inputs.
// Two feeds suffice at each junction, including the final dry/wet junction.
export function connectSum(ac: BaseAudioContext, inputs: AudioNode[], destination: AudioNode) {
  if (ac instanceof OfflineAudioContext) {
    while (inputs.length > 2) {
      const next: AudioNode[] = []
      for (let i = 0; i < inputs.length; i += 2) {
        if (i + 1 === inputs.length) next.push(inputs[i])
        else {
          const sum = ac.createGain()
          inputs[i].connect(sum)
          inputs[i + 1].connect(sum)
          next.push(sum)
        }
      }
      inputs = next
    }
  }
  for (const input of inputs) input.connect(destination)
}

// A stereo send taps the already panned track. Only the effect output
// reaches the return. Unused sends allocate no Web Audio nodes.
export function sharedFx(
  ac: BaseAudioContext,
  master: GainNode,
  channels: Map<string, { output: AudioNode }>,
) {
  const effects = new Map<Bus, ReturnType<typeof make>>()
  const offline = ac instanceof OfflineAudioContext
  function make(key: Bus, p: Song) {
    const input = ac.createGain()
    const out = ac.createGain()
    out.gain.value = returns(p, key)
    targets.set(out, out.gain.value)
    let delay: DelayNode | undefined
    if (key === 'room') {
      const reverb = ac.createConvolver()
      reverb.buffer = room(ac)
      input.connect(reverb).connect(out)
    } else {
      delay = ac.createDelay(1)
      delay.delayTime.value = echoTime(p.bpm)
      const repeat = ac.createGain()
      repeat.gain.value = feedback
      input.connect(delay).connect(out)
      delay.connect(repeat).connect(delay)
    }
    const sends = new Map<string, GainNode>()
    function close() {
      delay?.disconnect()
      input.disconnect()
      out.disconnect()
      for (const [id, send] of sends) {
        channels.get(id)?.output.disconnect(send)
        send.disconnect()
      }
    }
    return { input, out, sends, close }
  }
  let initial = true
  const targets = new WeakMap<GainNode, number>()
  function set(node: GainNode, level: number) {
    if (targets.get(node) === level) return
    targets.set(node, level)
    if (initial) node.gain.value = level
    else node.gain.setTargetAtTime(level, ac.currentTime, 0.008)
  }
  function update(p: Song) {
    for (const key of ['room', 'echo'] as const) {
      let bus = effects.get(key)
      if (bus) set(bus.out, returns(p, key))
      for (const t of p.tracks) {
        const amount = t.sends?.[key] ?? 0
        let send = bus?.sends.get(t.id)
        if (!send && !amount) continue
        const channel = channels.get(t.id)
        if (!channel) continue
        if (!bus) {
          bus = make(key, p)
          effects.set(key, bus)
          if (!offline) bus.out.connect(master)
        }
        if (!send) {
          send = ac.createGain()
          send.gain.value = 0
          channel.output.connect(send)
          bus.sends.set(t.id, send)
          if (!offline) send.connect(bus.input)
        }
        set(send, amount)
      }
      if (offline && bus) connectSum(ac, [...bus.sends.values()], bus.input)
    }
    initial = false
  }
  return {
    update,
    remove(id: string) {
      for (const { sends } of effects.values()) {
        const send = sends.get(id)
        if (!send) continue
        send.disconnect()
        sends.delete(id)
      }
    },
    outputs: () => Array.from(effects.values(), (b) => b.out),
    close: () => effects.forEach((b) => b.close()),
  }
}
