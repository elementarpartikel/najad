import { useEffect, useRef, useState } from 'react'
import { writeMidi, type MidiEvent } from 'midi-file'
import { Download, FileMusic } from 'lucide-react'
import type { MidiSong, Lane } from './midiFile.worker'
import {
  track,
  clip,
  fresh,
  meters,
  bound,
  transpose,
  struckAt,
  barLength,
  type Track,
  type Note,
  type Song,
} from './music'
import { voiceByName } from './bank'
import { drumGain } from './pattern'
import { download } from './storage'

const families = [
  'Flygel',
  'Cembalo',
  'Elpiano',
  'Elgitarr ren',
  'Kontrabas',
  'Stråkbas',
  'Retrostråkar',
  'Trumpet',
  'Tenorsax',
  'Tvärflöjt',
  'Neon Lead',
  'Retrostråkar',
  'Neon Lead',
  'Folkharpa',
  'Flygel',
  'Neon Lead',
]
function voice(l: Lane) {
  return (
    voiceByName.get(
      l.drums ? 'Kit Breakbeat' : l.program === 4 || l.program === 5 ? 'Elpiano' : families[l.program >> 3],
    ) ?? voiceByName.get('Flygel')!
  )
}
function convert(l: Lane, p: Song, at: number) {
  const v = voice(l),
    name = l.name || v.name,
    size = Math.min(8, Math.floor(32 / barLength(p))) * barLength(p) * 4
  const windows = new Map<number, Note[][]>()
  let count = 0
  for (const [x, n, len, velocity] of l.notes) {
    for (let pos = x; pos < x + len - 1e-7;) {
      const start = Math.floor(pos / size) * size
      if (!windows.has(start)) windows.set(start, [[]])
      const groups = windows.get(start)!
      if (groups.at(-1)!.length === 512) groups.push([])
      const to = Math.min(x + len, start + size)
      if (++count > 30000) throw Error('För många överlappande toner.')
      groups.at(-1)!.push([pos - start, l.drums ? n : bound(n - transpose(p), 0, 127), to - pos, velocity])
      if (l.drums) break
      pos = to
    }
  }
  const clips = [...windows].flatMap(([start, groups]) =>
    groups.map((notes) => {
      const leading = Math.floor(Math.min(...notes.map(([x]) => x)) / (barLength(p) * 4)) * barLength(p)
      for (const n of notes) n[0] -= leading * 4
      // A drum hit is a one-shot. Its placeholder duration cannot extend the arrangement.
      const beats = Math.ceil(Math.max(...notes.map(([x, , d]) => x + (l.drums ? 0.00001 : d))) - 1e-6) / 4
      const span = Math.min(size / 4, Math.ceil(beats / barLength(p)) * barLength(p))
      // The project's minimum note length must not create another bar or a second attack.
      for (const note of notes) note[2] = Math.max(0.01, Math.min(note[2], span * 4 - note[0]))
      return clip(
        { name, kind: v.kind, voice: v.name, category: 'MIDI', notes, beats: span },
        at + start / 4 + leading,
        p.bpm,
      )
    }),
  )
  if (clips.length > 2000) throw Error('För många klipp på ett spår.')
  return track(v.kind, clips, name)
}

