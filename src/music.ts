import samples from './samples.json'
import stats from './meta.json'
import { arrangements, clips, presets } from './bank'

export const meters = ['4/4', '3/4', '6/8', '2/4', '5/4'] as const
export const barLength = (p: Song) => (p.meter === '6/8' ? 3 : Number((p.meter ?? '4/4')[0]))
export const roots = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
export const keyNames = ['Ingen tonart', ...roots.map((n) => n + ' dur'), ...roots.map((n) => n + ' moll')]
export function transpose(p: Pick<Song, 'tonality'>) {
  const index = keyNames.indexOf(p.tonality ?? '')
  if (index <= 0) return 0
  return ((index - 1 + (index > 12 ? 3 : 0) + 6) % 12) - 6
}
export const noteName = (n: number) => roots[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1)
export type Cycle = { start: number; end: number }
export const effects = ['Reverb', 'Delay', 'EQ', 'Distortion', 'Kompressor', 'Chorus'] as const
export type Effect = {
  type: (typeof effects)[number]
  amount: number
  bypass: boolean
  a?: number
  b?: number
}
export type Note = [number, number, number, number?] // step, MIDI pitch or drum row, duration in sixteenths
export type Sample = {
  file: string
  name: string
  root: number
  loop: boolean
}
// Filterfrekvens uses the same beat axis, with 0..1 spanning 40..16000 Hz logarithmically.
export const targets = ['Volym', 'Panorering', ...effects, 'Filterfrekvens'] as const
export type Target = (typeof targets)[number]
export type Point = [number, number]
export type Curve = { points: Point[]; disabled?: boolean }
export type Curves = Partial<Record<Target, Curve>>
export type Sound = {
  synth?: import('./synth').SynthPatch
  sampler?: Sample
  name: string
  kind: number
  category: string
  file?: string
  seconds?: number
  bars?: number[]
  notes?: Note[]
  beats?: number
  voice?: string
  preset?: boolean
  tone?: number
  level?: number
  swing?: number
  drums?: string[]
  drumLevels?: number[]
  drumPan?: number[]
  pack?: string
  fx?: boolean
  key?: string
  // Absent on legacy audio loops. A number is always relative to the original recording.
  loopPitch?: 'auto' | number
  bpm?: number
}
export type ClipMix = {
  db: number
  fadeIn: number
  fadeOut: number
  left?: number
  right?: number
}
export type Clip = {
  id: string
  sound: Sound
  start: number
  offset: number
  len: number
  mix?: ClipMix
  comp?: string
  takeLead?: number
}
export type BusLevels = { room: number; echo: number }
export type Track = {
  instrument?: import('./n5').N5Patch
  instrumentLevel?: number
  sends?: BusLevels
  amp?: import('./amp').Amp
  id: string
  name: string
  kind: number
  volume: number
  mute: boolean
  solo: boolean
  pan: number
  automation?: Curves
  effects?: Effect[]
  clips: Clip[]
}
export const trackKind = (t: Track) => (t.instrument ? 3 : t.kind)
export const usesTrackInstrument = (s: Sound) => s.kind !== 0 && !s.sampler && !!s.notes && !!s.beats

export type Group = {
  id: string
  name: string
  tracks: string[]
  volume: number
  mute: boolean
  solo: boolean
}
export type Section = {
  id: string
  name: string
  color: number
  bars: number
  lyrics: string
  chords: string
}
export type Mastering = { profile: number; amount: number; normalize: boolean }
export type Song = {
  returns?: BusLevels
  sections?: Section[]
  notebook?: { lyrics: string; chords: string; notes: string }
  mastering?: Mastering
  groups?: Group[]
  version: 1
  title: string
  bpm: number
  meter?: (typeof meters)[number]
  tonality?: string
  autoLoops?: boolean
  cycle?: Cycle
  master: number
  tracks: Track[]
  assets: Record<string, Blob>
}

