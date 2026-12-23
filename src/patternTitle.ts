import { bound, roots, transpose, type Clip, type Song, type Sound } from './music'

type Context = Pick<Song, 'tonality'>
export const intervals: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  dim: [0, 3, 6],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  'm7♭5': [0, 3, 6, 10],
}

export function parseChord(symbol: string) {
  const parsed = /^([A-G][♯♭]?)(m7♭5|maj7|m7|7|dim|m)?(?:\/([A-G][♯♭]?))?$/.exec(symbol)
  if (!parsed) return
  const root = roots.indexOf(parsed[1]),
    bass = roots.indexOf(parsed[3] ?? parsed[1])
  if (root < 0 || bass < 0) return
  return { root, bass, quality: parsed[2] ?? '', inversion: !!parsed[3] }
}

export const mask = (classes: number[]) => classes.reduce((bits, n) => bits | (1 << n), 0)
const chords = new Map(
  roots.flatMap((name, root) =>
    Object.entries(intervals).map(
      ([quality, steps]) => [mask(steps.map((step) => (root + step) % 12)), name + quality] as const,
    ),
  ),
)

// Both symbol verification and the audible map need the simultaneous pitches.
// Times are in quarter notes, relative to the selected pattern slice.
export function scanNotes(
  s: Sound,
  offset: number,
  len: number,
  shift: number,
  visit: (start: number, end: number, bits: number, name: string) => void,
) {
  const epsilon = 1e-7
  const events: { at: number; pc: number; delta: number }[] = []
  let all = 0
  for (const [step, pitch, duration, velocity = 1] of s.notes!) {
    const from = Math.max(0, step / 4 - offset)
    const to = Math.min(len, (step + duration) / 4 - offset)
    if (!velocity || to - from < epsilon) continue
    const pc = bound(pitch + shift, 0, 127) % 12
    all |= 1 << pc
    events.push({ at: from, pc, delta: 1 }, { at: to, pc, delta: -1 })
  }
  events.sort((a, b) => a.at - b.at)
  let at = 0,
    bits = 0
  const counts = Array<number>(12).fill(0)
  function append(end: number) {
    if (end - at > epsilon) visit(at, end, bits, chords.get(bits) ?? '')
    at = end
  }
  for (const { at: time, pc, delta } of events) {
    append(time)
    counts[pc] += delta
    if (counts[pc]) bits |= 1 << pc
    else bits &= ~(1 << pc)
  }
  append(len)
  return all
}

// Chords made before 0.14.1 also store their original symbols, including inversions,
// but no creation key. Verify each symbol against the actual pitches before shifting it.
export function verifiedChords(s: Sound, p: Context) {
  if (s.category !== 'Ackord' || !s.beats || !s.notes?.length || s.name.length > 120) return undefined
  const symbols = s.name.split(' · ')
  if (symbols.length > 8) return undefined
  const steps = (s.beats * 4) / symbols.length
  if (![8, 12, 16, 20].includes(steps)) return undefined
  const pitches = symbols.map(() => new Set<number>())
  const lowest = symbols.map(() => Infinity)
  const transposition = transpose(p)
  let outOfRange = false
  for (const [at, n, duration] of s.notes) {
    const first = Math.floor(at / steps)
    if (!pitches[first]) return undefined
    if (n + transposition < 0 || n + transposition > 127) outOfRange = true
    // A held note can change the next chord or fill a rest, even without a new attack.
    const end = Math.min(symbols.length, Math.ceil((at + duration - 1e-7) / steps))
    for (let bar = first; bar < end; bar++) {
      pitches[bar].add(n % 12)
      lowest[bar] = Math.min(lowest[bar], n)
    }
  }
  const result: string[] = []
  let shift: number | undefined
  let conflict = false
  for (const [i, symbol] of symbols.entries()) {
    if (symbol === '–' && !pitches[i].size) {
      result.push(symbol)
      continue
    }
    const parsed = parseChord(symbol)
    if (!parsed || !pitches[i].size) return undefined
    const { root, bass, quality, inversion } = parsed
    const delta = (lowest[i] + 12 - bass) % 12
    if (shift !== undefined && shift !== delta) return undefined
    shift = delta
    const shape = intervals[quality]
    if (pitches[i].size !== shape.length || !shape.every((n) => pitches[i].has((root + delta + n) % 12)))
      return undefined
    // Two edited triads (e.g. C and Am) can still contain exactly the
    // pitches of the former seventh chord. A broken seventh remains valid.
    if (!conflict && shape.length === 4) {
      const expected = mask([...pitches[i]])
      scanNotes(s, (i * steps) / 4, steps / 4, 0, (_start, _end, bits, name) => {
        if (name && bits !== expected) conflict = true
      })
    }
    const note = (n: number) => roots[(n + delta + transposition + 12) % 12]
    result.push(note(root) + quality + (inversion ? '/' + note(bass) : ''))
  }
  // Playback clamps pitches to MIDI. Keep the original symbols for a later key change.
  if (outOfRange) return { title: 'Ackord utanför MIDI-området', storedName: s.name }
  // Only replace an otherwise fully recognised chord label. A free title
  // or unknown spelling still passes through unchanged.
  if (conflict) return { title: 'Redigerade ackord', storedName: 'Redigerade ackord' }
  const name = result.join(' · ')
  return { title: name, storedName: name, symbols: result }
}

export function patternTitle(s: Sound, p: Context) {
  return verifiedChords(s, p)?.title ?? s.name
}

function samePitches(a: Sound, b: Sound) {
  if (!a.notes || !b.notes || a.notes.length !== b.notes.length) return false
  const counts = new Map<number, number>()
  for (const [, n] of a.notes) counts.set(n, (counts.get(n) ?? 0) + 1)
  for (const [, n] of b.notes) {
    const count = counts.get(n)
    if (!count) return false
    counts.set(n, count - 1)
  }
  return true
}

// Preview and save follow a resized pattern only for a whole, unrepeated clip.
export function editedClip(c: Clip, next: Sound, p: Context): Clip {
  return {
    ...c,
    sound: editedPattern(c.sound, next, p),
    len: c.offset === 0 && c.len === c.sound.beats ? next.beats! : c.len,
  }
}

// The piano roll reconstructs Sound and the score editor copies it. Both must apply
// the same metadata rules when an unmodified library pattern is saved again.
export function editedPattern(initial: Sound, next: Sound, p: Context): Sound {
  const result = { ...next }
  if (initial.pack && initial.voice === next.voice) result.pack = initial.pack
  if (initial.key && samePitches(initial, next)) result.key = initial.key
  else delete result.key
  const previous = verifiedChords(initial, p)
  if (previous && (next.name === previous.title || next.name === initial.name)) {
    result.category = 'Ackord'
    const updated = verifiedChords({ ...result, name: initial.name }, p)
    result.name = updated?.storedName ?? 'Redigerade ackord'
  }
  return result
}
