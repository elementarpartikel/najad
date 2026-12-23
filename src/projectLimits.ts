import { validMix } from './clipMix'
import { type Clip, names, type Song, type Sound, targets } from './music'
import { compact, fitCycle } from './projectState'
import { valueAt } from './curves'
import { isSynthPatch, synthVoice } from './synth'
import { isN5Patch } from './n5'

export class IncompatibleProject extends Error {}
export const maxAudio = 256 * 1024 * 1024
export const maxTracks = 128
export const maxClips = 2000

// A pre-synth editor can keep the marker but omit the patch on a local
// edit. A notice belongs to the read result, never to the saved schema.
const recovered = new WeakSet<Song>()
export function missingPatchNotice(song: Song) {
  return recovered.has(song)
    ? 'Klangdata saknas i ett eller flera syntklipp. De spelas med en klassisk klang. Noterna finns kvar. Originalklangen kan finnas i en tidigare version eller projektfil.'
    : ''
}
function synthClip(s: Sound) {
  return (
    s.voice === synthVoice &&
    Number.isInteger(s.kind) &&
    s.kind > 0 &&
    s.kind < names.length &&
    Array.isArray(s.notes) &&
    s.file === undefined &&
    s.sampler === undefined
  )
}

// The voice marker also prevents older archive readers from silently playing a default instrument.
export function checkSynthSound(s: Sound) {
  if (s.voice !== synthVoice && s.synth === undefined) return
  if (!synthClip(s) || !isSynthPatch(s.synth))
    throw new IncompatibleProject(
      'Projektet innehåller en ogiltig eller okänd syntklang. Kontrollera om det finns en uppdatering.',
    )
}

export function checkClipMix(c: Clip) {
  if (
    c.takeLead !== undefined &&
    (!c.sound.file ||
      c.sound.beats !== undefined ||
      !Number.isFinite(c.takeLead) ||
      c.takeLead < 0 ||
      c.takeLead > 0.25)
  )
    throw new IncompatibleProject('Klippets inspelningsförskjutning är ogiltig.')
  if (
    c.comp !== undefined &&
    (!c.sound.file ||
      c.sound.beats !== undefined ||
      typeof c.comp !== 'string' ||
      !c.comp.length ||
      c.comp.length > 128)
  )
    throw new IncompatibleProject('Klippets tagning är ogiltig. Kontrollera projektfilen.')
  if (c.mix !== undefined && (!c.sound.file || !validMix(c.mix)))
    throw new IncompatibleProject('Klippets nivå eller toningar är ogiltiga. Kontrollera projektfilen.')
}
export function checkClip(c: Clip) {
  checkClipMix(c)
  checkSynthSound(c.sound)
}

function checkBusLevels(levels: Song['returns']) {
  if (levels === undefined) return
  const valid = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1
  if (
    !levels ||
    typeof levels !== 'object' ||
    Array.isArray(levels) ||
    !Object.hasOwn(levels, 'room') ||
    !Object.hasOwn(levels, 'echo') ||
    Object.keys(levels).length !== 2 ||
    !valid(levels.room) ||
    !valid(levels.echo)
  )
    throw new IncompatibleProject(
      'Nivåerna för gemensam rumsklang och eko är ogiltiga. Kontrollera projektet.',
    )
}

export function checkTrackSettings(song: Song, repairLegacyCurves = false) {
  checkBusLevels(song.returns)
  for (const t of song.tracks) {
    checkBusLevels(t.sends)
    checkCurveLimits(t.automation, repairLegacyCurves)
    if (
      t.instrumentLevel !== undefined &&
      (!Number.isFinite(t.instrumentLevel) || t.instrumentLevel < 0 || t.instrumentLevel > 1)
    )
      throw new IncompatibleProject('Projektet innehåller en ogiltig instrumentvolym.')
    if (t.instrument !== undefined && !isN5Patch(t.instrument))
      throw new IncompatibleProject(
        'Projektet innehåller ett okänt spårinstrument eller en ogiltig klang. Kontrollera om det finns en uppdatering.',
      )
  }
}

