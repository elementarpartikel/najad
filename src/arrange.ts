import { sliceMix } from './clipMix'
import { type Song, type Section, type Clip, type Point, barLength, uid } from './music'
import { valueAt } from './curves'
import { maxClips } from './projectLimits'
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
// Section markers are contiguous, always starting at bar 1. Never move music
// or try to infer how the user would divide free text between two fragments.
export function markBars(p: Song, first: number, last: number, kind: number): Song {
  const bars = last - first + 1
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || bars < 1 || bars > 64)
    throw Error('Välj 1–64 hela takter i följd.')
  const next = [...(p.sections ?? [])]
  const ranges = layout(p),
    beat = barLength(p)
  const existing = ranges.find(({ end }) => end > (first - 1) * beat)
  const target = newSection(kind, bars)
  if (existing) {
    const { part, index, start, end } = existing
    const before = first - 1 - start / beat,
      after = end / beat - last
    if (after < 0)
      throw Error('Intervallet passerar en delgräns. Välj takter inom en del eller efter sista delen.')
    const replacement = before
      ? [{ ...part, bars: before }, target]
      : [{ ...part, name: target.name, color: kind, bars }]
    if (after) replacement.push({ ...newSection(part.color, after), name: part.name })
    next.splice(index, 1, ...replacement)
  } else {
    let gap = first - 1 - (ranges.at(-1)?.end ?? 0) / beat
    while (gap > 0 && next.length < 64) {
      next.push({
        ...newSection(7, Math.min(gap, 64)),
        name: 'Del ' + (next.length + 1),
      })
      gap -= 64
    }
    next.push(target)
  }
  if (next.length > 64) throw Error('Högst 64 låtdelar får plats. Välj ett kortare intervall närmare början.')
  return { ...p, sections: next }
}
// Map a permutation of song sections to source intervals. Only cut clips that
// straddle an actual edit. Preserve their offset in the original sample/loop.
type Span = { from: number; to: number; delta: number; copy?: boolean }
function intervals(p: Song, parts: Section[], copy?: { source: string; id: string }) {
  const old = layout(p)
  const spans: Span[] = []
  let pos = 0
  function append(from: number, to: number, copying = false) {
    const delta = pos - from,
      prev = spans.at(-1)
    if (!copying && prev && !prev.copy && prev.to === from && prev.delta === delta) prev.to = to
    else spans.push({ from, to, delta, copy: copying })
    pos += to - from
  }
  // A copy must have its own clips, also when the next part or the
  // unmarked tail happens to continue exactly where the copy ends.
  for (const s of parts) {
    const src = old.find((o) => o.part.id === (s.id === copy?.id ? copy.source : s.id))!
    const copying = s.id === copy?.id
    append(src.start, src.end, copying)
  }
  append(old.at(-1)?.end ?? 0, Infinity)
  return spans
}
function mapCurve(points: Point[], spans: Span[]) {
  if (!points.length) return points
  const mapped: Point[] = []
  for (const { from, to, delta } of spans) {
    mapped.push([from + delta, valueAt(points, from)])
    for (const [x, y] of points) if (x > from && x < to) mapped.push([x + delta, y])
    // Keep an existing point even when it is closer to the cut than
    // the usual ramp. The following interval owns the exact boundary.
    const last = to - 0.0001
    if (isFinite(to) && mapped.at(-1)![0] < last + delta) mapped.push([last + delta, valueAt(points, last)])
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
    for (const { from, to, delta, copy } of spans) {
      // Unlike a split, the duplicated part has its own tempo anchor.
      const groups = copy ? new Map<string, string>() : null
      for (const c of t.clips) {
        const left = Math.max(from, c.start),
          right = Math.min(to, c.start + c.len)
        if (right - left <= 1e-10) continue
        const len = left === c.start && right === c.start + c.len ? c.len : right - left
        if (len < 0.000001) throw Error('Delningen skulle ge ett för kort klipp. Flytta klippgränsen först.')
        const id = used.has(c.id) ? uid() : c.id
        used.add(c.id)
        if (groups && c.comp && !groups.has(c.comp)) groups.set(c.comp, uid())
        clips.push({
          ...c,
          id,
          ...(groups && c.comp && { comp: groups.get(c.comp)! }),
          start: left + delta,
          offset: c.offset + (left - c.start),
          ...(left !== c.start && c.takeLead ? { takeLead: undefined } : {}),
          ...(c.mix && { mix: sliceMix(c, left - c.start, len, p.bpm) }),
          len,
        })
      }
    }
    const automation = t.automation ? { ...t.automation } : undefined
    if (automation)
      for (const [k, v] of Object.entries(automation)) {
        if (v)
          automation[k as keyof typeof automation] = {
            ...v,
            points: mapCurve(v.points, spans),
          }
      }
    if (clips.length > maxClips || Object.values(automation ?? {}).some((v) => v.points.length > 4096))
      throw Error('För många klipp eller automationspunkter. Dela upp projektet först.')
    return { ...t, clips, automation }
  })
  return { ...p, sections: parts, tracks }
}
