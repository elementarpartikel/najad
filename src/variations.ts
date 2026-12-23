import {
  barLength,
  clip,
  muted,
  track,
  transpose,
  type Clip,
  type Cycle,
  type Note,
  type Song,
  type Sound,
} from './music'
import { voiceByName } from './bank'
import { harmonyBarCount } from './harmony'
import { checkLimits, maxClips } from './projectLimits'
import { chordTones, playableSteps, type ChordSpan } from './sounding'

export const instruments = {
  Bas: ['Funkbas', 'Kontrabas', 'Synthbas', 'Stråkbas'],
  Komp: ['Poly Pluck', 'Flygel', 'Elpiano', 'Folkharpa'],
  Melodi: ['Tvärflöjt', 'Marimba', 'Neon Lead', 'Fiol'],
}
export type Part = keyof typeof instruments
const epsilon = 1e-7
export function barCount(p: Song, range: Cycle, spans?: ChordSpan[]) {
  const count = harmonyBarCount(p, range.end - range.start)
  // Whole-song selections can end just after the last complete bar.
  // Don't offer a lock on a bar containing only a previous chord's tail.
  if (count > 1 && spans?.at(-1)?.barFragment) {
    const last = range.start + (count - 1) * barLength(p)
    if (!spans.some((s) => !s.barFragment && s.start >= last - epsilon)) return count - 1
  }
  return count
}
export function fitsPatterns(p: Song, range: Cycle) {
  // Only the last pattern can end with a partial bar.
  const bar = barLength(p)
  const full = Math.floor(32 / bar)
  return barCount(p, range) <= full * maxClips || range.end <= range.start + (maxClips - 1) * full * bar + 32
}

// A replacement is deliberately narrower than adding a new track. Neither a
// clipped pattern nor a repeated phrase may lose hidden notes when varying it.
export function wholePhrase(c: Clip) {
  const { sound, offset, len } = c
  return (
    offset === 0 &&
    len === sound.beats &&
    sound.kind !== 0 &&
    !sound.sampler &&
    sound.notes?.every(([x, , d]) => x + d <= len * 4 + epsilon)
  )
}

// All times in a bar are relative to its own downbeat, in sixteenths.
// Changing a different bar cannot affect the voicing or timing of a locked bar.
function phrase(p: Song, part: Part, variant: number, symbol: string, start: number, length: number): Note[] {
  const tones = chordTones(symbol)
  if (!tones.length || !playableSteps(length))
    throw Error('Avsnittet har ett okänt eller för kort ackord. Välj ett annat intervall.')
  const [root] = tones
  const chord = tones.map((n) => 48 + n + (n < root ? 12 : 0))
  const pulse = p.meter === '6/8' ? 6 : 4
  const result: Note[] = []
  const shift = transpose(p)
  function add(x: number, pitch: number, duration: number, velocity = 1) {
    const remaining = length - x
    if (playableSteps(remaining))
      result.push([start + x, pitch - shift, Math.max(0.01, Math.min(duration, remaining)), velocity])
  }
  const v = variant % 4
  if (part === 'Bas') {
    const bass = 36 + root
    const fifth = bass + chord[2] - chord[0]
    const line = [
      [bass, bass],
      [bass, fifth, bass + 12, fifth],
      [bass, bass + 12, fifth],
      [bass, fifth, bass, bass + 12],
    ][v]
    const stride = v === 0 ? 2 * pulse : v === 2 ? pulse / 2 : pulse
    for (let x = 0, i = 0; x < length; x += stride, i++)
      add(x, line[i % line.length], stride * (v === 3 ? 0.5 : 0.88), i ? 0.82 : 1)
  } else if (part === 'Komp') {
    const stride = [length, pulse, 2, pulse][v]
    for (let x = v === 3 && length >= 3 ? 2 : 0, i = 0; x < length; x += stride, i++) {
      if (v === 2) add(x, chord[i % chord.length], 1.84)
      else for (const n of chord) add(x, n, stride * [0.98, 0.68, 0, 0.42][v], i ? 0.8 : 1)
    }
  } else {
    const motif = [
      [1, 2, 1, 0],
      [2, 1, 0, 1],
      [0, 1, 2, 1, 0],
      [1, 0, 1, 2],
    ][v]
    const stride = v === 2 ? pulse / 2 : pulse
    for (let x = 0, i = 0; x < length; x += stride, i++) {
      const n = chord[motif[i % motif.length]]
      add(x, n + (root > 7 ? 0 : 12), stride * (i % 2 ? 0.62 : 0.94), i ? 0.86 : 1)
    }
  }
  return result
}

