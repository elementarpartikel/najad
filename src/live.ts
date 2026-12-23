import { synthFilter, synthNote } from './pattern'
import type { SynthPatch } from './synth'

// Use a single band-limited cycle instead of rendering a full note at key
// down. The device clock drives the envelope even if the UI is busy.
export function patchVoice(ac: AudioContext, p: SynthPatch, pitch: number, output: AudioNode) {
  const { table, low, high, mix } = synthNote(p, pitch)
  const filter = synthFilter(p, ac.sampleRate)
  const lowpass = ac.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = filter.frequency
  lowpass.Q.value = filter.q
  const envelope = ac.createGain()
  envelope.connect(lowpass).connect(output)
  const buffer = ac.createBuffer(1, table.length, ac.sampleRate)
  buffer.copyToChannel(table, 0)
  const sources: AudioScheduledSourceNode[] = []
  const vibrato = ac.createGain()
  if (p.vibrato) {
    const lfo = ac.createOscillator()
    lfo.frequency.value = p.rate
    lfo.connect(vibrato)
    vibrato.gain.value = p.vibrato
    sources.push(lfo)
  }
  function oscillator(hz: number, level: number) {
    const node = ac.createBufferSource()
    node.buffer = buffer
    node.loop = true
    node.playbackRate.value = hz * buffer.duration
    if (p.vibrato) vibrato.connect(node.detune)
    const gain = ac.createGain()
    gain.gain.value = level * filter.gain
    node.connect(gain).connect(envelope)
    sources.push(node)
  }
  oscillator(low, 1 - mix)
  if (mix) oscillator(high, mix)
  const at = ac.currentTime
  const peak = at + p.attack / 1000
  const tail = p.release / 1000
  envelope.gain
    .setValueAtTime(0, at)
    .linearRampToValueAtTime(1, peak)
    .linearRampToValueAtTime(p.sustain, peak + p.decay / 1000)
  for (const node of sources) node.start(at)
  function release(now: number) {
    // Anchor explicitly even during a ramp. cancelAndHoldAtTime can lose
    // the current value on a running context at a render quantum boundary.
    const level =
      now < peak
        ? (now - at) / (peak - at)
        : 1 - (1 - p.sustain) * Math.min(1, ((now - peak) * 1000) / p.decay)
    const gain = envelope.gain
    gain.cancelScheduledValues(now)
    if (now > at && now <= peak + p.decay / 1000) gain.linearRampToValueAtTime(level, now)
    gain.setValueAtTime(level, now).linearRampToValueAtTime(0, now + tail)
  }
  return { sources, tail, release }
}

// Live counterparts of the classic instruments in pattern.ts. The audio thread
// runs the oscillators, so a first chord doesn't enqueue several full clips.
const cosine = new WeakMap<AudioContext, PeriodicWave>()
export function classicVoice(ac: AudioContext, kind: number, pitch: number, output: AudioNode) {
  const hz = 440 * 2 ** ((pitch - 69) / 12)
  const bass = kind === 1
  const piano = kind === 2
  const decay = bass ? 0.65 : piano ? 2.45 : 2.1
  const tail = bass ? 0.065 : piano ? 0.45 : 0.24
  const envelope = ac.createGain()
  envelope.connect(output)
  const sources: OscillatorNode[] = []
  function partial(ratio: number, level: number, modulate?: AudioParam) {
    const osc = ac.createOscillator()
    osc.frequency.value = hz * ratio
    const amplitude = ac.createGain()
    amplitude.gain.value = level
    osc.connect(amplitude)
    if (modulate) amplitude.connect(modulate)
    else amplitude.connect(envelope)
    sources.push(osc)
    return { osc, amplitude }
  }
  if (bass) {
    partial(1, 0.56)
    partial(2, 0.21)
    partial(3, 0.08)
  } else if (piano) {
    const carrier = partial(1, 0.17)
    partial(1.002, 0.05)
    // The derivative of the phase modulation in pattern.ts is approximately
    // 2 * hz * 1.6 * cos(4π * hz * t) * exp(-5t) in Hz.
    const mod = partial(2, hz * 3.2, carrier.osc.frequency)
    let wave = cosine.get(ac)
    if (!wave) {
      wave = ac.createPeriodicWave([0, 1], [0, 0], { disableNormalization: true })
      cosine.set(ac, wave)
    }
    mod.osc.setPeriodicWave(wave)
    mod.amplitude.gain.setTargetAtTime(0, ac.currentTime, 0.2)
  } else {
    partial(1, 0.22)
    partial(1.005, 0.13)
    partial(2, 0.065)
  }
  const at = ac.currentTime
  envelope.gain.setValueAtTime(0, at).linearRampToValueAtTime(1, at + 0.008)
  envelope.gain.setTargetAtTime(0, at + 0.008, 1 / decay)
  for (const osc of sources) {
    osc.start(at)
    osc.stop(at + 8 / decay)
  }
  return { sources, tail }
}