export const uid = () => crypto.randomUUID() as string
export const names = [
  'Trummor',
  'Bas',
  'Piano',
  'Synth',
  'Slagverk',
  'Mikrofon',
  'Ljud',
  'Gitarr',
  'Stråkar',
  'Blås',
  'Kör',
  'Slagverk',
]
export const colors = [
  '#b79bff',
  '#50dbbc',
  '#ffbf69',
  '#f589b9',
  '#74bafa',
  '#ff8a80',
  '#bddf78',
  '#efa46d',
  '#fc949c',
  '#7fcfed',
  '#e7a5fb',
  '#70e2cc',
]
export const drumKit = [
  'Hat Open Analog',
  'Hat Closed Electronic',
  'Clap Studio',
  'Snare Tight',
  'Kick Punchy',
]
export const pads = ['Öppen hi-hat', 'Hi-hat', 'Klappar', 'Virvel', 'Bastrumma']
export const keys = [72, 71, 69, 67, 65, 64, 62, 60, 59, 57, 55, 53, 52, 50, 48]
export const pitchNames = [
  'C5',
  'B4',
  'A4',
  'G4',
  'F4',
  'E4',
  'D4',
  'C4',
  'B3',
  'A3',
  'G3',
  'F3',
  'E3',
  'D3',
  'C3',
]
export function pattern(kind: number, variant: number): Note[] {
  const out: Note[] = []
  const put = (step: number, pitch: number, len = 1) => out.push([step, pitch, len])
  for (let b = 0; b < 2; b++) {
    const at = b * 16
    if (kind === 0) {
      const kick = [
        [0, 6, 8, 11],
        [0, 4, 8, 12],
        [0, 3, 7, 10, 14],
        [0, 8, 10],
      ][variant % 4]
      kick.forEach((x) => put(x + at, 4))
      ;[4, 12].forEach((x) => put(x + at, variant % 2 ? 2 : 3))
      for (let i = 0; i < 16; i += variant === 2 ? 1 : 2) put(at + i, i === 14 ? 0 : 1)
    } else if (kind === 1) {
      const root = [45, 41, 36, 43][(b + variant * 2) % 4]
      const rhythm = [
        [0, 3, 5, 8, 11, 14],
        [0, 4, 6, 10, 12],
        [0, 2, 7, 10, 14],
        [0, 6, 8, 12],
      ][variant % 4]
      rhythm.forEach((s, i) =>
        put(s + at, root + [0, 12, 0, 0, 7, 12][i], Math.max(0.5, (rhythm[i + 1] ?? 16) - s - 0.6)),
      )
    } else if (kind === 2) {
      const chords = [
        [57, 60, 64, 67],
        [53, 57, 60, 64],
        [55, 59, 60, 64],
        [55, 59, 62, 69],
      ]
      const chord = chords[(b + variant * 2) % 4]
      if (variant < 2) [0, 6, 10].forEach((s, i) => chord.forEach((n) => put(s + at, n, [5.2, 2.7, 4.8][i])))
      else [0, 1, 2, 3, 1, 2, 3, 2].forEach((x, i) => put(at + 2 * i, chord[x], 1.7))
    } else {
      const lines = [
        [72, 69, 67, 64, 62, 64],
        [64, 67, 72, 71, 67, 62],
        [60, 64, 67, 69, 67, 64],
        [62, 67, 64, 60, 57, 60],
      ]
      const rhythm = variant < 2 ? [0, 3, 5, 8, 10, 14] : [0, 2, 6, 8, 12, 14]
      rhythm.forEach((s, i) => put(at + s, lines[(variant + b) % 4][i], (rhythm[i + 1] ?? 16) - s - 0.4))
    }
  }
  return out
}
const generated = [
  'Pocket Beat|Neon Kick|Trap Kit|Lazy Sunday',
  'Velvet Bass|Deep Current|Bounce Bass|Sub Motion',
  'Soft Keys|Late Night|Piano Rain|Glass Keys',
  'Aurora|Skyline|Daydream|Afterglow',
].flatMap((set, kind) =>
  set.split('|').map((name, v): Sound => ({
    name,
    kind,
    category: names[kind],
    beats: 8,
    notes: pattern(kind, v),
  })),
)
const recorded = samples.map(([file, type]): Sound => {
  const tempo = Number(file.match(/(\d+) BPM/)?.[1])
  const meta = stats[file as keyof typeof stats]
  const kind =
    type === '808s'
      ? 1
      : type === 'Loops' && !file.startsWith('Percussion')
        ? 0
        : ['Foley', 'FX'].includes(type)
          ? 6
          : 4
  return {
    name: file.replace(/ \d+ BPM$/, ''),
    kind,
    file,
    category:
      type === 'Loops'
        ? names[kind]
        : type === 'Foley'
          ? 'Miljö'
          : type === 'FX'
            ? 'Effekter'
            : type === '808s'
              ? 'Bas'
              : 'Trumljud',
    seconds: meta.duration,
    bars: meta.bars,
    bpm: tempo || undefined,
    fx: type === 'FX' || undefined,
    beats: tempo ? Math.round((meta.duration * tempo) / 60) : undefined,
  }
})
const all = [...generated, ...recorded, ...arrangements, ...presets, ...clips]
export const find = (name: string) => all.find((s) => s.name === name)!
const first = [
  'Boom Bap',
  'Norrsken · Melodi',
  'Flygel',
  'Night Drive',
  'Velvet Bass',
  'Tabla · Gryning',
  'Glitch · Kretskort',
  'Fiol',
  'Strandlinje · Melodi',
  'Dagglimt',
  'Skymning · Melodi',
  'Soft Keys',
  'Aurora',
  'Percussion',
  'Neon Kick',
  'Deep Current',
  'Piano Rain',
  'Skyline',
  'House',
  'Trap',
  'Breakbeat',
  'Daydream',
]
export const library = [
  ...first.map(find),
  ...all
    .filter((s) => !first.includes(s.name))
    .sort(
      (a, b) =>
        Number(!!b.beats) - Number(!!a.beats) ||
        Number(!!a.fx) - Number(!!b.fx) ||
        a.name.localeCompare(b.name, 'sv'),
    ),
]
export const oneShots = library.filter(
  (s) =>
    s.file &&
    !s.file.startsWith('@') &&
    (s.category === 'Trumljud' || s.file === 'sonic:vinyl_scratch' || s.file === 'sonic:vinyl_backspin'),
)
export { struckAt } from './pattern'
export const lengthOf = (s: Sound, bpm: number) => s.beats ?? (s.seconds! * bpm) / 60
export const clip = (sound: Sound, start: number, bpm: number, len = lengthOf(sound, bpm)): Clip => ({
  sound,
  id: uid(),
  start,
  len,
  offset: 0,
})
export const track = (kind: number, clips: Clip[] = [], name = names[kind]): Track => ({
  id: uid(),
  kind,
  name,
  volume: 0.76,
  mute: false,
  solo: false,
  pan: 0,
  clips,
})
export const end = (p: Song) =>
  p.tracks.reduce((max, t) => t.clips.reduce((last, c) => Math.max(last, c.start + c.len), max), 0)
