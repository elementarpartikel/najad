import type { Curve, Point } from './music'

export function valueAt(points: Point[], x: number) {
  if (x <= points[0][0]) return points[0][1]
  for (let i = 1; i < points.length; i++) {
    const [right, y] = points[i]
    // A cut often lands exactly on a point. Interpolation there can turn
    // an exact zero into a small negative level, invalidating the edit.
    if (x === right) return y
    if (x < right) {
      const [left, v] = points[i - 1]
      const level = v + ((y - v) * (x - left)) / (right - left)
      return Math.max(Math.min(v, y), Math.min(Math.max(v, y), level))
    }
  }
  return points[points.length - 1][1]
}
export type Segment = { from: number; to: number; when: number; beat: number }
export function automate(
  param: AudioParam,
  curve: Curve | undefined,
  part: Segment,
  map: (v: number) => number = (v) => v,
) {
  if (!curve?.points.length || curve.disabled) return
  const { from, to, when, beat } = part
  const points = curve.points
  param.setValueAtTime(map(valueAt(points, from)), when)
  for (const [x, y] of points) {
    if (x <= from) continue
    const target = Math.min(x, to)
    param.linearRampToValueAtTime(map(x > to ? valueAt(points, to) : y), when + (target - from) * beat)
    if (x >= to) break
  }
}
