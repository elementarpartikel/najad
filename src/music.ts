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
export type Sample = { file: string; name: string; root: number; loop: boolean }
export const targets = ['Volym', 'Panorering', ...effects] as const
export type Target = (typeof targets)[number]
export type Point = [number, number]
export type Curve = { points: Point[]; disabled?: boolean }
export type Curves = Partial<Record<Target, Curve>>
export type Sound = {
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
export type Clip = { id: string; sound: Sound; start: number; offset: number; len: number }
export type Track = {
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
export type Group = {
  id: string
  name: string
  tracks: string[]
  volume: number
  mute: boolean
  solo: boolean
}
export type Assignment = { exercise?: number; title: string; focus: string; steps: string[]; minutes: number }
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
  sections?: Section[]
  notebook?: { lyrics: string; chords: string; notes: string }
  mastering?: Mastering
  groups?: Group[]
  lesson?: {
    code?: string
    practised?: boolean
    id: string
    done: number[]
    task?: Assignment
    response?: string
    feedback?: string
  }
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
  set
    .split('|')
    .map((name, v): Sound => ({ name, kind, category: names[kind], beats: 8, notes: pattern(kind, v) })),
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
export function tempo(p: Song, bpm: number): Song {
  const ratio = bpm / p.bpm
  return {
    ...p,
    bpm,
    tracks: p.tracks.map((t) => {
      // Preserve contiguous cuts of a single recording. Other clips stay on the grid.
      const anchors = new Map<string, { end: number; offset: number; start: number }>()
      const clips = new Map<string, Clip>()
      for (const c of [...t.clips].sort((a, b) => a.start - b.start)) {
        if (c.sound.beats || !c.sound.file) continue
        const prev = anchors.get(c.sound.file)
        const start =
          prev && Math.abs(prev.end - c.start) < 1e-7 && Math.abs(prev.offset - c.offset) < 1e-7
            ? prev.start
            : c.start
        clips.set(c.id, { ...c, start, len: c.len * ratio, offset: c.offset * ratio })
        anchors.set(c.sound.file, {
          end: c.start + c.len,
          offset: c.offset + c.len,
          start: start + c.len * ratio,
        })
      }
      return { ...t, clips: t.clips.map((c) => clips.get(c.id) ?? c) }
    }),
  }
}
