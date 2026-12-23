import { barLength, bound, transpose, type Clip, type Song } from './music'
import { analyzeHarmony, harmonySource } from './harmony'
import { intervals, mask, parseChord, patternTitle, scanNotes, verifiedChords } from './patternTitle'

export type ChordSpan = {
  start: number
  len: number
  symbol: string
  status: 'verified' | 'suggested' | 'unknown' | 'rest' | 'overlap'
  limited?: boolean
  // Keep the exact reading for the piano roll. A sliver of an adjacent
  // bar is not a new chord or attack in a bar-by-bar arrangement.
  barFragment?: boolean
}
type Source = { trackId: string; clipId?: string; label: string }
type Reading = { pieces: ChordSpan[]; gaps?: ChordSpan[]; held?: number }
const epsilon = 1e-7
const fringe = 1 / 16 // quarter notes, one quarter of a piano-roll step
const maxSpans = 32768

// Keep an independently playable short chord. When both sides of the
// split are short, suppress only an unsavable side of a playable note.
export const playableSteps = (steps: number) => steps >= 0.01 - 1e-10
function fragment(len: number, other: number) {
  return (
    len <= fringe + epsilon &&
    (other > fringe + epsilon || (!playableSteps(len * 4) && playableSteps(other * 4)))
  )
}

// Pitch classes, root first even for an inversion.
export function chordTones(symbol: string): number[] {
  const parsed = parseChord(symbol)
  return parsed ? intervals[parsed.quality].map((n) => (parsed.root + n) % 12) : []
}

function clipsIn(clips: Clip[], start: number, end: number) {
  return clips.filter((c) => c.start < end - epsilon && c.start + c.len > start + epsilon)
}

export function sources(song: Song, start: number, end: number): Source[] {
  const result: Source[] = []
  song.tracks.forEach(({ id: trackId, clips, name }, i) => {
    const active = clipsIn(clips, start, end)
    if (!active.some((c) => harmonySource(song, c))) return
    active.sort((a, b) => a.start - b.start)
    const usable = active.filter((c) => harmonySource(song, c))
    const label = i + 1 + '. ' + name
    result.push({ trackId, label })
    if (active.some((c, j) => j && c.start < active[j - 1].start + active[j - 1].len - epsilon))
      usable.forEach((c, j) =>
        result.push({
          trackId,
          clipId: c.id,
          label: label + ' · Klipp ' + (j + 1) + ' · ' + patternTitle(c.sound, song),
        }),
      )
  })
  return result
}

// Within one pass of a pattern, split at real changes of harmony. A held
// note is present at the cut even when its attack lies outside the selection.
function readNotes(song: Song, c: Clip, offset: number, len: number, symbol?: string): Reading {
  const pieces: ChordSpan[] = []
  const all = scanNotes(c.sound, offset, len, transpose(song), (at, end, bits, name) => {
    const status = !bits ? 'rest' : name ? 'verified' : 'unknown'
    const prev = pieces.at(-1)
    if (prev?.status === status && prev.symbol === name) prev.len = end - prev.start
    else pieces.push({ start: at, len: end - at, symbol: name, status })
  })
  if (!all) return { pieces }
  const phrase = (name: string, status: 'verified' | 'suggested'): Reading => ({
    pieces: [{ start: 0, len, symbol: name, status }],
    gaps: pieces.filter((p) => p.status === 'rest'),
  })
  // Written symbols also cover the short gaps in Puls and Motrytm, and
  // the individual attacks of a broken chord. Check the audible slice too.
  // Motrytm has two offbeats in 6/8. With a 1.45-step note the gap
  // between them is (6 - 1.45) / 4 quarters instead of (4 - 1.45) / 4.
  const interrupted = pieces.some((p, i) => {
    const between = i > 0 && i < pieces.length - 1
    const gap = song.meter === '6/8' && between ? 1.2 : 0.75
    return p.status === 'rest' && p.len >= gap
  })
  if (symbol && mask(chordTones(symbol)) === all && !interrupted) return phrase(symbol, 'verified')

  // Unlabelled melodies and arpeggios may suggest a chord but do not
  // establish it. Never upgrade a guess to a written chord.
  if (pieces.every((p) => p.status !== 'verified' && !(p.status === 'rest' && p.len >= 0.75))) {
    const best = analyzeHarmony(song, { ...c, offset, len })[0]?.best
    if (best) return phrase(best.name, 'suggested')
  }
  return { pieces }
}

// Unlabelled passages are analysed a bar at a time. At such a seam a held
// chord can belong to both readings. Check the notes actually crossing the
// seam so that a new, short attack of the same chord remains distinct.
function markHeldFragment(
  song: Song,
  c: Clip,
  offset: number,
  reading: Reading,
  prev: ChordSpan,
  span: ChordSpan,
) {
  if (prev.symbol !== span.symbol || span.status !== 'verified' || prev.status !== 'verified') return
  const short = span.len < prev.len ? span : prev
  if (!fragment(short.len, Math.max(span.len, prev.len))) return
  if (reading.held === undefined) {
    const shift = transpose(song)
    const pitches = c.sound
      .notes!.filter(([x, , d, v = 1]) => v && x / 4 < offset - epsilon && (x + d) / 4 > offset + epsilon)
      .map(([, n]) => bound(n + shift, 0, 127) % 12)
    reading.held = mask(pitches)
  }
  if (reading.held === mask(chordTones(span.symbol))) short.barFragment = true
}

