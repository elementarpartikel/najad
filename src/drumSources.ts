import type { Song } from './music'
import { drumFile } from './projectState'

const rate = 44100
const maxFrames = 55125
// Wave in older versions rounded each endpoint outwards.
const sourceLimit = maxFrames + 2
export function drumSource(id: string) {
  const file = drumFile(id)
  if (file === id) return { file, start: 0, frames: maxFrames }
  const match = /^@(\d{1,5}):(\d{1,5})$/.exec(id.slice(file.length))
  const start = Number(match?.[1]),
    frames = Number(match?.[2])
  if (!(start >= 0 && frames >= 1 && frames <= maxFrames && start + frames <= sourceLimit))
    throw Error('Ogiltigt utsnitt för trumljud')
  return { file, start, frames }
}

// Keep the names of recordings ahead of sampler and kit fallback labels.
// Recovery downloads the complete file, the row selector uses clip views.
export function personalNames(song: Song, pads: string[], recovery = false) {
  const files = new Map<string, string>()
  const fallback = new Map<string, string>()
  for (const t of song.tracks)
    for (const c of t.clips) {
      const s = c.sound
      if (s.file && Object.hasOwn(song.assets, s.file) && s.seconds) {
        const total = Math.round(s.seconds * rate)
        if (recovery) files.set(s.file, s.name)
        else if (total <= sourceLimit) {
          const start = Math.round(((c.offset * 60) / song.bpm) * rate)
          const frames = Math.min(total - start, Math.round(((c.len * 60) / song.bpm) * rate))
          if (frames > 0) {
            const key =
              !start && frames === total ? s.file : s.file + '@' + start + ':' + Math.min(frames, maxFrames)
            files.set(key, s.name + (key === s.file ? '' : ' · utsnitt'))
          }
        }
      }
      if (s.sampler && (recovery || song.assets[s.sampler.file]?.size <= 44 + sourceLimit * 2))
        fallback.set(s.sampler.file, s.sampler.name)
      s.drums?.forEach((id, i) => {
        if (!id.startsWith('user-')) return
        const file = drumFile(id)
        const key = recovery ? file : id
        if (Object.hasOwn(song.assets, file) && !fallback.has(key))
          fallback.set(key, s.name + ' · ' + pads[i])
      })
    }
  for (const [id, name] of fallback) if (!files.has(id)) files.set(id, name)
  const used = new Set<string>()
  const counts = new Map<string, number>()
  for (const [id, name] of files) {
    let n = counts.get(name) ?? 0
    let label = name
    while (used.has(label)) label = name + ' (' + (++n + 1) + ')'
    counts.set(name, n)
    used.add(label)
    files.set(id, label)
  }
  return files
}