export const fresh = (demo = false): Song => {
  const c = (name: string, start: number, n = 8) => clip(find(name), start, 100, n)
  const tracks = demo
    ? [
        track(0, [c('Boom Bap', 0, 16), c('Boom Bap', 16, 8), c('Boom Bap', 24)], 'Trummor'),
        track(
          1,
          [c('Velvet Bass', 4, 4), c('Deep Current', 8), c('Velvet Bass', 16), c('Deep Current', 24)],
          'Elbas',
        ),
        track(2, [c('Soft Keys', 0), c('Late Night', 8), c('Soft Keys', 16), c('Late Night', 24)], 'Elpiano'),
        track(3, [c('Aurora', 8), c('Skyline', 16), c('Aurora', 28, 4)], 'Synth'),
        track(4, [c('Percussion', 0), c('Percussion', 16, 16)]),
      ]
    : []
  return {
    version: 1,
    title: demo ? 'Midnattsljus' : 'Namnlöst projekt',
    bpm: 100,
    master: 0.8,
    tracks,
    assets: {},
  }
}
export const groupFor = (t: Track, p: Song) => p.groups?.find((g) => g.tracks.includes(t.id))
export const muted = (t: Track, p: Song) => {
  const g = groupFor(t, p)
  return (
    t.mute ||
    !!g?.mute ||
    (!t.solo && !g?.solo && (p.tracks.some((a) => a.solo) || !!p.groups?.some((a) => a.solo)))
  )
}
export const clock = (sec: number) =>
  [Math.floor(sec / 60), Math.floor(sec) % 60, Math.floor(sec * 100) % 100]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
