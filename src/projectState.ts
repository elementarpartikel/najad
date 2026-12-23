import type { Song, Sound, Track, Cycle } from './music'

// Optional @start:frames is a view of one recording, not another asset.
export const drumFile = (id: string) => id.split('@', 1)[0]
// A kit can hold a recording even after the source track has been deleted.
export function soundFiles(sound: Sound) {
  const files: string[] = []
  if (sound.file) files.push(sound.file)
  if (sound.sampler) files.push(sound.sampler.file)
  for (const id of sound.drums ?? []) if (id.startsWith('user-')) files.push(drumFile(id))
  return files
}

// Keep only the assets referenced by this snapshot. Older snapshots own their own references.
export function compact(p: Song): Song {
  if (!p.assets || !Object.keys(p.assets).length) return p
  const files = new Set<string>()
  for (const track of p.tracks)
    for (const { sound } of track.clips) for (const id of soundFiles(sound)) files.add(id)
  const entries = Object.entries(p.assets)
  if (entries.every(([id]) => files.has(id))) return p
  return { ...p, assets: Object.fromEntries(entries.filter(([id]) => files.has(id))) }
}

// Reapply the minimum after floating-point shifts, including when a region is moved to zero.
export function fitCycle({ start, end }: Cycle): Cycle {
  const left = Math.min(99999.75, Math.max(0, start))
  return { start: left, end: Math.min(100000, Math.max(left + 0.25, end)) }
}

export function projectState(song: Song) {
  return { song, past: [] as Song[], future: [] as Song[], key: '', at: 0 }
}
type State = ReturnType<typeof projectState>
type Edit =
  | { type: 'open'; song: Song }
  | { type: 'commit'; song: Song; key: string; at: number }
  | { type: 'undo' | 'redo' }

export function withTrack(song: Song, id: string, change: Partial<Track>) {
  return {
    ...song,
    tracks: song.tracks.map((track) => {
      if (track.id !== id) return track
      const next = { ...track, ...change }
      if (change.effects && track.automation) {
        next.automation = { ...track.automation }
        for (const effect of track.effects ?? [])
          if (!change.effects.some((e) => e.type === effect.type)) delete next.automation[effect.type]
      }
      return next
    }),
  }
}
export function pruneGroups(song: Song) {
  if (!song.groups?.length) return song
  const ids = new Set(song.tracks.map((t) => t.id))
  const groups = song.groups
    .map((g) => ({ ...g, tracks: g.tracks.filter((id) => ids.has(id)) }))
    .filter((g) => g.tracks.length > 1)
  return { ...song, groups }
}
export function projectReducer(state: State, action: Edit): State {
  const { song, past, future } = state
  if (action.type === 'open') return projectState(action.song)
  if (action.type === 'commit') {
    if (action.song === song) return state
    const { at, key } = action
    // Curve arrows get a unique key per press. The first repeat can be delayed by the OS.
    const merge = key && key === state.key && (key.startsWith('curveArrow:') || at - state.at <= 500)
    return {
      song: compact(action.song.tracks.length < song.tracks.length ? pruneGroups(action.song) : action.song),
      past: merge ? past : [...past.slice(-39), song],
      future: [],
      key,
      at,
    }
  }
  const back = action.type === 'undo'
  const next = (back ? past : future).at(-1)
  if (!next) return state
  return {
    song: next,
    past: back ? past.slice(0, -1) : [...past, song],
    future: back ? [...future, song] : future.slice(0, -1),
    key: '',
    at: 0,
  }
}

export function copyTrack(t: Track): Track {
  const copy = {
    ...t,
    instrument: t.instrument && structuredClone(t.instrument),
    ...(t.automation && { automation: structuredClone(t.automation) }),
    clips: t.clips.map((c) => ({ ...c })),
  }
  copy.id = crypto.randomUUID()
  copy.name = t.name.slice(0, 42) + ' · kopia'
  const groups = new Map<string, string>()
  for (const c of copy.clips) {
    c.id = crypto.randomUUID()
    if (c.comp) {
      if (!groups.has(c.comp)) groups.set(c.comp, crypto.randomUUID())
      c.comp = groups.get(c.comp)
    }
  }
  return copy
}