// Absolute quarter notes. The clip sweep keeps gaps and ambiguity separate
// from an unsupported source. The requested grid and the original pattern's
// grid may have different phases (a trim) or different lengths (meter change).
export function sounding(
  song: Song,
  trackId: string,
  start: number,
  end: number,
  clipId?: string,
): ChordSpan[] {
  const track = song.tracks.find((t) => t.id === trackId)
  if (!track || !(start >= 0 && end <= 100000 && end > start)) return []
  const clips = clipsIn(track.clips, start, end).filter((c) => !clipId || c.id === clipId)
  const events = clips
    .flatMap((clip) => [
      { time: Math.max(start, clip.start), clip, enter: true },
      { time: Math.min(end, clip.start + clip.len), clip, enter: false },
    ])
    .sort((a, b) => a.time - b.time)
  const active = new Set<Clip>()
  const bar = barLength(song)
  const result: ChordSpan[] = []
  let pos = start
  const nextBar = (at: number) => start + (Math.floor((at - start + epsilon) / bar) + 1) * bar
  function read(until: number) {
    if (until <= pos + epsilon) return
    const readStart = pos
    const c = active.size === 1 ? active.values().next().value : undefined
    const source = c && harmonySource(song, c)
    const cycle = c?.sound.beats ?? 0
    const names = c && source === 'notes' ? verifiedChords(c.sound, song)?.symbols : undefined
    const width = names ? cycle / names.length : bar
    // Bound the cache to this one clip and selection, including repeats.
    const cache = new Map<string, Reading>()
    while (pos < until - epsilon && result.length <= maxSpans) {
      let len: number
      if (!c || !source) {
        len = Math.min(until, nextBar(pos)) - pos
        const status = !active.size || c?.sound.notes?.length === 0 ? 'rest' : c ? 'unknown' : 'overlap'
        const span: ChordSpan = { start: pos, len, status, symbol: '' }
        if (
          !active.size &&
          len <= fringe + epsilon &&
          (pos === start || Math.abs(pos + len - end) < epsilon || until - readStart - len > fringe)
        )
          span.barFragment = true
        result.push(span)
      } else {
        // Snap only numerical residue near a boundary, not a freely cut beat.
        const phase = (pos - c.start + c.offset) % cycle
        const grid = Math.round(phase / width) * width
        const offset = phase + epsilon >= cycle ? 0 : Math.abs(grid - phase) <= epsilon ? grid : phase
        const index = Math.floor((offset + epsilon) / width)
        // A display bar line must not turn the last two notes of a broken
        // chord into a different chord. Keep actual cuts and overlaps.
        len = Math.min(until - pos, cycle - offset, (index + 1) * width - offset)
        const key = offset + ':' + len
        let reading = cache.get(key)
        if (!reading) {
          if (source === 'notes') reading = readNotes(song, c, offset, len, names?.[index])
          else {
            const symbol = analyzeHarmony(song, { ...c, offset, len })[0]?.best?.name ?? ''
            reading = { pieces: [{ start: 0, len, symbol, status: symbol ? 'suggested' : 'unknown' }] }
          }
          if (cache.size < 512) cache.set(key, reading)
        }
        // A selection can start in the tail of the preceding chord, or end
        // just inside the next one. Check the original source slice before
        // treating it as a split. Never extend the notes we return.
        let cropped = false
        if (len <= fringe + epsilon && c.len > fringe && reading.pieces.length === 1) {
          const head = Math.abs(nextBar(pos) - bar - pos) < epsilon && until - pos > fringe
          const tail =
            pos > start + fringe &&
            Math.abs(pos + len - until) < epsilon &&
            (Math.abs(nextBar(pos) - until) < epsilon || (until === end && !playableSteps(len * 4)))
          if (head || tail) {
            const begin = index * width
            const full = Math.min(width, cycle - begin)
            const original =
              source === 'notes'
                ? readNotes(song, c, begin, full, names?.[index]).pieces.at(head ? -1 : 0)?.len
                : full
            cropped = fragment(len, (original ?? 0) - len)
          }
        }
        for (const piece of reading.pieces) {
          let from = pos + piece.start
          const to = from + piece.len
          while (from < to - epsilon) {
            const boundary = nextBar(from)
            const stop = boundary < to - epsilon ? boundary : to
            // A bar fragment entirely in a rhythmic gap needs no bass attack.
            const silent = reading.gaps?.some(
              (gap) => from >= pos + gap.start - epsilon && stop <= pos + gap.start + gap.len + epsilon,
            )
            const span: ChordSpan = {
              start: from,
              len: stop - from,
              symbol: silent ? '' : piece.symbol,
              status: silent ? 'rest' : piece.status,
            }
            // Only a split of a longer phrase can be discarded. An actual
            // short chord can be as short as 0.0025 quarters and must remain.
            if (cropped || fragment(span.len, piece.len - span.len)) span.barFragment = true
            const prev = result.at(-1)
            if (
              source === 'notes' &&
              !names &&
              from === pos &&
              pos > readStart &&
              offset > epsilon &&
              Math.abs(nextBar(pos) - bar - pos) < epsilon &&
              prev
            )
              markHeldFragment(song, c, offset, reading, prev, span)
            result.push(span)
            from = stop
          }
        }
      }
      pos += len
    }
  }
  for (const { time, clip, enter } of events) {
    read(time)
    if (result.length > maxSpans) break
    if (enter) active.add(clip)
    else active.delete(clip)
  }
  read(end)
  // No partial result: a variation must never be based on a truncated map.
  if (result.length > maxSpans)
    return [{ start, len: end - start, symbol: '', status: 'unknown', limited: true }]
  return result
}
