import type { Mastering } from './music'

export const profiles = [
  {
    name: 'Balanserad',
    hint: 'Jämn helhet',
    low: 1,
    mid: 0.5,
    high: 1.6,
    ratio: 2,
    threshold: -17,
    boost: 2,
  },
  { name: 'Pop', hint: 'Tydlig sång', low: 1.8, mid: 2, high: 2.5, ratio: 3.4, threshold: -21, boost: 3 },
  { name: 'Varm', hint: 'Mjuka toppar', low: 3, mid: 0.6, high: -2.3, ratio: 2.6, threshold: -18, boost: 2 },
  { name: 'Dans', hint: 'Bas och tryck', low: 4, mid: -1.6, high: 2, ratio: 4.2, threshold: -20, boost: 3.5 },
  { name: 'Tal', hint: 'Klar berättarröst', low: -5, mid: 3.2, high: 1, ratio: 4, threshold: -24, boost: 4 },
]
const ceiling = 10 ** (-1 / 20)
// Soft knee from 0.7 up to the sample peak ceiling. Native Web Audio clamps
// inputs outside [-1,1] to the two endpoints of the transfer function.
const transfer = Float32Array.from({ length: 4097 }, (_, i) => {
  const x = i / 2048 - 1,
    a = Math.abs(x)
  if (a <= 0.7) return x
  const t = (a - 0.7) / 0.3
  return (
    Math.sign(x) *
    (0.7 + 0.3 * t + (3 * (ceiling - 0.7) - 0.6) * t * t + (0.3 - 2 * (ceiling - 0.7)) * t * t * t)
  )
})

export function masterBus(ac: BaseAudioContext, input: GainNode) {
  const low = ac.createBiquadFilter(),
    mid = ac.createBiquadFilter(),
    high = ac.createBiquadFilter()
  low.type = 'lowshelf'
  low.frequency.value = 155
  mid.type = 'peaking'
  mid.frequency.value = 2100
  mid.Q.value = 0.75
  high.type = 'highshelf'
  high.frequency.value = 6500
  const comp = ac.createDynamicsCompressor()
  comp.knee.value = 12
  comp.attack.value = 0.012
  comp.release.value = 0.19
  const drive = ac.createGain(),
    guard = ac.createWaveShaper()
  guard.oversample = '2x'
  guard.curve = transfer
  const wet = ac.createGain(),
    dry = ac.createGain(),
    output = ac.createGain()
  input
    .connect(low)
    .connect(mid)
    .connect(high)
    .connect(comp)
    .connect(drive)
    .connect(guard)
    .connect(wet)
    .connect(output)
  input.connect(dry).connect(output)
  let initial = true
  function update(settings?: Mastering, now = ac.currentTime) {
    const spec = profiles[settings?.profile ?? 0],
      amount = settings?.amount ?? 0
    function set(param: AudioParam, value: number) {
      if (initial) param.value = value
      else param.cancelScheduledValues(now).setTargetAtTime(value, now, 0.008)
    }
    set(low.gain, spec.low * amount)
    set(mid.gain, spec.mid * amount)
    set(high.gain, spec.high * amount)
    set(comp.ratio, 1 + (spec.ratio - 1) * amount)
    set(comp.threshold, spec.threshold * amount)
    set(drive.gain, 10 ** ((spec.boost * amount) / 20))
    set(wet.gain, amount ? 1 : 0)
    set(dry.gain, amount ? 0 : 1)
    initial = false
  }
  return { output, update }
}
// Bound the lift to avoid turning a mostly silent recording into loud noise.
export function peakGain(b: AudioBuffer) {
  let peak = 0
  for (let c = 0; c < b.numberOfChannels; c++) {
    const data = b.getChannelData(c)
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]))
  }
  return peak > 0 ? Math.min(10 ** 0.6, ceiling / peak) : 1
}