// 0.23.0–1 preserve unknown track fields when switching back to clip sounds.
// Ignore a valid leftover monitor default, without mutating the saved snapshot.
export function readTrackSettings(song: Song, repairLegacyCurves = false) {
  checkTrackSettings(song, repairLegacyCurves)
  if (!song.tracks.some((t) => t.instrument === undefined && t.instrumentLevel !== undefined))
    return song.tracks
  return song.tracks.map((t) => {
    if (t.instrument !== undefined || t.instrumentLevel === undefined) return t
    const copy = { ...t }
    delete copy.instrumentLevel
    return copy
  })
}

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
  const restored = readTrackSettings(song, true)
  if (restored !== song.tracks) song = { ...song, tracks: restored }
  const c = song.cycle
  if (c && c.start >= 0 && c.start <= 99999.75 && c.end < c.start + 0.25 && c.end >= c.start + 0.25 - 1e-9)
    song = { ...song, cycle: fitCycle(c) }
  let changed = false
  let missing = false
  const tracks = song.tracks.map((t) => {
    let clips = t.clips
    for (let i = 0; i < t.clips.length; i++) {
      const c = t.clips[i]
      checkClipMix(c)
      const sound = c.sound
      if (sound.voice === synthVoice && sound.synth === undefined && synthClip(sound)) {
        if (clips === t.clips) clips = t.clips.slice()
        const ordinary = { ...sound }
        delete ordinary.voice
        delete ordinary.synth
        clips[i] = { ...c, sound: ordinary }
      } else checkSynthSound(sound)
    }
    if (clips !== t.clips) {
      t = { ...t, clips }
      missing = true
      changed = true
    }
    if (!t.automation) return t
    let automation = t.automation
    for (const key of Object.keys(automation) as (keyof typeof automation)[]) {
      const curve = automation[key]
      if (!curve || curve.points.at(-1)![0] <= 100000) continue
      const points = curve.points
      const inside = points.filter(([x]) => x <= 100000)
      if (inside.at(-1)?.[0] !== 100000)
        inside.push([100000, Math.max(0, Math.min(1, valueAt(points, 100000)))])
      automation = { ...automation, [key]: { ...curve, points: inside } }
      changed = true
    }
    return automation === t.automation ? t : { ...t, automation }
  })
  const result = changed ? { ...song, tracks } : song
  if (missing) recovered.add(result)
  return result
}

export function checkCurveLimits(automation: Song['tracks'][number]['automation'], repairLegacy = false) {
  if (automation === undefined) return
  if (!automation || typeof automation !== 'object' || Array.isArray(automation))
    throw new IncompatibleProject('Projektets automation är ogiltig.')
  for (const [name, curve] of Object.entries(automation)) {
    if (!targets.some((target) => name === target))
      throw new IncompatibleProject(
        'Projektet innehåller okänd automation. Kontrollera om det finns en uppdatering.',
      )
    if (
      !curve ||
      typeof curve !== 'object' ||
      Array.isArray(curve) ||
      (curve.disabled !== undefined && typeof curve.disabled !== 'boolean') ||
      (name === 'Filterfrekvens' && Object.keys(curve).some((k) => k !== 'points' && k !== 'disabled')) ||
      !Array.isArray(curve.points) ||
      !curve.points.length ||
      curve.points.length > 4096
    )
      throw new IncompatibleProject('En automationskurva måste ha mellan 1 och 4 096 giltiga punkter.')
    // Only earlier targets could have been shifted too far by old arrangements.
    const maxBeat = repairLegacy && name !== 'Filterfrekvens' ? Infinity : 100000
    let last = -1
    for (const point of curve.points) {
      if (!Array.isArray(point) || point.length !== 2)
        throw new IncompatibleProject('En automationspunkt måste ha tid och värde.')
      const [x, y] = point
      if (!Number.isFinite(x) || x < 0 || x > maxBeat || x <= last || !Number.isFinite(y) || y < 0 || y > 1)
        throw new IncompatibleProject(
          'Kontrollera automationspunkterna. De måste ligga i ordning inom 100 000 slag och ha värden mellan 0 och 1.',
        )
      last = x
    }
  }
}

// Old local projects may shrink in several edits. Never apply this exception to imports or exports.
export function checkLimits(p: Song, previous?: Song) {
  if (p.tracks.length > Math.max(maxTracks, previous?.tracks.length ?? 0))
    throw new IncompatibleProject('Gränsen är 128 spår med högst 2 000 klipp per spår.')
  checkTrackSettings(p)
  if (p.cycle && !(p.cycle.start >= 0 && p.cycle.end >= p.cycle.start + 0.25 && p.cycle.end <= 100000))
    throw new IncompatibleProject('Loopområdet måste vara minst ett kvarts slag och sluta inom 100 000 slag.')
  for (const t of p.tracks) {
    if (
      t.clips.length > maxClips &&
      t.clips.length > (previous?.tracks.find((old) => old.id === t.id)?.clips.length ?? 0)
    )
      throw new IncompatibleProject('Varje spår får innehålla högst 2 000 klipp.')
    for (const c of t.clips) {
      checkClip(c)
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
