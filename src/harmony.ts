import { barLength, bound, roots, transpose, type Clip, type Song } from './music'
import { legacySpeed, loopKey, loopLabel, loopShift, projectKey } from './loopKey'
import { intervals } from './patternTitle'
import profiles from './harmonyData.json'

export type HarmonyChord = { name: string; notes: number[] }
export type HarmonyBar = { best?: HarmonyChord; alternative?: HarmonyChord; uncertain: boolean }

const library: Record<string, number[][]> = profiles
const epsilon = 1e-7

export function harmonySource(p: Song, c: Clip): 'audio' | 'notes' | undefined {
  const s = c.sound
  // A sampler's root key controls playback speed, not the pitch of its recording.
  if (s.kind === 0 || s.sampler || !s.beats || s.beats < 1 || !(c.len > 0)) return
  if (!s.file) return s.notes?.length ? 'notes' : undefined
  if (Object.hasOwn(p.assets, s.file) || !loopKey(s) || legacySpeed(s, p.bpm)) return
  if (Object.hasOwn(library, s.file) && library[s.file].length === s.beats) return 'audio'
}

// Chroma and bass use the same scale. Only the relative weights in one bar
// matter. A held note crossing a trim or a bar line contributes on both sides.
function evidence(p: Song, c: Clip, start: number, length: number) {
  const s = c.sound
  const cycle = s.beats!
  const tones = Array<number>(12).fill(0)
  const bass = Array<number>(12).fill(0)
  const attacks = new Map<number, number>()
  const shift = s.file ? loopShift(s, p) : transpose(p)
  for (let from = (c.offset + start) % cycle; from + length > epsilon; from -= cycle) {
    // Each pass is an intersection of the selected bar with one loop cycle.
    const left = Math.max(0, from)
    const right = Math.min(cycle, from + length)
    if (s.file) {
      const rows = library[s.file]
      for (let beat = Math.floor(left); beat < right; beat++) {
        const overlap = Math.min(beat + 1, right) - Math.max(beat, left)
        for (let i = 0; i < 12; i++) {
          const pc = (i + shift + 12) % 12
          tones[pc] += rows[beat][i] * overlap
          bass[pc] += rows[beat][i + 12] * overlap
        }
      }
    } else {
      for (const [step, pitch, duration, velocity = 1] of s.notes!) {
        const onset = Math.max(left, step / 4)
        const overlap = Math.min(right, (step + duration) / 4) - onset
        if (overlap < epsilon || !velocity) continue
        const midi = bound(pitch + shift, 0, 127)
        const pc = midi % 12
        tones[pc] += overlap * velocity
        if (midi < 54) bass[pc] += overlap * velocity
        const at = onset - from
        attacks.set(at, (attacks.get(at) ?? 0) | (1 << pc))
      }
    }
  }
  return { tones, bass, attacks }
}

export function voicing(root: number, quality: string): HarmonyChord {
  const base = (root === 11 ? 36 : 48) + root
  return { name: roots[root] + quality, notes: intervals[quality].map((n) => base + n) }
}

// Exact written chords may include a diminished fifth or a seventh. Require
// the actual pitches, never the name of the clip. An arpeggio or a melody
// with the same notes is a useful suggestion but less conclusive.
const shapes = roots.flatMap((_, root) =>
  Object.entries(intervals).map(([quality, steps]) => ({
    root,
    quality,
    mask: steps.reduce((bits, n) => bits | (1 << ((root + n) % 12)), 0),
  })),
)

