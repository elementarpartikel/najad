import { clip, uid, type Clip, type ClipMix, type Song, type Sound } from './music'
import { sliceMix } from './clipMix'

export function portion(c: Clip, start: number, len: number, bpm: number): Clip {
  return {
    ...c,
    start: c.start + start,
    offset: c.offset + start,
    ...(start && c.takeLead ? { takeLead: undefined } : {}),
    len,
    ...(c.mix && { mix: sliceMix(c, start, len, bpm) }),
  }
}

// Keep the original file, musical position and id for the first surviving piece.
export function cutSelection(c: Clip, a: number, b: number, bpm: number, divide: boolean) {
  if (!(a >= 0 && b > a && b <= c.len)) throw Error('Kontrollera markeringens start och slut.')
  const edges = divide ? [...new Set([0, a, b, c.len])] : [a, b]
  return edges.slice(1).map((end, i) => {
    const start = edges[i],
      len = end - start
    if (len < 0.000001) throw Error('Snittet ligger för nära klippets kant. Flytta markeringen.')
    return { ...portion(c, start, len, bpm), id: i ? uid() : c.id }
  })
}

export const flatMix: ClipMix = { db: 0, fadeIn: 0, fadeOut: 0 }
export function adjusted(c: Clip, key: 'fadeIn' | 'fadeOut' | 'db', value: number): Clip {
  const mix = { ...(c.mix ?? flatMix), [key]: value }
  if (key === 'fadeIn') delete mix.left
  if (key === 'fadeOut') delete mix.right
  const result = { ...c }
  if (mix.db || mix.fadeIn || mix.fadeOut) result.mix = mix
  else delete result.mix
  return result
}

// F2 and Sångstudio render a new file from the visible region. The clip
// keeps its role and timing in the project, but starts at zero in that file.
export function replaceRecording(c: Clip, sound: Sound, bpm: number): Clip {
  const next = c.sound.category === 'Tagning' ? { ...sound, category: 'Tagning' } : sound
  return {
    ...clip(next, c.start, bpm),
    id: c.id,
    ...(c.mix && { mix: c.mix }),
    ...(c.comp && { comp: c.comp }),
    ...(c.takeLead !== undefined && { takeLead: c.takeLead }),
  }
}

// A negative input adjustment moves the recording later. Do not accumulate
// that delay each time a musician re-records the same phrase.
export function takeStart(c: Clip, bpm: number) {
  return Math.max(0, c.start - ((c.takeLead ?? 0) * bpm) / 60)
}

// The recording monitor is a temporary view. Never write these mutes into the song.
export function backing(p: Song, at: number, takes: Clip[]) {
  const tracks = p.tracks.map((t) =>
    t.clips.some(
      (c) =>
        takes.includes(c) || (c.sound.category === 'Tagning' && Math.abs(takeStart(c, p.bpm) - at) < 1e-7),
    )
      ? { ...t, mute: true, solo: false, clips: [] }
      : t,
  )
  const groups = p.groups?.map((g) =>
    g.solo && !tracks.some((t) => g.tracks.includes(t.id) && t.clips.length) ? { ...g, solo: false } : g,
  )
  return { ...p, tracks, groups }
}
