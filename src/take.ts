import { bound, type Note } from './music'

export type Span = { offset: number; length: number }
export const pair = (n: Note) => n[0] + '-' + n[1]

export function localStep(x: number, region: Span, total: number) {
  return (x < region.offset ? x + total : x) - region.offset
}

export function keptNotes(notes: Note[], replace: boolean, region: Span, total: number) {
  return replace ? notes.filter(([x]) => localStep(x, region, total) >= region.length) : notes
}

export function addNotes(previous: Note[], notes: Note[]) {
  // Overdubbing replaces old hits at the exact same pitch and onset only.
  // Never deduplicate distinct performances within the new take.
  const occupied = new Set(notes.map(pair))
  return [...previous.filter((n) => !occupied.has(pair(n))), ...notes]
}

export const snap = (x: number, grid: number) => Math.round(x / grid) * grid
// A trim can start between steps. Search both sides of the loop, since a
// pattern need not be a multiple of the chosen grid. Preserve the original
// onset if the slice has no grid point at all.
export function snapInClip(time: number, offset: number, length: number, total: number, grid: number) {
  const at = offset + time
  let pos = at % total
  let distance = Infinity
  for (const base of [0, total]) {
    const first = Math.ceil(Math.max(0, offset - base) / grid) * grid
    const last = (Math.ceil(Math.min(total, offset + length - base) / grid) - 1) * grid
    if (first > last) continue
    const candidate = bound(snap(at - base, grid), first, last)
    const delta = Math.abs(base + candidate - at)
    if (delta <= distance) {
      pos = candidate
      distance = delta
    }
  }
  return pos
}

// Keep repeated attacks and runs that would be turned into one chord.
// Within 40 ms, different keys can be aligned as a played chord.
export function quantizeNotes(
  notes: Note[],
  total: number,
  grid: number,
  bpm: number,
  span: Span = { offset: 0, length: total },
  recording = false,
  drum = false,
) {
  const groups = new Map<number, { first: number; last: number; pitches: Set<number>; repeat: boolean }>()
  const times = notes.map(([x]) => localStep(x, span, total))
  const targets = times.slice()
  // Even at 200 BPM, adjacent 32nd notes must remain separate.
  const tolerance = Math.min((40 * bpm) / 15000, grid * 0.49)
  // Group before snapping. A chord can straddle the midpoint of two steps.
  if (!drum) {
    const order = times.map((_, i) => i).sort((a, b) => times[a] - times[b])
    for (let i = 0; i < order.length;) {
      const first = times[order[i]]
      let end = i + 1
      while (end < order.length && times[order[end]] - first <= tolerance) end++
      const middle = (first + times[order[end - 1]]) / 2
      while (i < end) targets[order[i++]] = middle
    }
  }
  const snapped = notes.map(([, pitch], i) => {
    const time = times[i]
    const at = snapInClip(targets[i], span.offset, span.length, total, grid)
    let group = groups.get(at)
    if (!group) {
      group = { first: time, last: time, pitches: new Set(), repeat: false }
      groups.set(at, group)
    }
    group.repeat ||= group.pitches.has(pitch)
    group.pitches.add(pitch)
    group.first = Math.min(group.first, time)
    group.last = Math.max(group.last, time)
    return at
  })
  let kept = 0
  const result = notes.map((note, i): Note => {
    const [, pitch, len, power] = note
    const at = snapped[i]
    const group = groups.get(at)!
    if (group.repeat || (!drum && group.last - group.first > tolerance)) {
      kept++
      return note
    }
    const duration = recording && !drum ? Math.max(grid, snap(len, grid)) : len
    return [
      at,
      pitch,
      Math.max(0.01, Math.min(total - at, span.length - localStep(at, span, total), duration)),
      power ?? 1,
    ]
  })
  return { notes: result, kept }
}

export function recordingBars(barBeats: number) {
  // Keep the existing NAJ1 limit of 32 beats and the editor's eight bar view.
  return Math.min(8, Math.floor(32 / barBeats))
}

export class Take {
  private held = new Map<number, { n: number; at: number; power: number; midi: boolean; shift: number }>()
  notes: Note[] = []
  full = false
  limited = false
  private earlyStart?: number
  private lastMidi?: { time: number; at: number }
  constructor(
    readonly span: Span,
    readonly total: number,
    readonly previous: Note[],
    readonly shift: number,
    readonly drum: boolean,
  ) {}

  down(n: number, power: number, time: number, midi: boolean) {
    let shift = midi ? this.shift : 0
    let at = time - shift
    if (!Number.isFinite(at) || Math.max(time, at) < -0.5 || at >= this.span.length - 0.01) return false
    // Preserve rapid strikes that would all be pulled before the downbeat.
    // Resume the requested advance as soon as it won't reorder those strikes.
    if (midi && shift > 0) {
      if (at < 0) {
        this.earlyStart ??= Math.max(0, time)
        at = Math.max(0, time - this.earlyStart)
      }
      if (this.lastMidi && at <= this.lastMidi.at)
        at = this.lastMidi.at + bound(time - this.lastMidi.time, 0, 0.01)
      if (at >= this.span.length - 0.01) return false
      this.lastMidi = { time, at }
      if (at > time - shift) {
        this.limited = true
        shift = Math.max(0, time - at)
      }
    }
    this.held.set(n + (midi ? 128 : 0), { n, at: Math.max(0, at), power, midi, shift })
    return true
  }
  up(n: number, time: number, midi: boolean) {
    const key = n + (midi ? 128 : 0)
    const hit = this.held.get(key)
    if (!hit) return false
    this.held.delete(key)
    // An event delayed by a negative MIDI correction can already be in the
    // recorded region. Stopping during the actual count-in still cancels it.
    if (time - hit.shift < 0) {
      if (midi && this.limited && ![...this.held.values()].some((v) => v.midi)) {
        this.earlyStart = undefined
        this.lastMidi = undefined
        this.limited = false
      }
      return true
    }
    if (this.notes.length + this.previous.length >= 512) {
      this.full = true
      return true
    }
    const pos = (this.span.offset + hit.at) % this.total
    const length = this.drum ? 1 : Math.max(0.12, time - hit.shift - hit.at)
    this.notes.push([
      pos,
      n,
      Math.max(0.01, Math.min(length, this.total - pos, this.span.length - hit.at)),
      hit.power,
    ])
    return true
  }
  finish(time: number) {
    for (const { n, midi } of this.held.values()) this.up(n, time, midi)
    if (time < 0) this.notes.length = 0
  }
}
