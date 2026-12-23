import type { Curve, Point } from './music'
import { valueAt } from './curves.ts'
import { filterPosition } from './filterScale.ts'

// The editor clock counts sixteenths. Store absolute beats, like mixer curves.
// Keep at most one change per 1/32 beat, including the last value of a fast drag.
export class FilterTake {
  private changes: Point[] = []
  readonly start: number
  readonly steps: number
  constructor(start: number, steps: number) {
    this.start = start
    this.steps = steps
  }

  move(step: number, hz: number) {
    if (!(step >= 0 && step < this.steps)) return false
    const time = step / 4
    const value = filterPosition(hz)
    const last = this.changes.at(-1)
    if (
      last &&
      (Math.floor(time * 32) <= Math.floor(last[0] * 32) || this.start + time <= this.start + last[0])
    )
      last[1] = value
    else if (!last || value !== last[1]) this.changes.push([time, value])
    return true
  }

  finish(step: number, previous: Curve | undefined, base: number): Curve | undefined {
    if (!this.changes.length) return
    const end = this.start + Math.min(this.steps, Math.max(step, this.changes.at(-1)![0] * 4)) / 4
    if (end > 100000) throw Error('Filterrörelsen passerar låtens gräns på 100 000 slag.')
    const old = previous?.points ?? []
    const before = (x: number) => (old.length ? valueAt(old, x) : filterPosition(base))
    const first = this.start + this.changes[0][0]
    const points = old.filter(([x]) => x < first)
    // Keep the old slope right up to the punch-in. Don't interpolate across
    // pauses between gestures. A section boundary belongs to its next part.
    const lead = Math.max(0, first - 0.0001)
    if (first > 0 && (points.at(-1)?.[0] ?? -1) < lead) points.push([lead, before(lead)])
    for (const [time, value] of this.changes) {
      const x = this.start + time
      const prior = points.at(-1)
      if (prior && prior[0] >= first && x - prior[0] > 0.25) points.push([x - 0.0001, prior[1]])
      points.push([x, value])
    }
    const last = points.at(-1)!
    if (end - 0.0001 > last[0]) points.push([end - 0.0001, last[1]])
    const next = old.filter(([x]) => x >= end && x > last[0])
    const resume = end > last[0] ? end : end + 0.0001
    if (resume <= 100000 && (!next.length || resume < next[0][0])) points.push([resume, before(resume)])
    if (points.length + next.length > 4096)
      throw Error('Filterkurvan rymmer 4 096 punkter. Korta tagningen eller ta bort punkter.')
    return { points: points.concat(next) }
  }
}
