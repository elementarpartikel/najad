import type { Song } from './music'
import { compact, fitCycle } from './projectState'
import { valueAt } from './curves'

export class IncompatibleProject extends Error {}
export const maxAudio = 256 * 1024 * 1024
export const maxTracks = 128
export const maxClips = 2000

export function safeName(title: string) {
  return title.replace(/[^\p{L}\p{N} _.-]/gu, '_').replace(/^[. ]+|[. ]+$/g, '') || 'Najad'
}

export function audioBytes(song: Song) {
  return Object.values(compact(song).assets).reduce((sum, b) => sum + b.size, 0)
}
export function needsRecovery(song: Song) {
  return (
    song.tracks.length > maxTracks ||
    song.tracks.some((t) => t.clips.length > maxClips) ||
    audioBytes(song) > maxAudio
  )
}

// Older arrangements could shift automation beyond the playable timeline.
// Interpolate its endpoint on local load only. Imports still require valid curves.
export function normalizeStored(song: Song) {
  const c = song.cycle
  if (c && c.start >= 0 && c.start <= 99999.75 && c.end < c.start + 0.25 && c.end >= c.start + 0.25 - 1e-9)
    song = { ...song, cycle: fitCycle(c) }
  let changed = false
  const tracks = song.tracks.map((t) => {
    if (!t.automation) return t
    let automation = t.automation
    for (const key of Object.keys(automation) as (keyof typeof automation)[]) {
      const curve = automation[key]
      const points = curve?.points
      if (
        !curve ||
        !points?.length ||
        points.at(-1)![0] <= 100000 ||
        !points.every(
          ([x, y], i) =>
            Number.isFinite(x) &&
            Number.isFinite(y) &&
            x >= 0 &&
            y >= 0 &&
            y <= 1 &&
            (!i || x > points[i - 1][0]),
        )
      )
        continue
      const inside = points.filter(([x]) => x <= 100000)
      if (inside.at(-1)?.[0] !== 100000)
        inside.push([100000, Math.max(0, Math.min(1, valueAt(points, 100000)))])
      automation = { ...automation, [key]: { ...curve, points: inside } }
      changed = true
    }
    return automation === t.automation ? t : { ...t, automation }
  })
  return changed ? { ...song, tracks } : song
}

export function checkCurveLimits(automation: Song['tracks'][number]['automation']) {
  for (const curve of Object.values(automation ?? {})) {
    if (
      !curve.points.length ||
      curve.points.length > 4096 ||
      curve.points.some(
        ([x, y], i) => !(x >= 0 && x <= 100000 && y >= 0 && y <= 1) || (i > 0 && x <= curve.points[i - 1][0]),
      )
    )
      throw new IncompatibleProject(
        'Kontrollera automationspunkterna. De måste ligga i ordning inom 100 000 slag.',
      )
  }
}

// Old local projects may shrink in several edits. Never apply this exception to imports or exports.
export function checkLimits(p: Song, previous?: Song) {
  if (p.tracks.length > Math.max(maxTracks, previous?.tracks.length ?? 0))
    throw new IncompatibleProject('Gränsen är 128 spår med högst 2 000 klipp per spår.')
  if (p.cycle && !(p.cycle.start >= 0 && p.cycle.end >= p.cycle.start + 0.25 && p.cycle.end <= 100000))
    throw new IncompatibleProject('Loopområdet måste vara minst ett kvarts slag och sluta inom 100 000 slag.')
  for (const t of p.tracks) {
    if (
      t.clips.length > maxClips &&
      t.clips.length > (previous?.tracks.find((old) => old.id === t.id)?.clips.length ?? 0)
    )
      throw new IncompatibleProject('Varje spår får innehålla högst 2 000 klipp.')
    checkCurveLimits(t.automation)
    for (const c of t.clips) {
      if (!(c.start >= 0 && c.len >= 0.000001 && c.start + c.len < 100000))
        throw new IncompatibleProject('Projektet måste vara kortare än 100 000 slag.')
      if (!(c.offset >= 0 && c.offset <= 100000))
        throw new IncompatibleProject('Klippets förskjutning måste ligga inom 100 000 slag.')
    }
  }
  const bytes = audioBytes(p)
  if (bytes > maxAudio && (!previous || bytes > audioBytes(previous)))
    throw new IncompatibleProject('Egna ljud får tillsammans vara högst 256 MiB per projekt.')
}
