import type { Song, Track } from './music'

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
function pruneGroups(song: Song) {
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
    const merge = key && key === state.key && at - state.at <= 500
    return {
      song: action.song.tracks.length < song.tracks.length ? pruneGroups(action.song) : action.song,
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
