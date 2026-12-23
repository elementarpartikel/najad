import { type Song, type Clip, track, uid } from './music'
import { sliceMix } from './clipMix'
import { maxClips } from './projectLimits'

export type Take = {
  clip: Clip
  trackId: string
  label: string
  seconds: number
}
export type TakePart = { source: Take; from: number; to: number }

export function takeOptions(p: Song): Take[] {
  return p.tracks.flatMap((t, i) =>
    t.clips.flatMap((clip, j) => {
      const file = clip.sound.file
      if (!file || clip.sound.beats || !Object.hasOwn(p.assets, file)) return []
      const seconds = (clip.len * 60) / p.bpm
      return [
        {
          clip,
          trackId: t.id,
          label: i + 1 + '.' + (j + 1) + ' · ' + t.name + ' · ' + clip.sound.name,
          seconds,
        },
      ]
    }),
  )
}

export function secondTake(options: Take[], first: Take) {
  const aligned = options.filter((s) => s !== first && Math.abs(first.clip.start - s.clip.start) < 1e-7)
  return (
    aligned.filter((s) => s.clip.sound.category === 'Tagning').at(-1) ??
    aligned[0] ??
    options.find((s) => s !== first)
  )
}

export function validPart({ source, from, to }: TakePart) {
  return from >= 0 && to <= source.seconds && to - from >= Math.min(source.seconds, 0.001) - 1e-10
}

// Times in the editor are seconds from the visible start of each take.
// Reuse the original sound and asset. Only the new clip owns its cut and mix.
export function assembleTakes(parts: TakePart[], bpm: number, overlap: number) {
  if (!parts.length) throw Error('Välj en del av en tagning först.')
  if (parts.length > maxClips) throw Error('Ett spår rymmer högst 2 000 delar.')
  if (!(overlap >= 0 && overlap <= 0.25)) throw Error('Välj högst 250 ms övertoning.')
  const start = parts[0].source.clip.start
  const comp = uid()
  let cursor = start
  let joined = 0
  const clips: Clip[] = []
  for (const part of parts) {
    if (!validPart(part)) throw Error('Markera minst en millisekund inom tagningen.')
    const { source, from, to } = part
    const c = source.clip
    const offset = (from * bpm) / 60
    const len = to === source.seconds ? c.len - offset : ((to - from) * bpm) / 60
    if (len < 0.000001 || c.offset + offset > 100000)
      throw Error('Avsnittet ligger utanför tillåtet intervall.')
    const mix = sliceMix(c, offset, len, bpm)
    const previous = clips.at(-1)
    const next: Clip = {
      id: uid(),
      comp,
      sound: c.sound,
      start: cursor,
      offset: c.offset + offset,
      len,
      ...(mix && { mix }),
    }
    if (previous && overlap) {
      // Neither join may extend beyond the midpoint of a very short part.
      const duration = Math.min(overlap, (Math.min(previous.len, len) * 30) / bpm)
      next.start -= (duration * bpm) / 60
      joined += duration
      previous.mix = { db: 0, fadeIn: 0, ...previous.mix, fadeOut: duration }
      delete previous.mix.right
      next.mix = { db: 0, fadeOut: 0, ...next.mix, fadeIn: duration }
      delete next.mix.left
    }
    cursor = next.start + len
    if (!(cursor < 100000)) throw Error('Det nya spåret måste sluta före 100 000 slag.')
    clips.push(next)
  }
  return {
    result: track(clips[0].sound.kind, clips, 'Valda tagningar'),
    sources: [...new Set(parts.map((part) => part.source.trackId))],
    seconds: ((cursor - start) * 60) / bpm,
    joined,
  }
}
