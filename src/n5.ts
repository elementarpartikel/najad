import { warm } from './n5Presets.ts'
export { n5Presets } from './n5Presets.ts'
export const n5Waves = ['sawtooth', 'square', 'triangle', 'sine'] as const
export type N5Wave = (typeof n5Waves)[number]
export type N5Osc = { wave: N5Wave; octave: number; fine: number; level: number }
export type N5Envelope = { attack: number; decay: number; sustain: number; release: number }
export type N5Patch = {
  id: 'najad.n5'
  version: 1 | 2
  morph?: number
  bandpass?: boolean
  drift?: number
  chorus?: number
  room?: number
  a: N5Osc
  b: N5Osc
  sub: number
  noise: number
  cutoff: number
  resonance: number
  envAmount: number
  amp: N5Envelope
  filter: N5Envelope
  lfoRate: number
  lfoDepth: number
  lfoTarget: 'pitch' | 'filter'
}
export const n5Tail = (patch: N5Patch) => patch.amp.release + 0.04 + (patch.room ? 2 : 0)
export const n5AuditionMs = (patch: N5Patch) => Math.max(300, patch.amp.attack * 1000 + 160)
export const n5Limits = {
  morph: [0, 1],
  drift: [0, 1],
  chorus: [0, 1],
  room: [0, 1],
  octave: [-2, 2],
  fine: [-50, 50],
  level: [0, 1],
  sub: [0, 1],
  noise: [0, 1],
  cutoff: [40, 16000],
  resonance: [0, 1],
  envAmount: [-5, 5],
  attack: [0.002, 3],
  decay: [0.01, 3],
  sustain: [0, 1],
  release: [0.01, 4],
  lfoRate: [0.1, 12],
  lfoDepth: [0, 1],
} as const
function valid(value: unknown, template: object): boolean {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).length !== Object.keys(template).length
  )
    return false
  return Object.entries(template).every(([key, expected]) => {
    if (!Object.hasOwn(value, key)) return false
    const v = (value as Record<string, unknown>)[key]
    if (typeof expected === 'object') return valid(v, expected)
    if (key === 'bandpass') return typeof v === 'boolean'
    if (key === 'wave') return n5Waves.includes(v as N5Wave)
    if (key === 'lfoTarget') return v === 'pitch' || v === 'filter'
    if (!Object.hasOwn(n5Limits, key)) return v === expected
    const [min, max] = n5Limits[key as keyof typeof n5Limits]
    return typeof v === 'number' && v >= min && v <= max && (key !== 'octave' || Number.isInteger(v))
  })
}
export const n5Defaults = { morph: 0, bandpass: false, drift: 0, chorus: 0, room: 0 }
const expanded = { ...warm, ...n5Defaults, version: 2 }
export function n5Extended(patch: N5Patch, values: Partial<typeof n5Defaults>): N5Patch {
  return { ...n5Defaults, ...patch, ...values, version: 2 }
}
// Only call this on an already validated patch or a panel edit. Do not
// silently discard invalid or future data when reading a file.
export function compactN5(patch: N5Patch): N5Patch {
  if (patch.version === 1) return patch
  const { morph, bandpass, drift, chorus, room, ...basic } = patch
  return morph === 0 && bandpass === false && drift === 0 && chorus === 0 && room === 0
    ? { ...basic, version: 1 }
    : patch
}

export function n5Identity(p?: N5Patch) {
  return JSON.stringify(p && compactN5(p), (_key, v) =>
    v && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  )
}

export function isN5Patch(value: unknown): value is N5Patch {
  return valid(value, (value as N5Patch | null)?.version === 2 ? expanded : warm)
}