// Match sounding.ts (1e-7 quarters). A rounding remnant at a free cut
// must not turn into a full written note or the minimum one MIDI tick.
const stepEpsilon = 4e-7
// Adding the clip position can round the last local hit (replaceBar) onto
// the bar line. Check it before adding, but tolerate drift in a cut or move.
function midiOnset(time: number, local: number, bar: number) {
  const boundary = Math.round(time / bar) * bar
  if (!boundary || Math.abs(time - boundary) >= 1e-10) return time
  const localBoundary = Math.round(local / bar) * bar
  if (local < localBoundary && localBoundary - local <= stepEpsilon)
    return time < boundary ? time : boundary - boundary * Number.EPSILON
  return boundary
}
// Flatten the audible portion of each loop, including trims through a held note.
export function timelineNotes(t: Track, p: Song, drums = false, forMidi = false) {
  const result: Note[] = []
  const barSteps = barLength(p) * 4
  for (const c of t.clips) {
    const s = c.sound
    if (!s.notes?.length || !s.beats || (s.kind === 0) !== drums) continue
    const period = 4 * s.beats
    const audible = drums ? s.notes.filter(([, n]) => drumGain(s, n) > 0) : s.notes
    if (!audible.length) continue
    for (let base = -((4 * c.offset) % period); base < 4 * c.len; base += period) {
      for (const [x, n, len, v] of audible) {
        const hit = struckAt(x, s, barSteps),
          pos = base + hit,
          start = Math.max(0, pos),
          to = Math.min(4 * c.len, pos + len, base + period)
        if (to - start <= stepEpsilon || (drums && pos < -stepEpsilon)) continue
        if (result.length >= 30000) throw Error('För många toner. Välj ett kortare spår.')
        const time = 4 * c.start + start
        const onset = forMidi ? midiOnset(time, pos < 0 ? 0 : hit, barSteps) : time
        result.push([
          onset,
          drums ? [46, 42, 39, 38, 36][n] : bound(n + transpose(p), 0, 127),
          to - start + (time - onset),
          drums ? drumGain(s, n, v) : v,
        ])
      }
    }
  }
  return result
}
export function midi(p: Song, tracks: Track[]) {
  const name = (s: string): MidiEvent => ({
    type: 'trackName',
    text: String.fromCharCode(...new TextEncoder().encode(s.slice(0, 120))),
    deltaTime: 0,
  })
  const end: MidiEvent = { type: 'endOfTrack', deltaTime: 0 }
  const [numerator, denominator] = (p.meter ?? '4/4').split('/').map(Number)
  const data: MidiEvent[][] = [
    [
      name(p.title),
      { type: 'setTempo', microsecondsPerBeat: Math.round(60000000 / p.bpm), deltaTime: 0 },
      { type: 'timeSignature', numerator, denominator, metronome: 24, thirtyseconds: 8, deltaTime: 0 },
      end,
    ],
  ]
  const barSteps = barLength(p) * 4
  let drumPeak = 1
  let index = 0,
    total = 0
  for (const t of tracks)
    for (const drums of [false, true]) {
      const notes = timelineNotes(t, p, drums, true)
      if (!notes.length) continue
      if ((total += notes.length) > 30000 || data.length >= 128)
        throw Error('Välj färre spår. Högst 30 000 toner och 127 stämmor.')
      const sound = t.clips.find((c) => c.sound.notes?.length && (c.sound.kind === 0) === drums)!.sound
      const family = families.indexOf(sound.voice ?? '')
      const programNumber =
        !drums && t.instrument
          ? 80
          : sound.voice === 'Elpiano'
            ? 4
            : family >= 0
              ? family * 8
              : sound.kind === 1
                ? 32
                : sound.kind === 3
                  ? 80
                  : 0
      if (!drums && index >= 15)
        throw Error('MIDI har plats för 15 melodispår och en trumkanal. Exportera färre spår åt gången.')
      const channel = drums ? 9 : index++
      const ch = !drums && channel >= 9 ? channel + 1 : channel
      const events: MidiEvent[] = []
      // Retriggering the same pitch ends its previous note on this channel.
      const last = new Map<number, { start: number; on: MidiEvent & { type: 'noteOn' }; off: MidiEvent }>()
      for (const [x, n, len, v] of notes.sort(([a], [b]) => a - b)) {
        // A very late attack must not round into the following bar at 480 PPQ.
        const nextBar = (Math.floor(x / barSteps) + 1) * barSteps * 120
        const start = Math.min(Math.round(x * 120), nextBar - 1),
          stop = Math.max(start + 1, Math.round((x + len) * 120))
        const velocity = drums ? (v ?? 1) : bound(Math.round((v ?? 1) * 127), 1, 127)
        if (drums) drumPeak = Math.max(drumPeak, velocity)
        const prev = last.get(n)
        if (prev?.start === start) {
          prev.off.deltaTime = Math.max(stop, prev.off.deltaTime)
          if (drums) prev.on.velocity = Math.max(prev.on.velocity, velocity)
          continue
        }
        if (prev) prev.off.deltaTime = Math.min(prev.off.deltaTime, start)
        const off: MidiEvent = { type: 'noteOff', channel: ch, noteNumber: n, velocity: 0, deltaTime: stop }
        const on: MidiEvent = { type: 'noteOn', channel: ch, noteNumber: n, velocity, deltaTime: start }
        last.set(n, { start, on, off })
        events.push(on, off)
      }
      events.sort(
        (a, b) => a.deltaTime - b.deltaTime || Number(b.type === 'noteOff') - Number(a.type === 'noteOff'),
      )
      let prev = 0
      for (const event of events) {
        const tick = event.deltaTime
        event.deltaTime -= prev
        prev = tick
      }
      const lane: MidiEvent[] = [name(t.name)]
      if (!drums) lane.push({ type: 'programChange', channel: ch, programNumber, deltaTime: 0 })
      data.push([...lane, ...events, end])
    }
  if (data.length === 1) throw Error('Inga toner att exportera.')
  // Use one scale for the shared drum channel. Imported velocities round-trip
  // unchanged unless an accent actually needs headroom.
  for (const lane of data)
    for (const event of lane)
      if (event.type === 'noteOn' && event.channel === 9)
        event.velocity = bound(Math.round((event.velocity * 127) / drumPeak), 1, 127)
  return new Blob(
    [
      new Uint8Array(
        writeMidi({ header: { format: 1, numTracks: data.length, ticksPerBeat: 480 }, tracks: data }),
      ),
    ],
    { type: 'audio/midi' },
  )
}
export function MidiFiles({
  p,
  at,
  save,
  exporting,
}: {
  p: Song
  at: number
  save: (song: Song, create: boolean) => void
  exporting: boolean
}) {
  const [song, read] = useState<MidiSong>(),
    [title, label] = useState(''),
    [msg, info] = useState(''),
    [skip, omit] = useState<number[]>([]),
    [id, pick] = useState('')
  const job = useRef<Worker | null>(null)
  useEffect(() => () => job.current?.terminate(), [])
  async function open(f: File) {
    job.current?.terminate()
    read(undefined)
    omit([])
    label(f.name.replace(/\.midi?$/i, '').slice(0, 90) || 'MIDI')
    if (f.size > 2 * 1024 * 1024) return info('MIDI-filen får vara högst 2 MB.')
    info('Läser filen…')
    const w = (job.current = new Worker(new URL('./midiFile.worker.ts', import.meta.url), { type: 'module' }))
    function done(error: string, result?: MidiSong) {
      if (job.current !== w) return
      clearTimeout(timeout)
      w.terminate()
      job.current = null
      info(error)
      read(result)
    }
    const timeout = setTimeout(() => done('Filen tog för lång tid att läsa.'), 5000)
    w.onmessage = (e) => (e.data.error ? done(e.data.error) : done('', e.data))
    w.onerror = () => done('Kunde inte läsa MIDI-filen.')
    try {
      const buffer = await f.arrayBuffer()
      w.postMessage(buffer, [buffer])
    } catch {
      done('Filen kunde inte öppnas.')
    }
  }
  const bpm = bound(song?.bpm ?? 120, 50, 200),
    meter = meters.find((m) => m === song?.meter) ?? '4/4'
  function insert(create: boolean) {
    if (!song) return
    const dest = create ? { ...fresh(), title, bpm, meter } : p
    try {
      const tracks: Track[] = []
      // Playback renders each imported clip to a mono 44.1 kHz buffer. Bound the total before allocating.
      let seconds = 0,
        segments = 0
      for (const [i, lane] of song.lanes.entries()) {
        if (skip.includes(i)) continue
        const t = convert(lane, dest, create ? 0 : at)
        for (const c of t.clips) {
          seconds += (c.len * 60) / dest.bpm
          segments += c.sound.notes!.length
        }
        if (seconds > 1800 || segments > 40000)
          return info('Välj färre spår. Upp till 30 minuter sammanlagd klipplängd per import.')
        tracks.push(t)
      }
      if (tracks.length + dest.tracks.length > 128) return info('Välj färre spår. Högst 128 per låt.')
      save({ ...dest, tracks: [...dest.tracks, ...tracks] }, create)
    } catch (e) {
      info((e as Error).message)
    }
  }
  const playable = p.tracks.filter((t) => t.clips.some((c) => c.sound.notes?.length))
  const selected = playable.filter((t) => !id || id === t.id)
  return (
    <div className="stage midiFiles">
      {exporting ? (
        <>
          <p>
            Typ 1 · 480 PPQ. Toner, trummor, anslag, spårnamn, tempo och taktart. Ljudfiler och effekter ingår
            inte. Högst 15 melodispår och en gemensam trumkanal. Tysta trumrader utelämnas. Radvolym och
            accenter följer med som anslagsstyrka. Panorering följer inte med.
          </p>
          <select aria-label="Exportera MIDI-spår" value={id} onChange={(e) => pick(e.target.value)}>
            <option value="">Alla notspår ({playable.length})</option>
            {playable.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <button
            className="primary"
            disabled={!selected.length}
            onClick={() => {
              try {
                download(midi(p, selected), p.title + (id ? ' ' + selected[0].name : ''), 'mid')
                info('MIDI-filen är klar.')
              } catch (e) {
                info((e as Error).message)
              }
            }}
          >
            <Download />
            Hämta MIDI-fil
          </button>
        </>
      ) : (
        <>
          <p>Välj .mid eller .midi från enheten. Typ 0 och 1, upp till 2 MB.</p>
          <label className="midiPick">
            <FileMusic />
            <input
              type="file"
              accept=".mid,.midi,audio/midi"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void open(f)
                e.target.value = ''
              }}
            />
          </label>
          {song && (
            <>
              <b>
                {title} · {bpm} BPM · {meter}
              </b>
              <div className="midiTracks">
                {song.lanes.map((l, i) => (
                  <label key={i}>
                    <input
                      type="checkbox"
                      checked={!skip.includes(i)}
                      onChange={() => omit(skip.includes(i) ? skip.filter((j) => i !== j) : [...skip, i])}
                    />
                    {l.name || 'Spår ' + (i + 1)}
                    <small>
                      {voice(l).name} · {l.notes.length} toner
                    </small>
                  </label>
                ))}
              </div>
              <p>
                Instrument matchas ungefärligt och trummor fördelas på fem ljud.{' '}
                {song.changes ? 'Första tempot och taktarten används. ' : ''}
                {(song.bpm !== bpm || song.meter !== meter) &&
                  'Tempot eller taktarten har anpassats till studion. '}
                Vid infogning behålls projektets tempo.
              </p>
              <div className="stageRow">
                <button disabled={skip.length === song.lanes.length} onClick={() => insert(false)}>
                  Infoga vid spelhuvudet
                </button>
                <button
                  className="primary"
                  disabled={skip.length === song.lanes.length}
                  onClick={() => insert(true)}
                >
                  Öppna som ny låt
                </button>
              </div>
            </>
          )}
        </>
      )}
      {msg && <p role="status">{msg}</p>}
    </div>
  )
}
