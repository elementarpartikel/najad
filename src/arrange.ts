import { type Song, type Section, type Clip, type Point, barLength, uid } from './music'
import { valueAt } from './curves'
export const colors = ['#8aaefd', '#ae90fc', '#fd91bb', '#58d8bf', '#ffbf71', '#ff9088', '#cbdd75', '#78d6ff']
export const labels = ['Intro', 'Vers', 'Refräng', 'Brygga', 'Stick', 'Solo', 'Outro', 'Mellanspel']
export const newSection = (i: number, bars = 4): Section => ({
  name: labels[i],
  id: uid(),
  bars,
  color: i,
  lyrics: '',
  chords: '',
})
export function layout(p: Song) {
  let start = 0
  return (p.sections ?? []).map((part, i) => {
    const at = start
    start += part.bars * barLength(p)
    return { part, start: at, end: start, index: i }
  })
}
// Map a permutation of song sections to source intervals. Only cut clips that
// straddle an actual edit. Preserve their offset in the original sample/loop.
type Span = { from: number; to: number; delta: number }
function intervals(p: Song, parts: Section[], copy?: { source: string; id: string }) {
  const old = layout(p)
  const spans: Span[] = []
  let pos = 0
  function append(from: number, to: number) {
    const delta = pos - from,
      prev = spans.at(-1)
    if (prev && prev.to === from && prev.delta === delta) prev.to = to
    else spans.push({ from, to, delta })
    pos += to - from
  }
  for (const s of parts) {
    const src = old.find((o) => o.part.id === (s.id === copy?.id ? copy.source : s.id))!
    append(src.start, src.end)
  }
  append(old.at(-1)?.end ?? 0, Infinity)
  return spans
}
function mapCurve(points: Point[], spans: Span[]) {
  if (!points.length) return points
  const mapped: Point[] = []
  for (const { from, to, delta } of spans) {
    mapped.push([from + delta, valueAt(points, from)])
    for (const [x, y] of points) if (x > from && x < to - 0.0001) mapped.push([x + delta, y])
    if (isFinite(to)) {
      const last = Math.max(from, to - 0.0001)
      mapped.push([last + delta, valueAt(points, last)])
    }
  }
  return mapped.sort(([x], [y]) => x - y).filter(([x], i, a) => i === a.length - 1 || x < a[i + 1][0])
}
export function arrange(
  p: Song,
  parts: Section[],
  withSound: boolean,
  copy?: { source: string; id: string },
): Song {
  if (!withSound) return { ...p, sections: parts }
  const spans = intervals(p, parts, copy)
  const tracks = p.tracks.map((t) => {
    const used = new Set<string>(),
      clips: Clip[] = []
    for (const { from, to, delta } of spans) {
      for (const c of t.clips) {
        const left = Math.max(from, c.start),
          right = Math.min(to, c.start + c.len)
        if (right - left < 0.000001) continue
        const id = used.has(c.id) ? uid() : c.id
        used.add(c.id)
        clips.push({ ...c, id, start: left + delta, offset: c.offset + (left - c.start), len: right - left })
      }
    }
    const automation = t.automation ? { ...t.automation } : undefined
    if (automation)
      for (const [k, v] of Object.entries(automation)) {
        if (v) automation[k as keyof typeof automation] = { ...v, points: mapCurve(v.points, spans) }
      }
    if (clips.length > 2000 || Object.values(automation ?? {}).some((v) => v.points.length > 4096))
      throw Error('För många klipp eller automationspunkter. Dela upp projektet först.')
    return { ...t, clips, automation }
  })
  return { ...p, sections: parts, tracks }
}
