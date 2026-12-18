import type { Note, Sound } from './music'
import meta from './sonic.json'

type Id = keyof typeof meta
const file = (id: Id) => 'sonic:' + id
const pack = 'Sonic Pi'
const special: Partial<Record<Id, string>> = {
  loop_tabla: 'Tabla · Fyra takter',
  vinyl_scratch: 'Vinyl · Scratch',
  vinyl_backspin: 'Vinyl · Baklänges',
  vinyl_rewind: 'Vinyl · Spola tillbaka',
  vinyl_hiss: 'Vinyl · Knaster',
  glitch_bass_g: 'Glitch · Bas G',
}
function name(id: Id) {
  const title = special[id]
  if (title) return title
  const label = id
    .slice(id.indexOf('_') + 1)
    .replaceAll('_', ' ')
    .replace(/(\d+)$/, ' $1')
    .replace('perc', 'slag')
  return (id.startsWith('tabla') ? 'Tabla' : 'Glitch') + ' · ' + label[0].toUpperCase() + label.slice(1)
}
export const sonicSamples: Sound[] = (Object.keys(meta) as Id[]).map((id) => {
  const { duration, bars } = meta[id]
  const common = { name: name(id), file: file(id), pack, seconds: duration, bars }
  if (id === 'loop_tabla') return { ...common, category: 'Trummor', kind: 0, bpm: 90, beats: 16 }
  if (id === 'glitch_bass_g') return { ...common, category: 'Bas', kind: 1, key: 'G' }
  if (id.startsWith('vinyl')) return { ...common, category: 'Effekter', kind: 6, fx: true }
  return { ...common, category: 'Trumljud', kind: 4 }
})

// Same five playable rows as the existing kits. Gains are
// already calibrated for these samples.
function kit(name: string, ids: Id[], levels: number[]) {
  return {
    name,
    pack,
    category: 'Trummor',
    kind: 0,
    zones: ids.map((id, root) => ({ file: file(id), root, offset: 0, gain: levels[root] })),
  }
}
export const sonicKits = [
  kit(
    'Kit Tabla',
    ['tabla_tas1', 'tabla_te_ne', 'tabla_na_s', 'tabla_te1', 'tabla_ghe1'],
    [0.7, 0.56, 0.59, 0.74, 0.65],
  ),
  kit(
    'Kit Glitch',
    ['glitch_perc5', 'glitch_perc4', 'glitch_robot1', 'glitch_perc3', 'glitch_perc2'],
    [0.59, 0.69, 0.45, 0.84, 0.6],
  ),
]

// Original two-bar phrases. Each character is one sixteenth. Lowercase
// strokes are quieter. Layered lines play simultaneously.
function beat(title: string, kit: number, ...lines: string[]): Sound {
  const notes: Note[] = []
  for (const line of lines)
    [...line.replaceAll(' ', '')].forEach((ch, x) => {
      const row = 'OHCSK'.indexOf(ch.toUpperCase())
      if (row !== -1) notes.push([x, row, 1, ch === ch.toLowerCase() ? 0.58 : x % 4 === 0 ? 1.12 : 0.88])
    })
  const voice = sonicKits[kit].name
  return {
    name: voice.slice(4) + ' · ' + title,
    voice,
    pack,
    category: 'Trummor',
    kind: 0,
    beats: 8,
    notes: notes.sort((a, b) => a[0] - b[0]),
  }
}
export const sonicBeats = [
  beat('Gryning', 0, 'K.h. S.hc K.h. S.C. K.hh S.hc K..s C.hc', 'O... .... ..O. .... O... .... ..O. ....'),
  beat('Samtal', 0, 'K.cK .Sc. K.c. SHh. K.cK .Sc. K.Ss cHhS', '..H. .... ..H. .... ..H. .... ..H. ....'),
  beat('Virvelvind', 0, 'KshK shKs hKsh O.hc KshK shKs hKsh ScSh', 'C... ..C. .... C... C... ..C. ..C. ....'),
  beat('Vågskvalp', 0, 'K..h .C.. K.h. .s.C K..h .C.. K.hS ..C.', '..O. ..O. .... O... ..O. .... .O.. O...'),
  beat(
    'Kretskort',
    1,
    'K... S..K ..K. S... K..K S... .kK. S..s',
    'h.Hh h.O. h.Hh h.H. h.Hh h.O. h.H. ..Hh',
    '.... .... .... ..C. .... .... .... .C..',
  ),
  beat(
    'Studs',
    1,
    'K... K... K... K... K... K... K... K.k.',
    '..O. S.O. ..O. S.O. ..O. S.O. ..O. S.hh',
    '.... ...h .... ...h .... ...h .c.. ....',
  ),
  beat(
    'Kodhopp',
    1,
    'K..s ..K. S... ..k. K..s ..K. S..s .S..',
    'H.h. hhH. H.h. hhOh H.h. hhH. H.hh ..Oh',
    '.... .c.. .... .... .... .c.. .... ....',
  ),
  beat(
    'Kortslutning',
    1,
    'K.K. .s.K .K.. S..s K.K. .s.K .K.K Sss.',
    '..h. H.h. ..O. h.H. ..h. H.h. ..O. .h.O',
    '.... C... .... .... .... C... .... ....',
  ),
]
