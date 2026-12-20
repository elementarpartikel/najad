import { roots, transpose, type Song, type Sound } from './music'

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

// Chords made before 0.14.1 also store their original symbols, including inversions,
// but no creation key. Verify each symbol against the actual pitches before shifting it.
function verifiedChords(s: Sound, p: Context) {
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
  for (const [i, symbol] of symbols.entries()) {
    if (symbol === '–' && !pitches[i].size) {
      result.push(symbol)
      continue
    }
    const parsed = /^([A-G][♯♭]?)(m7♭5|maj7|m7|7|dim|m)?(?:\/([A-G][♯♭]?))?$/.exec(symbol)
    if (!parsed || !pitches[i].size) return undefined
    const root = roots.indexOf(parsed[1]),
      bass = roots.indexOf(parsed[3] ?? parsed[1])
    if (root < 0 || bass < 0) return undefined
    const quality = parsed[2] ?? ''
    const delta = (lowest[i] + 12 - bass) % 12
    if (shift !== undefined && shift !== delta) return undefined
    shift = delta
    const shape = intervals[quality]
    if (pitches[i].size !== shape.length || !shape.every((n) => pitches[i].has((root + delta + n) % 12)))
      return undefined
    const note = (n: number) => roots[(n + delta + transposition + 12) % 12]
    result.push(note(root) + quality + (parsed[3] ? '/' + note(bass) : ''))
  }
  // Playback clamps pitches to MIDI. Keep the original symbols for a later key change.
  if (outOfRange) return { title: 'Ackord utanför MIDI-området', storedName: s.name }
  const name = result.join(' · ')
  return { title: name, storedName: name }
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
