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
