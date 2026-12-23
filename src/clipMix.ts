import type { Clip } from './music'

type Mix = NonNullable<Clip['mix']>
type Region = Pick<Clip, 'mix' | 'len'>
const fields = new Set(['db', 'fadeIn', 'fadeOut', 'left', 'right'])
const maxTrim = 120000 // 100 000 beats at 50 bpm

export function validMix(value: unknown): value is Mix {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const m = value as Mix
  const range = (n: number, lo: number, hi: number) => Number.isFinite(n) && n >= lo && n <= hi
  return (
    range(m.db, -60, 12) &&
    range(m.fadeIn, 0, 300) &&
    range(m.fadeOut, 0, 300) &&
    (m.left === undefined || range(m.left, 0, maxTrim)) &&
    (m.right === undefined || range(m.right, 0, maxTrim)) &&
    Object.keys(m).every((key) => fields.has(key))
  )
}

// Keep the envelope anchored in seconds to the original audio, even when
// the visible area changes. The slice arguments are relative clip beats.
export function sliceMix(c: Clip, start: number, len: number, bpm: number): Clip['mix'] {
  const m = c.mix
  if (!m || (!start && len === c.len)) return m
  const trim = (seconds: number, beats: number) =>
    Math.min(maxTrim, Math.max(0, seconds + (beats * 60) / bpm))
  const left = trim(m.left ?? 0, start)
  const right = trim(m.right ?? 0, c.len - (start + len))
  return { db: m.db, fadeIn: m.fadeIn, fadeOut: m.fadeOut, ...(left && { left }), ...(right && { right }) }
}

export function mixAt(c: Region, seconds: number, bpm: number) {
  const m = c.mix
  if (!m) return 1
  const up = m.fadeIn ? ((m.left ?? 0) + seconds) / m.fadeIn : 1
  const down = m.fadeOut ? ((m.right ?? 0) + (c.len * 60) / bpm - seconds) / m.fadeOut : 1
  return 10 ** (m.db / 20) * Math.max(0, Math.min(1, up, down))
}

// At most two corners, regardless of recording length. When the fades
// overlap, their intersection is the only turn and never exceeds unity.
export function mixCorners(c: Region, bpm: number): number[] {
  const m = c.mix
  if (!m) return []
  const left = m.left ?? 0
  const span = left + (c.len * 60) / bpm + (m.right ?? 0)
  const fades = m.fadeIn + m.fadeOut
  return fades > span ? [(span * m.fadeIn) / fades - left] : [m.fadeIn - left, span - m.fadeOut - left]
}
