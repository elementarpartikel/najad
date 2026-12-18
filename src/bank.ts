import type { Sound, Note } from './music'
import collection from './collection.json'

import { coastPacks, newVoices } from './coast'
import { sonicKits, sonicSamples, sonicBeats } from './sonic'
export const voices = [...collection.voices, ...newVoices, ...sonicKits]
export const voiceByName = new Map(voices.map((v) => [v.name, v]))
export const clips: Sound[] = [...collection.sounds, ...sonicSamples, ...sonicBeats]

// Each group is arranged as four compatible two-bar parts in A minor.
// All notes remain editable. Group names double as search terms.
const sets: [string, string, string, string, string, number, number][] = [
  ['Norrsken', 'Kit Synthpop', 'Pulsbas', 'Retrostråkar', 'Neon Lead', 45, 41],
  ['Skymning', 'Kit Breakbeat', 'Kontrabas', 'Flygel', 'Tenorsax', 45, 38],
  ['Gläntan', 'Kit Minimal Wave', 'Stråkbas', 'Folkharpa', 'Tvärflöjt', 41, 43],
  ['Kajljus', 'Kit Dark Wave', 'Barytongitarr', 'Elgitarr ren', 'Elgitarr dist', 45, 43],
  ['Lördagsfunk', 'Kit Breakbeat', 'Funkbas', 'Elpiano', 'Trumpet', 38, 45],
  ['Drivis', 'Kit Industrial', 'Synthbas', 'Vokalkör', 'Glasmarimba', 41, 45],
  ['Solregn', 'Kit Minimal Wave', 'Subbas', 'Vibrafon', 'Kalimba', 36, 41],
  ['Arkadhall', 'Kit EBM', 'Syrabas', 'Poly Pluck', 'Resonans', 45, 36],
  ['Horisont', 'Kit Synthpop', 'Stråkbas', 'Stråkensemble', 'Fiol', 38, 41],
  ['Karusell', 'Kit Breakbeat', 'Tuba', 'Cembalo', 'Klarinett', 36, 43],
  ['Morgonbris', 'Kit Minimal Wave', 'Kontrabas', 'Klockpiano', 'Munspel', 41, 36],
  ['Stadspuls', 'Kit EBM', 'Subbas', 'Ljus kör', 'Sågtand', 45, 40],
]
const rhythms = [
  [0, 3, 6, 8, 11, 14],
  [0, 2, 7, 9, 10, 14],
  [0, 4, 6, 10, 12, 15],
  [0, 3, 5, 8, 10, 13],
  [0, 2, 5, 7, 10, 14],
  [0, 6, 8, 11, 12, 15],
  [0, 4, 7, 9, 12, 14],
  [0, 2, 5, 8, 11, 13],
  [0, 3, 6, 9, 12, 14],
  [0, 2, 4, 8, 10, 12],
  [0, 3, 7, 8, 11, 15],
  [0, 1, 6, 8, 10, 14],
]
function phrase(i: number, part: number): Note[] {
  const notes: Note[] = []
  const put = (x: number, n: number, l = 1) => notes.push([x, n, l])
  const set = sets[i]
  for (let bar = 0; bar < 2; bar++) {
    const at = bar * 16,
      root = bar ? set[6] : set[5]
    const rhythm = rhythms[(i + bar * 3) % rhythms.length]
    const scale = [0, [38, 40, 45].includes(root) ? 3 : 4, 7, [36, 41].includes(root) ? 11 : 10]
    const chord = scale.map((n) => root + 12 + n)
    if (part === 0) {
      const kick = i % 4 === 0 ? [0, 4, 8, 12] : [0, rhythm[2], 8, rhythm[4]]
      kick.forEach((x) => put(at + x, 4))
      ;[4, 12].forEach((x) => put(at + x, i % 2 ? 3 : 2))
      for (let x = i % 3 === 0 ? 2 : 0; x < 16; x += i % 3 === 0 ? 4 : 2) put(at + x, x === 14 ? 0 : 1)
      if (bar) put(at + 15, i % 3)
    } else if (part === 1) {
      rhythm.forEach((x, j) =>
        put(at + x, root + [0, 7, 0, 12, 0, scale[bar + 1]][j], (rhythm[j + 1] ?? 16) - x - 0.25),
      )
    } else if (part === 2) {
      if (i % 3 === 1) rhythm.forEach((x, j) => put(at + x, chord[[0, 2, 1, 3, 2, 1][j]], 1.8))
      else (i % 2 ? [0, 6, 10] : [0, 8]).forEach((x) => chord.forEach((n) => put(at + x, n, i % 2 ? 3 : 6.5)))
    } else {
      const line = bar ? [2, 3, 1, 2, 1, 0] : [0, 1, 2, 3, 2, 1]
      rhythm.forEach((x, j) => {
        let n = chord[line[(j + i) % 6]]
        if (n < 58) n += 12
        put(at + x, n, (rhythm[j + 1] ?? 16) - x - 0.1)
      })
    }
  }
  return notes
}
export const arrangements: Sound[] = sets.flatMap(([group, ...parts], i) =>
  parts.slice(0, 4).map((part, k) => {
    const v = voiceByName.get(String(part))!
    return {
      name: group + ' · ' + ['Beat', 'Bas', 'Komp', 'Melodi'][k],
      voice: v.name,
      kind: v.kind,
      category: v.category,
      pack: group,
      beats: 8,
      notes: phrase(i, k),
    }
  }),
)
arrangements.push(...coastPacks(voiceByName))
export const presets: Sound[] = voices.map((v) => ({
  name: v.name,
  voice: v.name,
  kind: v.kind,
  category: v.category,
  pack: v.pack,
  preset: true,
  beats: 8,
  notes:
    v.kind === 0
      ? (sonicBeats.find((s) => s.voice === v.name)?.notes ?? phrase(0, 0))
      : v.kind === 1
        ? phrase(0, 1)
        : [
            [0, 60, 3],
            [3, 64, 3],
            [6, 67, 2],
            [8, 69, 4],
            [12, 67, 4],
            [16, 64, 3],
            [20, 62, 3],
            [24, 60, 6],
          ],
}))
