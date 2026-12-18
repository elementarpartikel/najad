import { meters, type Note, type Song } from './music'
import { drumCell } from './pattern'

export type BeatMeter = NonNullable<Song['meter']>
export type BeatAction = 'create' | 'vary' | 'fill' | 'feel'
type Beat = { name: string; meter: BeatMeter; notes: Note[] }
export type SavedBeat = Beat & { id: string }
export const bankPrefix = 'najad.beat.v1.'
export const maxBeats = 32
const stepCount = (meter: BeatMeter) => (meter === '6/8' ? 12 : 4 * Number(meter[0]))

export function drumColumn(x: number, steps: number, total: number) {
  return drumCell(x, Math.min(total, (Math.floor(x / steps) + 1) * steps))
}

// A whole bar may straddle a looped selection. A short last bar or a
// partially audible one must never overwrite hidden notes in a split clip.
export function wholeBar(
  start: number,
  steps: number,
  total: number,
  region: { offset: number; length: number },
) {
  if (start + steps > total) return false
  if (region.length === total) return true
  const distance = start < region.offset ? total - region.offset + start : start - region.offset
  return distance + steps <= region.length
}
export function barHits(notes: Note[], start: number, steps: number) {
  return notes
    .filter(([x]) => x >= start && x < start + steps)
    .map(([x, ...rest]): Note => [x - start, ...rest])
}
export function replaceBar(notes: Note[], start: number, steps: number, hits: Note[]) {
  // Preserve the order and identity of every hit outside this bar.
  const keep = notes.filter(([x]) => x < start || x >= start + steps)
  // Adding a whole bar can round a fractional onset up to the exact end.
  const end = start + steps
  return [
    ...keep,
    ...hits.map(([x, ...rest]): Note => [start + x < end ? start + x : end - end * Number.EPSILON, ...rest]),
  ]
}

// Choose a fixed set of attacks when the button is pressed. Playback,
// MIDI and WAV then use the exact same ordinary editable note data.
export function makeBeat(action: BeatAction, source: Note[], meter: BeatMeter, seed: number, density = 3) {
  const size = stepCount(meter)
  const pulse = meter === '6/8' ? 6 : 4
  const hits = action === 'create' ? [] : [...source]
  const pick = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 2 ** 32) * n)
  }
  if (action === 'feel') {
    return source.map(([x, row, len, v = 1]): Note => {
      // Respect accents, and avoid gradually quieting the entire bar if
      // the player tries this tool several times.
      const off = drumCell(x, size) % pulse !== 0
      const target = v > 1 ? 1.12 + pick(34) / 100 : off ? 0.53 + pick(30) / 100 : 0.86 + pick(14) / 100
      // Quiet, imported ghost notes must remain quiet.
      const power = Math.min(v * 1.15, v + (target - v) * 0.65)
      return [x, row, len, power]
    })
  }
  const add = (x: number, row: number, v: number) => {
    // Open and closed hi-hats share a limb.
    if (hits.some(([t, n]) => drumCell(t, size) === x && (n === row || (n <= 1 && row <= 1)))) return false
    hits.push([x, row, 1, v])
    return true
  }
  if (action === 'create') {
    const backbeat = pick(2) ? 3 : 2
    for (let x = 0; x < size; x += pulse) {
      const beat = x / pulse
      add(x, beat % 2 ? backbeat : 4, beat === 0 ? 1.24 : 1)
      if (pick(3) === 0) add(x + pulse - 1, beat % 2 ? 4 : 3, 0.65)
    }
    for (let x = 0; x < size; x += 2)
      add(x, x === size - 2 && pick(2) ? 0 : 1, x % pulse ? 0.56 + pick(18) / 100 : 0.9)
    add(size - 2 - pick(2), 4, 0.86)
  } else if (action === 'vary') {
    // Add a syncopated response, keeping the player's original rhythm.
    const options = []
    for (let x = 1; x < size; x++) if (x % pulse) for (const n of [4, 3, 1, 2]) options.push([x, n])
    while (options.length && density > 0) {
      const [[x, row]] = options.splice(pick(options.length), 1)
      if (add(x, row, 0.6 + pick(37) / 100)) density--
    }
  } else {
    const rolls = [
      [3, 3, 4, 3],
      [4, 3, 2, 3],
      [2, 4, 3, 3],
    ]
    const roll = rolls[pick(rolls.length)]
    for (let i = 0; i < 4; i++) add(size - 4 + i, roll[i], [0.72, 0.86, 1, 1.3][i])
  }
  return hits
}

function validHit(hit: unknown, steps: number): hit is Note {
  if (!Array.isArray(hit) || (hit.length !== 3 && hit.length !== 4)) return false
  const [x, n, len, v = 1] = hit
  return (
    Number.isFinite(x) &&
    x >= 0 &&
    x < steps &&
    Number.isInteger(n) &&
    n >= 0 &&
    n < 5 &&
    Number.isFinite(len) &&
    len >= 0.01 &&
    len <= 128 &&
    Number.isFinite(v) &&
    v >= 1 / 127 &&
    v <= 1.5
  )
}

export function parseBeat(text: string | null): Beat | undefined {
  if (!text || text.length > 65536) return
  try {
    const { name, meter, notes } = JSON.parse(text)
    if (typeof name !== 'string' || name.length > 36 || !name.trim() || !meters.includes(meter)) return
    if (!Array.isArray(notes) || !notes.length || notes.length > 512) return
    if (!notes.every((note) => validHit(note, stepCount(meter)))) return
    return { name: name.trim(), meter, notes }
  } catch {
    return
  }
}

// Separate immutable entries keep simultaneous saves in different tabs from
// replacing one another. Only rhythmic data is stored, never samples or links.
export function readBeats(store: Storage) {
  const result: SavedBeat[] = []
  for (let i = 0; i < store.length; i++) {
    const id = store.key(i)
    if (!id?.startsWith(bankPrefix) || id.length !== bankPrefix.length + 36) continue
    const beat = parseBeat(store.getItem(id))
    if (beat) result.push({ ...beat, id })
  }
  return result.sort((a, b) => a.name.localeCompare(b.name, 'sv'))
}

export function saveBeat(store: Storage, beat: Beat) {
  const all = readBeats(store)
  if (all.length >= maxBeats) return { error: 'Mina beats är fullt. Radera ett beat för att få plats.' }
  if (all.some((b) => b.name.toLowerCase() === beat.name.toLowerCase()))
    return { error: 'Namnet finns redan. Välj ett annat namn för din takt.' }
  const data = JSON.stringify(beat)
  if (!parseBeat(data)) return { error: 'Kontrollera namnet och att takten innehåller slag.' }
  const id = bankPrefix + crypto.randomUUID()
  store.setItem(id, data)
  return { id }
}