export function variation(
  p: Song,
  range: Cycle,
  spans: ChordSpan[],
  part: Part,
  voice: string,
  variants: number[],
  replace?: Clip,
) {
  const bar = barLength(p),
    count = barCount(p, range, spans)
  if (!fitsPatterns(p, range))
    throw Error('Förslaget kräver fler än 2 000 klipp. Välj ett kortare intervall.')
  if (spans.some((s) => s.status === 'overlap')) throw Error('Klipp överlappar. Välj ett enskilt källklipp.')
  if (
    replace &&
    (!wholePhrase(replace) ||
      range.start !== replace.start ||
      range.end !== replace.start + replace.len ||
      spans.some((s) => s.status === 'unknown' || s.status === 'suggested'))
  )
    throw Error('Använd ett nytt spår för delade eller upprepade klipp och osäkra ackord.')
  const clips: Clip[] = []
  const kind = voiceByName.get(voice)!.kind
  let first = 0,
    notes: Note[] = [],
    at = 0
  function flush(until: number) {
    const start = range.start + first * bar
    // Keep an exact replacement length even if the final bar ended within rounding tolerance.
    const len =
      until === count && replace
        ? replace.len - first * bar
        : Math.min(32, (until - first) * bar, range.end - start)
    if (notes.length) {
      const sound: Sound = {
        kind,
        voice,
        notes,
        beats: Math.max(1, len),
        category: 'Variation',
        name: part + ' · ' + voice,
        level: 0.78,
      }
      clips.push(clip(sound, start, p.bpm, len))
    }
    first = until
    notes = []
  }
  for (let i = 0; i < count; i++) {
    const from = range.start + i * bar,
      to = Math.min(range.end, range.start + (i + 1) * bar)
    const line: Note[] = []
    while (at < spans.length && spans[at].start + spans[at].len <= from + epsilon) at++
    for (let j = at; j < spans.length && spans[j].start < to - epsilon; j++) {
      const s = spans[j]
      if (s.barFragment || (s.status !== 'verified' && s.status !== 'suggested')) continue
      const start = Math.max(s.start, from),
        end = Math.min(to, s.start + s.len)
      line.push(...phrase(p, part, variants[i] ?? 0, s.symbol, (start - from) * 4, (end - start) * 4))
      if (line.length > 512) throw Error('En takt behöver fler än 512 toner. Välj ett enklare spelsätt.')
    }
    if (to > range.start + (first * bar + 32) || notes.length + line.length > 512) flush(i)
    for (const [x, n, d, v] of line) notes.push([(i - first) * bar * 4 + x, n, d, v])
  }
  flush(count)
  if (!clips.length)
    throw Error('Det finns inga användbara ackord här. Välj ett annat spår eller använd Bygg själv.')
  const target = replace ? p.tracks.find((t) => t.clips.includes(replace)) : undefined
  if (replace && !target) throw Error('Klippet finns inte längre.')
  const dest = target
    ? {
        ...target,
        clips: target.clips.flatMap((c) => (c === replace ? clips : [c])),
      }
    : track(kind, clips, part)
  const song = {
    ...p,
    tracks: target ? p.tracks.map((t) => (t === target ? dest : t)) : [...p.tracks, dest],
  }
  checkLimits(song, p)
  return { song, trackId: dest.id, clips, silent: muted(dest, song) }
}
