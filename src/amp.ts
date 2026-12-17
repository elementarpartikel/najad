export type Amp = { model: number; pedal: number; gain: number; tone: number; level: number; echo: number }
export const models = ['Studio Clean', 'British Crunch', 'Arena Rock', 'Varm bas']
export const pedals = ['Av', 'Overdrive', 'Fuzz']
export const clean: Amp = { model: 0, pedal: 0, gain: 0.32, tone: 0.6, level: 0.58, echo: 0 }

export function ampChain(ac: BaseAudioContext, input: AudioNode, a: Amp, live = false) {
  function filter(type: BiquadFilterType, hz: number, gain = 0) {
    const f = ac.createBiquadFilter()
    f.type = type
    f.frequency.value = hz
    f.gain.value = gain
    return f
  }
  function shape(amount: number, fuzz = false) {
    const wave = ac.createWaveShaper()
    wave.oversample = '2x'
    wave.curve = Float32Array.from({ length: 2049 }, (_, i) => {
      const x = i / 1024 - 1
      return fuzz ? Math.max(-1, Math.min(1, x * amount)) : Math.tanh(x * amount)
    })
    return wave
  }
  const cut = filter('highpass', a.model === 3 ? 38 : 76)
  input.connect(cut)
  const pedal = a.pedal ? cut.connect(shape(a.pedal === 2 ? 11 : 3, a.pedal === 2)) : cut
  const pre = ac.createGain()
  pre.gain.value = (0.5 + 3 * a.gain) * [1, 3, 7, 1.7][a.model]
  const mid = filter('peaking', [860, 1400, 920, 180][a.model], [0, 4, -3, 5][a.model])
  const tone = filter('highshelf', 1550, (a.tone - 0.5) * 24)
  const cab = filter('lowpass', [7900, 4800, 4100, 3200][a.model])
  const output = ac.createGain()
  output.gain.value = a.level * (a.pedal ? 0.62 : 1)
  pedal.connect(pre).connect(shape(1.35)).connect(mid).connect(tone).connect(cab).connect(output)
  if (a.echo || live) {
    const delay = ac.createDelay(1),
      wet = ac.createGain()
    delay.delayTime.value = 0.27
    wet.gain.value = 0.55 * a.echo
    cab.connect(delay).connect(wet).connect(output)
    return {
      output,
      update: (next: Amp) => {
        const now = ac.currentTime
        const set = (param: AudioParam, target: number) =>
          param.cancelScheduledValues(now).setTargetAtTime(target, now, 0.008)
        set(pre.gain, (0.5 + 3 * next.gain) * [1, 3, 7, 1.7][next.model])
        set(tone.gain, (next.tone - 0.5) * 24)
        set(output.gain, next.level * (next.pedal ? 0.62 : 1))
        set(wet.gain, 0.55 * next.echo)
      },
    }
  }
  return { output }
}

// The analyser needs a power of two covering two periods and a few extra
// samples for interpolation, including at sample rates above 96 kHz.
const lowestHz = 28
export function tunerWindow(rate: number) {
  return Math.min(32768, 2 ** Math.ceil(Math.log2((2.1 * rate) / lowestHz)))
}
// First strong autocorrelation peak after the initial zero crossing, with sub-sample interpolation.
export function pitch(samples: Float32Array, rate: number) {
  const stride = Math.max(1, Math.floor(rate / 11025)),
    hz = rate / stride
  const max = Math.min(Math.ceil(hz / lowestHz) + 1, Math.floor(samples.length / stride / 2))
  let energy = 0
  for (let i = 0; i < max; i++) energy += samples[i * stride] ** 2
  if (energy < max * 0.00001) return 0
  let prev = 1,
    before = 1,
    dip = false
  for (let k = 1; k <= max; k++) {
    let power = 0,
      cross = 0
    for (let i = 0; i < max; i++) {
      const y = samples[(i + k) * stride]
      cross += samples[i * stride] * y
      power += y * y
    }
    const r = (2 * cross) / (energy + power)
    if (r < 0.25) dip = true
    if (dip && prev > 0.82 && prev > r && prev >= before && k > hz / 500) {
      return hz / (k - 1 + (0.5 * (before - r)) / (before - 2 * prev + r))
    }
    before = prev
    prev = r
  }
  return 0
}
