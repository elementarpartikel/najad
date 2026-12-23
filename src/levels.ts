import type { Track } from './music'

// The physical fader travels in quarter-decibel steps. Position zero is mute.
// Projects, automation and the audio graph continue to use linear gain.
export const faderMax = 193
export const toFader = (gain: number) =>
  gain > 0 ? Math.max(1, Math.min(faderMax, Math.round(faderMax + 80 * Math.log10(gain)))) : 0
export const fromFader = (position: number) => (position <= 0 ? 0 : 10 ** ((position - faderMax) / 80))

export function tailSeconds(t: Track, bpm: number) {
  let duration = t.amp?.echo ? 0.27 : 0
  for (const effect of t.effects ?? []) {
    const curve = t.automation?.[effect.type]
    if (effect.bypass || (!effect.amount && (curve?.disabled || !curve?.points.some(([, y]) => y > 0))))
      continue
    if (effect.type === 'Reverb') duration += 1.65 + 0.18 * (effect.a ?? 0)
    if (effect.type === 'Chorus') duration += 0.03
    if (effect.type === 'Delay') {
      const interval = (15 + 60 * (effect.a ?? 0.5)) / bpm
      const feedback = (effect.b ?? 0.5) * 0.76
      duration += interval * (feedback ? Math.ceil(Math.log(0.0001) / Math.log(feedback)) : 1)
    }
  }
  return duration
}

export const tailThreshold = 0.00003
export const tailPadding = 0.04

// Never trim the arrangement. Only remove silence from the extra render window.
export function tailFrames(channels: Float32Array[], minimum: number, rate: number, gain = 1) {
  for (let i = channels[0].length - 1; i >= minimum; i--)
    if (channels.some((data) => Math.abs(data[i]) * gain > tailThreshold))
      return Math.min(channels[0].length, i + 1 + Math.ceil(rate * tailPadding))
  return minimum
}