function interpret(
  { tones, bass, attacks }: ReturnType<typeof evidence>,
  key: string | undefined,
  audio: boolean,
  length: number,
): HarmonyBar {
  const total = tones.reduce((sum, n) => sum + n, 0)
  const floor = total * 0.055
  const strong = tones.filter((n) => n > floor).length
  if (strong < 2) return { uncertain: true }
  if (!audio && (strong === 3 || strong === 4)) {
    const mask = tones.reduce((bits, value, i) => (value > floor ? bits | (1 << i) : bits), 0)
    const exact = shapes.find((s) => s.mask === mask)
    if (exact) {
      const together = [...attacks.values()].some((bits) => (bits & mask) === mask)
      const other = tones.reduce((sum, n, i) => sum + (mask & (1 << i) ? 0 : n), 0)
      const shape = intervals[exact.quality]
      const triad = shape[2] === 6 ? 'dim' : shape[1] === 3 ? 'm' : ''
      return {
        best: voicing(exact.root, exact.quality),
        alternative: strong === 4 ? voicing(exact.root, triad) : undefined,
        uncertain: !together || other > total * 0.03 || total < 0.5,
      }
    }
  }
  const minor = key?.endsWith('m')
  const tonic = key ? roots.indexOf(key.replace(/m$/, '')) : 0
  const scale = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]
  const candidates = []
  for (let degree = 0; degree < 12; degree++) {
    const root = (tonic + degree) % 12
    for (const quality of ['', 'm']) {
      const shape = intervals[quality]
      const weights = shape.map((n) => tones[(root + n) % 12])
      // Even if half of the energy is C, C + C♯ alone supports neither C nor Cm.
      if (weights.filter((value) => value > floor).length < 2) continue
      const support = Math.min(...weights) / total
      const coverage = (weights[0] + weights[1] + weights[2]) / total
      // Make the key a tie-breaker, including the major dominant in minor.
      const inKey =
        key &&
        (shape.every((n) => scale.includes((degree + n) % 12)) || (minor && degree === 7 && quality === ''))
      const score = coverage + (0.17 * bass[root]) / total + 0.3 * support + (inKey ? 0.045 : 0)
      candidates.push({ root, quality, coverage, score, support })
    }
  }
  candidates.sort((a, b) => b.score - a.score)
  const [first, second] = candidates
  if (!first || first.coverage < 0.5) return { uncertain: true }
  const { root, quality } = first
  const best = voicing(root, quality)
  const uncertain =
    !audio ||
    length < 1 ||
    first.score < 0.65 ||
    first.support < 0.055 ||
    first.score - (second?.score ?? 0) < 0.08
  let alternative: HarmonyChord | undefined
  // Include a seventh as a colour only if it is actually present in the loop.
  const seventh = quality === 'm' ? 'm7' : tones[(root + 11) % 12] > tones[(root + 10) % 12] ? 'maj7' : '7'
  if (first.support > 0.055 && tones[(root + intervals[seventh][3]) % 12] > total * 0.1)
    alternative = voicing(root, seventh)
  else if (
    second &&
    second.coverage >= 0.5 &&
    first.score - second.score < 0.22 &&
    (first.root !== second.root || first.support < 0.055)
  )
    alternative = voicing(second.root, second.quality)
  return { best, alternative, uncertain }
}

export function harmonyPageSize(p: Song) {
  return Math.min(8, Math.floor(32 / barLength(p)))
}

// Unlike library beats, a recording's profile is in seconds. Reuse it for
// different grids without decoding the sound again or rounding bar boundaries.
export function recordedBar(
  rows: number[][],
  frameSeconds: number,
  startSeconds: number,
  durationSeconds: number,
  beats: number,
  key?: string,
): HarmonyBar {
  const tones = Array<number>(12).fill(0)
  const bass = Array<number>(12).fill(0)
  const left = startSeconds / frameSeconds
  const right = (startSeconds + durationSeconds) / frameSeconds
  let support = 0
  for (let i = Math.max(0, Math.floor(left)); i < Math.min(rows.length, right); i++) {
    const weight = Math.min(i + 1, right) - Math.max(i, left)
    if (weight <= epsilon || !rows[i].some((v) => v > 0)) continue
    support += weight * frameSeconds
    for (let n = 0; n < 12; n++) {
      tones[n] += rows[i][n] * weight
      bass[n] += rows[i][12 + n] * weight
    }
  }
  // A trace of the preceding chord is not evidence for an otherwise silent bar.
  if (support < 0.1 - epsilon) return { uncertain: true }
  const result = interpret({ tones, bass, attacks: new Map() }, key, true, beats)
  if (support < durationSeconds / 4) result.uncertain = true
  return result
}

// Ignore floating-point remnants too short to save as their own clip.
export function harmonyBarCount(p: Song, len: number) {
  return Math.max(1, Math.ceil((len - 0.000001) / barLength(p)))
}

export function analyzeHarmony(p: Song, c: Clip): HarmonyBar[] {
  const source = harmonySource(p, c)
  if (!source) return []
  const beats = barLength(p)
  const count = Math.min(harmonyPageSize(p), harmonyBarCount(p, c.len))
  // Written notes already follow the project. A pack's original key should
  // not give one set of patterns a different tie-breaker from another.
  const key = source === 'notes' ? projectKey(p) : loopLabel(c.sound, p)
  return Array.from({ length: count }, (_, i) => {
    const start = i * beats
    const length = Math.min(beats, c.len - start)
    // Only the library uses one profile row per beat. Recording frames
    // use seconds and are checked by recordedBar, even at slow tempos.
    if (source === 'audio' && length < 0.5) return { uncertain: true }
    return interpret(evidence(p, c, start, length), key, source === 'audio', length)
  })
}