export const bound = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
export function timedClips(items: Clip[], ratio: number) {
  // An overlapping copy must not replace the anchor of a preceding cut.
  // Only inspect clips ending at this beat, allowing for rounding across bins.
  const epsilon = 1e-7
  type Anchor = { clip: Clip; chain: Clip[]; source: Clip }
  type Ends = Map<number, Anchor[]>
  const original: Ends = new Map(),
    shifted: Ends = new Map()
  function remember(index: Ends, clip: Clip, chain: Clip[], source = clip) {
    const key = Math.round((clip.start + clip.len) / epsilon)
    const group = index.get(key) ?? []
    group.push({ clip, chain, source })
    index.set(key, group)
  }
  function adjacent(a: Clip, b: Clip) {
    return (
      a.sound.file === b.sound.file &&
      Math.abs(a.start + a.len - b.start) < epsilon &&
      Math.abs(a.offset + a.len - b.offset) < epsilon
    )
  }
  function contiguous(index: Ends, c: Clip, shiftedCut?: Anchor) {
    const key = Math.round(c.start / epsilon)
    for (let i = key - 1; i <= key + 1; i++) {
      const candidates = index.get(i)
      if (!candidates) continue
      for (let j = candidates.length - 1; j >= 0; j--) {
        const anchor = candidates[j]
        if (!adjacent(anchor.clip, c)) continue
        if (shiftedCut && (anchor.chain === shiftedCut.chain || adjacent(anchor.source, shiftedCut.source)))
          continue
        return anchor
      }
    }
  }
  // A sequence assembled from different takes has a common timeline in
  // seconds. A gap starts a new phrase anchored to its own grid position.
  const phrases = new Map<string, { first: number; end: number; group: string }>()
  const clips = new Map<string, Clip>()
  for (const c of [...items].sort((a, b) => a.start - b.start)) {
    if (c.sound.beats || !c.sound.file) continue
    let chain: Clip[] | undefined,
      start: number,
      comp = c.comp
    if (c.comp) {
      let phrase = phrases.get(c.comp)
      if (!phrase || c.start > phrase.end + epsilon) {
        // A faster tempo may close the gap. Keep the two phrases independent
        // on subsequent tempo changes, including after saving and reopening.
        phrase = { first: c.start, end: c.start + c.len, group: phrase ? uid() : c.comp }
        phrases.set(c.comp, phrase)
      }
      phrase.end = Math.max(phrase.end, c.start + c.len)
      start = phrase.first + (c.start - phrase.first) * ratio
      comp = phrase.group
    } else {
      const anchor = contiguous(original, c)
      const previous = anchor && clips.get(anchor.clip.id)
      start = previous ? previous.start + previous.len : c.start
      chain = anchor?.chain ?? []
      remember(original, c, chain)
    }
    const next = {
      ...c,
      ...(comp && { comp }),
      start,
      len: c.len * ratio,
      offset: c.offset * ratio,
    }
    clips.set(c.id, next)
    if (chain) {
      chain.push(next)
      remember(shifted, next, chain, c)
    }
  }
  // Two independent cuts can land exactly end to end in BOTH the timeline
  // and the file. Mark the chain gaining a new neighbour (even at an
  // internal cut) so a future tempo change can recover its grid position.
  // Other old projects stay at v1.
  for (const group of shifted.values()) {
    for (const cut of group) {
      if (cut.clip.comp || !contiguous(shifted, cut.clip, cut)) continue
      const id = uid()
      for (const part of cut.chain) part.comp = id
    }
  }
  return items.map((c) => clips.get(c.id) ?? c)
}

export function tempo(p: Song, bpm: number): Song {
  const ratio = bpm / p.bpm
  return {
    ...p,
    bpm,
    tracks: p.tracks.map((t) => {
      return { ...t, clips: timedClips(t.clips, ratio) }
    }),
  }
}
