import { keyNames, roots, transpose, type Song, type Sound } from './music'
import corrections from './loopCorrections.json'

// Keep the saved Auto reference separate from the key we hear. This also
// covers IndexedDB snapshots which do not pass through the archive reader.
const revisions = new Map(Object.entries(corrections))
function revision(s: Sound) {
  return s.file && s.beats ? revisions.get(s.file) : undefined
}
function usesPreviousKey(s: Sound, change: ReturnType<typeof revision>) {
  return s.loopPitch === 'auto' && !!change && (s.key === change.from || s.key === undefined)
}
export function previousAuto(s: Sound) {
  return usesPreviousKey(s, revision(s))
}
export function withLoopPitch(s: Sound, loopPitch: Sound['loopPitch']): Sound {
  const change = revision(s)
  return change ? { ...s, key: change.to, loopPitch } : { ...s, loopPitch }
}
export function restoreLoop(known: Sound, stored: Sound): Sound {
  if (stored.loopPitch === undefined) return known
  const change = revision(known)
  if (change && usesPreviousKey(stored, change)) return { ...known, key: change.from, loopPitch: 'auto' }
  return { ...known, loopPitch: stored.loopPitch }
}

type KeyContext = Pick<Song, 'tonality'>
type Key = { root: number; minor: boolean }
function parse(key?: string): Key | undefined {
  const match = /^([A-G])([♯#b♭]?)(m?)$/.exec(key ?? '')
  if (!match) return
  const accidental = match[2] ? ('#♯'.includes(match[2]) ? 1 : -1) : 0
  return { root: (roots.indexOf(match[1]) + accidental + 12) % 12, minor: !!match[3] }
}
function format(k: Key, shift = 0) {
  return roots[(k.root + shift + 12) % 12] + (k.minor ? 'm' : '')
}
function keyName(k: Key) {
  return keyNames[1 + k.root + (k.minor ? 12 : 0)]
}
export function projectKey(p: KeyContext) {
  const i = keyNames.indexOf(p.tonality ?? '') - 1
  if (i >= 0) return format({ root: i % 12, minor: i >= 12 })
}
function tonal(s: Sound) {
  if (s.kind !== 0 && s.beats && (s.notes || s.file)) return parse(revision(s)?.to ?? s.key)
}
export function loopKey(s: Sound) {
  const k = s.file && tonal(s)
  if (k) return format(k)
}
// Older wet takes ran at a different speed when the project BPM changed.
export function legacySpeed(s: Sound, bpm: number) {
  return s.loopPitch === undefined && !!s.fx && !!s.bpm && s.bpm !== bpm && !!loopKey(s)
}
// Relative major and minor share a pitch collection. Pitch shifting preserves the mode.
function offset(k: Key, p: KeyContext) {
  if (!projectKey(p)) return 0
  const major = k.root + (k.minor ? 3 : 0)
  return ((transpose(p) - major + 30) % 12) - 6
}
export function compatibleLoop(s: Sound, p: KeyContext) {
  if (!projectKey(p)) return false
  if (s.notes) return !!s.notes.length && s.kind !== 0 && !s.preset && !s.sampler && !!s.beats
  const k = tonal(s)
  return !!k && offset(k, p) === 0
}
export function validPitch(value: unknown): value is NonNullable<Sound['loopPitch']> {
  return value === 'auto' || (typeof value === 'number' && Number.isInteger(value) && Math.abs(value) <= 12)
}
export function loopShift(s: Sound, p: KeyContext) {
  if (!s.file || !validPitch(s.loopPitch)) return 0
  const change = revision(s)
  const k = change && usesPreviousKey(s, change) ? parse(change.from) : tonal(s)
  if (!k) return 0
  return s.loopPitch === 'auto' ? offset(k, p) : s.loopPitch
}
export function loopLabel(s: Sound, p: KeyContext) {
  const k = tonal(s)
  return k ? format(k, s.file ? loopShift(s, p) : transpose(p)) : ''
}
export function clipKeyLabel(s: Sound, p: KeyContext & Pick<Song, 'bpm'>) {
  const key = loopLabel(s, p)
  return legacySpeed(s, p.bpm) ? key + '*' : key
}
export function librarySound(s: Sound, p: Song): Sound {
  return loopKey(s) ? withLoopPitch(s, p.autoLoops === false ? 0 : 'auto') : s
}
export function firstLoopSetsKey(p: Song) {
  return (
    p.tonality === undefined &&
    p.autoLoops !== false &&
    p.tracks.every((t) => t.clips.every((c) => c.sound.kind === 0))
  )
}
export function withFirstKey(p: Song, s: Sound): Song {
  const k = s.file && tonal(s)
  return k && firstLoopSetsKey(p) ? { ...p, tonality: keyName(k) } : p
}
export function adaptLegacy(p: Song): Song {
  return {
    ...p,
    tracks: p.tracks.map((t) => ({
      ...t,
      clips: t.clips.map((c) =>
        c.sound.loopPitch === undefined && loopKey(c.sound)
          ? { ...c, sound: withLoopPitch(c.sound, 'auto') }
          : c,
      ),
    })),
  }
}
