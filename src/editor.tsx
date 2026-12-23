import {
  memo,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type CSSProperties,
} from 'react'
import {
  Play,
  Square,
  Undo2,
  Redo2,
  Copy,
  Trash2,
  Metronome,
  Repeat2,
  Volume2,
  VolumeX,
  SlidersHorizontal,
} from 'lucide-react'
import { Btn, Range, tint, Keyboard } from './components'
import { patternTitle, editedClip } from './patternTitle'
import { usePianoGuide, type GuideStep } from './PianoGuide'
import {
  type Note,
  type Sound,
  type Song,
  track,
  type Track,
  muted,
  barLength,
  transpose,
  names,
  pads,
  noteName,
  bound,
  oneShots,
  pattern,
} from './music'
import { voices, voiceByName } from './bank'
import { FilterTake } from './filterTake'
import { N5Panel } from './N5Panel'
import { n5AuditionMs, n5Presets, n5Identity, compactN5, type N5Patch } from './n5'
import { loadN5 } from './n5Audio'
import { device } from './audio'
import { end as songEnd } from './music'
import { SynthStudio } from './SynthStudio'
import { type SynthPatch, auditionMs, sameSynth, synthVoice, synthPresets } from './synth'
import { press, editorTransport, instrumentMonitor, quiet, warmInstrument } from './audio'
import { BeatButtons, BeatTools, type BeatPanel } from './beatPanel'
import { barHits, drumColumn, replaceBar, wholeBar } from './beats'
import { DrumMix, PersonalDrums } from './drumMix'

import { useMidi, midiAdjustment } from './midi'
import { liveValue } from './liveValue'
import { Take, addNotes, keptNotes, quantizeNotes, pair, recordingBars, snap, snapInClip } from './take'
type Session = ReturnType<typeof editorTransport>
type SliderGesture = {
  slider: HTMLInputElement
  moving: boolean
  changing: boolean
}
type Edit = {
  instrumentBase?: N5Patch
  automation: Track['automation']
  instrument?: N5Patch
  follow: boolean
  notes: Note[]
  beats: number
  voice: string
  synth?: { patch: SynthPatch; kind: number }
  drums: string[]
  levels: number[]
  pan: number[]
  lastHeard: number[]
  swing: number
  tone: number
  level: number
}
const beatNames = ['Hiphop', 'House', 'Trap', 'Avslappnat']
// A free cut can leave the grid point just below the offset by a few
// floating-point units. Keep real partial steps and the saved clip intact.
function stepBoundary(x: number) {
  const nearest = Math.round(x)
  return Math.abs(x - nearest) < 1e-10 ? nearest : x
}
// Keep the familiar straight patterns. Compound time has two pulses
// per bar, so its backbeat belongs on the second group of three eighths.
function beatPhrase(i: number, steps: number, compound: boolean): Note[] {
  if (compound) {
    const kicks = [
      [0, 4, 9],
      [0, 6],
      [0, 3, 5, 8, 11],
      [0, 8],
    ][i]
    return [
      ...kicks.map((x): Note => [x, 4, 1]),
      [6, i % 2 ? 2 : 3, 1],
      ...Array.from({ length: i === 2 ? 12 : 6 }, (_, j): Note => {
        const x = i === 2 ? j : j * 2
        return [x, x === 10 ? 0 : 1, 1]
      }),
    ]
  }
  const phrase = pattern(0, i)
  // Repeat the first beat into the fifth in 5/4.
  return phrase.filter(([x]) => x < steps)
}
// The recorder updates the illuminated keys and the transport without rebuilding
// hundreds of piano-roll buttons. A bar has at most twenty sixteenth notes.
const PitchCells = memo(function PitchCells({
  n,
  label,
  start,
  steps,
  total,
  now,
  hits,
  inside,
  pitch,
  inScale,
  columns,
  recording,
}: {
  n: number
  label: string
  start: number
  steps: number
  total: number
  now: number
  hits: number
  inside: number
  pitch: number
  inScale: boolean
  columns?: (GuideStep | undefined)[]
  recording: boolean
}) {
  return Array.from({ length: steps }, (_, i) => {
    const column = columns?.[i]
    const chord = column?.pitches.includes(pitch % 12)
    const scale = inScale && !!(inside & (1 << i)) && start + i < total
    const description =
      (column ? (chord ? 'Ackordton · ' : '') + column.label : '') +
      (scale ? (column ? ' · ' : '') + 'Skalton' : '')
    return (
      <Btn
        key={i}
        label={label + ', steg ' + (i + 1)}
        data-pos={start + i}
        data-row={n}
        data-chord={chord ? (column?.suggested ? 'suggested' : 'verified') : undefined}
        data-scale={scale || undefined}
        aria-description={description || undefined}
        style={inside & (1 << i) ? undefined : { opacity: 0.4 }}
        disabled={recording || start + i >= total}
        aria-pressed={!!(hits & (1 << i))}
        className={'cell ' + (now === i ? 'now ' : '')}
      />
    )
  })
})
export function Pattern({
  p,
  kind: defaultKind,
  done,
  initial,
  segment,
  preset,
  at,
  omit,
  protect,
  dirty,
  destination,
  target,
}: {
  p: Song
  kind: number
  done: (s: Sound, instrument?: N5Patch, automation?: Track['automation']) => void
  initial?: Sound
  segment?: { offset: number; len: number }
  preset?: Sound
  at: number
  omit?: string
  protect: (v: boolean) => void
  dirty: (v: boolean) => void
  destination?: string
  target?: Track
}) {
  const [instrumentBase, setInstrumentBase] = useState(target?.instrument)
  const [instrument, setInstrument] = useState(target?.instrument)
  const [automation, setAutomation] = useState(target?.automation)
  const [armFilter, setArmFilter] = useState(false)
  const filterTake = useRef<FilterTake | null>(null)
  const [liveCutoff, setLiveCutoff] = useState<number>()
  const [panel, setPanel] = useState(!!target?.instrument)
  const [mask] = useState(() => liveValue(0))
  const voicesOn = mask.set
  const [sampler, custom] = useState(initial?.sampler ?? preset?.sampler)
  const [voice, pick] = useState(initial?.voice || preset?.voice || '')
  const [studio, showStudio] = useState<'button' | 'list' | null>(null)
  const studioButton = useRef<HTMLButtonElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const takeButton = useRef<HTMLButtonElement>(null)
  const n5Button = useRef<HTMLButtonElement>(null)
  const [synth, setSynth] = useState<Edit['synth']>(() => {
    const source = initial ?? preset
    return source?.synth && { patch: source.synth, kind: source.kind }
  })
  const kind = synth?.kind ?? voiceByName.get(voice)?.kind ?? defaultKind,
    drum = kind === 0
  const n5 = !drum && !sampler && instrument
  const [name, rename] = useState(
    () => (initial && patternTitle(initial, p)) || (n5 && 'N-5') || preset?.name || names[kind] + ' 01',
  )
  const [level, volume] = useState(
      initial?.level ??
        (!initial ? target?.instrumentLevel : undefined) ??
        (preset?.synth ? preset.level : undefined) ??
        1,
    ),
    [tone, filter] = useState(initial?.tone ?? (preset?.synth ? preset.tone : undefined) ?? 1)
  const [swing, groove] = useState(initial?.swing ?? 0)
  const [drums, kit] = useState<string[]>(initial?.drums ?? preset?.drums ?? Array(5).fill(''))
  const [levels, gains] = useState<number[]>(initial?.drumLevels ?? preset?.drumLevels ?? Array(5).fill(1))
  const [pan, setPan] = useState<number[]>(initial?.drumPan ?? preset?.drumPan ?? Array(5).fill(0))
  const [beatPanel, openPanel] = useState<BeatPanel>()
  const lastHeard = useRef(Array<number>(5).fill(1))
  useEffect(() => {
    lastHeard.current = levels.map((v, i) => v || lastHeard.current[i])
  }, [levels])
  const [octaveChoice, oct] = useState(0),
    [writing, write] = useState(false),
    [duration, size] = useState(2)
  const [grid, divide] = useState(1),
    [strength, velocity] = useState(1),
    [accent, stress] = useState(false)
  const [click, metro] = useState(true),
    [countIn, count] = useState(true),
    [auto, align] = useState(drum)
  const [status, message] = useState('')
  const [notes, set] = useState<Note[]>(initial?.notes ?? [])
  // Keep the 25-key keyboard C-based. Extend the roll at both ends to show all MIDI pitches.
  const firstOctave = kind === 1 ? -2 : -3
  const octave = bound(octaveChoice, firstOctave, firstOctave + 7)
  const base = (octave - firstOctave + 1) * 12 - transpose(p)
  const minPitch = Math.max(0, -transpose(p))
  const maxPitch = Math.min(127, 127 - transpose(p))
  // A later key change can push existing notes outside MIDI. Keep them
  // accessible for moving/deleting without allowing new out-of-range keys.
  const lowPitch =
    octave === firstOctave ? (minPitch && notes.some(([, n]) => n < minPitch) ? 0 : minPitch) : base
  const highPitch =
    octave === firstOctave + 7
      ? maxPitch < 127 && notes.some(([, n]) => n > maxPitch)
        ? 127
        : maxPitch
      : base + 24
  const steps = barLength(p) * 4
  const [beats, length] = useState(initial?.beats ?? barLength(p) * 2)
  const [follow, followPlaying] = useState(!initial && !drum)
  const [replaceTake, replacePlaying] = useState(false)
  const maxBars = recordingBars(barLength(p))
  const maxSteps = maxBars * steps
  const total = beats * 4,
    bars = Math.ceil(total / steps)
  // The timeline can play a slice of a pattern, including across a loop boundary.
  // A full clip follows changes to the pattern length, just as on save.
  function regionFor(b: number) {
    const full = !segment || (segment.offset === 0 && segment.len === initial?.beats)
    const phase = full ? 0 : stepBoundary((segment.offset * 4) % (b * 4))
    const offset = phase < b * 4 ? phase : 0
    const length = full || segment.len >= b ? b * 4 : Math.min(b * 4, stepBoundary(segment.len * 4))
    return { offset, length, first: snapInClip(0, offset, length, b * 4, 1) }
  }
  const region = regionFor(beats)
  const firstBar = Math.floor(region.first / steps)
  const firstStep = Math.floor(region.first % steps)
  function localTime(x: number) {
    return (x < region.offset ? x + total : x) - region.offset
  }
  function audible(x: number) {
    return localTime(x) < region.length
  }
  const stride = drum ? Math.max(1, grid) : duration
  const canStep = stride < total && audible((region.first + stride) % total)
  const fullPattern = region.length === total
  const [bar, page] = useState(firstBar),
    [step, jump] = useState(firstStep),
    start = bar * steps
  const completeBar = wholeBar(start, steps, total, region)
  // Replacing a bar in a trimmed pattern must not write an attack or a
  // sustained tail into the hidden part. A full pattern can still have a
  // short final bar after a meter change.
  const copyInClip =
    fullPattern ||
    (completeBar &&
      wholeBar(start + steps, steps, total, region) &&
      (drum ||
        notes.every(([x, , duration]) => {
          if (x < start || x >= start + 2 * steps) return true
          const target = x < start + steps ? x + steps : x
          return localTime(target) + Math.min(duration, total - target) <= region.length + 1e-10
        })))
  const stepping = writing && canStep
  // After a meter change the last bar can be shorter than the current step.
  function navigate(next: number) {
    page(next)
    if (next !== bar) jump(0)
  }
  const [selected, select] = useState<Note[]>([])
  const [ghost, move] = useState<Note | null>(null)
  const [, refresh] = useState(0)
  const [mode, run] = useState<'idle' | 'play' | 'record' | 'jam'>('idle')
  const recording = mode === 'record',
    playing = mode === 'play' || mode === 'jam'
  const previous = useRef<Edit[]>([]),
    future = useRef<Edit[]>([])
  const gesture = useRef(0)
  const velocityDrag = useRef<Note[] | null>(null)
  const mixerDrags = useRef(new Map<number, SliderGesture>())
  const sliderKey = useRef<(SliderGesture & { key: string }) | null>(null)
  const browsing = useRef<{
    start: Edit
    name: string
    kind: number
    past: Edit[]
    future: Edit[]
  } | null>(null)
  const matrix = useRef<HTMLDivElement>(null),
    line = useRef<HTMLDivElement>(null),
    counter = useRef<HTMLSpanElement>(null)
  const current = useRef<Session | null>(null),
    frame = useRef(0)
  const takeRef = useRef<Take | null>(null)
  const autoLength = follow && !initial && !drum && !notes.length
  const displayBars = recording && autoLength ? maxBars : bars
  const displayTotal = recording && autoLength ? maxSteps : total
  const guide = usePianoGuide(p, {
    enabled: !drum && !sampler,
    at,
    offset: region.offset,
    length: autoLength ? maxSteps : region.length,
    total: displayTotal,
    start,
    steps,
    repeated: !!segment && segment.len > beats && !(segment.offset === 0 && segment.len === initial?.beats),
    omit,
  })
  const repaint = useRef(0)
  const pendingPitch = useRef<number | null>(null)
  function scheduleView(n?: number) {
    if (n !== undefined && !drum) pendingPitch.current = n
    if (repaint.current) return
    repaint.current = requestAnimationFrame(() => {
      repaint.current = 0
      const pitch = pendingPitch.current
      pendingPitch.current = null
      if (pitch !== null) reveal(pitch)
      // The panel has no draft notes to draw. Still show the take limit.
      if (takeRef.current && (matrix.current || takeRef.current.full)) refresh((v) => v + 1)
    })
  }
  const notesRef = useRef(notes)
  const sound: Sound = {
    kind,
    voice: voice || undefined,
    synth: synth?.patch,
    sampler,
    name: name.trim() || names[kind],
    category: synth ? 'Syntstudio' : (voiceByName.get(voice)?.category ?? names[kind]),
    notes,
    beats,
    level,
    tone,
    ...(drum ? { swing, drums, drumLevels: levels } : {}),
    ...(drum && pan.some((v) => v !== 0) ? { drumPan: pan } : {}),
  }
  useEffect(() => {
    if (!n5) return warmInstrument(sound, p, base)
    try {
      void loadN5(device()).catch(fail)
    } catch {
      fail()
    }
  }, [voice, kind, synth, sampler, drums, p, base, !!n5])
  useEffect(() => {
    if (n5) {
      idle.current?.player?.update(n5)
      current.current?.player?.update(liveCutoff === undefined ? n5 : { ...n5, cutoff: liveCutoff })
    }
  }, [n5, liveCutoff])
  useEffect(() => {
    idle.current?.player?.setLevel(level)
    current.current?.player?.setLevel(level)
  }, [level])
  const [original] = useState(() => JSON.stringify(sound))
  useEffect(() => {
    dirty(
      automation !== target?.automation ||
        JSON.stringify(sound) !== original ||
        n5Identity(instrument) !== n5Identity(target?.instrument),
    )
  }, [
    instrument,
    automation,
    notes,
    voice,
    synth,
    beats,
    name,
    level,
    tone,
    drums,
    swing,
    levels,
    pan,
    sampler,
  ])
  const latest = useRef(sound)
  latest.current = sound
  const rows = drum
    ? [0, 1, 2, 3, 4]
    : Array.from({ length: highPitch - lowPitch + 1 }, (_, i) => highPitch - i)
  const labels = drum
    ? pads
    : rows.map((n) => noteName(bound(n + transpose(p), 0, 127)) + (n < minPitch || n > maxPitch ? ' *' : ''))
  const hint = !canStep
    ? drum
      ? 'Steginmatning behöver plats för två steg. Välj finare kvantisering eller förläng klippet.'
      : 'Steginmatning behöver plats för två steg. Välj kortare notlängd eller förläng klippet.'
    : region.length < total
      ? 'De nedtonade stegen ligger utanför klippet. Du redigerar hela mönstret.'
      : drum
        ? 'Dra över rutorna. Skiftklick ger accent. Välj egna ljud upp till 1,25 s i radmenyn.'
        : 'Dra en ton för att flytta den eller dra högerkanten för att ändra längd.'
  function reveal(n: number) {
    const el = matrix.current
    const row = el?.querySelector<HTMLElement>('[data-note="' + n + '"]')
    if (!row || !el) return
    const y = row.getBoundingClientRect().top - el.getBoundingClientRect().top
    if (y < 18 || y + row.clientHeight > el.clientHeight) el.scrollTop += y - el.clientHeight / 2
  }
  useEffect(() => {
    if (!drum) {
      const n = notes.find(
        ([x, pitch]) => Math.floor(x / steps) === bar && pitch >= lowPitch && pitch <= highPitch,
      )?.[1]
      if (n !== undefined && matrix.current)
        matrix.current.scrollTop = Math.max(0, (highPitch - n) * 21 - matrix.current.clientHeight / 2)
      else reveal(base + 12)
    }
  }, [bar, base, panel])
  const [baseChannel] = useState(() => target ?? track(defaultKind))
  const channel = { ...baseChannel, instrument, automation }
  const trackName = target
    ? p.tracks.findIndex((t) => t.id === target.id) + 1 + ' · ' + target.name
    : 'Nytt spår · ' + (n5 ? 'N-5' : names[kind])
  const idle = useRef<ReturnType<typeof instrumentMonitor> | null>(null)
  function input() {
    const running = current.current?.input()
    if (running) return running
    idle.current ??= instrumentMonitor(
      p,
      sampler ? { ...channel, instrument: undefined } : channel,
      at,
      drum,
      fail,
    )
    if (idle.current.player) idle.current.player.onVoices = voicesOn
    return idle.current.input
  }
  const [sessionId, nextSession] = useState(0)
  function cleanup() {
    // Held keys belong to the graph that sounded them. Drop their ownership
    // when it is closed, even if a physical key is still down.
    if (idle.current || current.current) nextSession((id) => id + 1)
    voicesOn(0)
    quiet()
    idle.current?.close()
    idle.current = null
    cancelAnimationFrame(frame.current)
    current.current?.stop()
    current.current = null
    cancelAnimationFrame(repaint.current)
    repaint.current = 0
    pendingPitch.current = null
    if (cancelButton.current === document.activeElement) takeButton.current?.focus()
    if (filterTake.current) {
      // A held control still belongs to the take after automatic stop.
      // Release the pointer and ignore keyboard repeats until the next press.
      for (const [id, { slider }] of mixerDrags.current) {
        if (slider.closest('[data-param="cutoff"]') && slider.hasPointerCapture(id))
          slider.releasePointerCapture(id)
      }
      if (sliderKey.current?.slider.closest('[data-param="cutoff"]')) sliderKey.current = null
    }
    takeRef.current = null
    filterTake.current = null
    setLiveCutoff(undefined)
  }
  useEffect(
    () => () => {
      cleanup()
      protect(false)
    },
    [],
  )
  function fail() {
    message(
      n5
        ? 'N-5 kunde inte spelas. Kontrollera ljudenheten och offlinestatusen.'
        : 'Ljudet kunde inte spelas. Kontrollera ljudenheten och offlinestatusen.',
    )
  }
  function audition(n: number, s = sound) {
    const release = press(s, p, n, fail, 1, input)
    window.setTimeout(release, n5 ? n5AuditionMs(n5) : auditionMs(s.synth, 190))
  }
  const noteTools = useRef<HTMLDivElement>(null)
  const focusedTool = useRef<HTMLButtonElement | null>(null)
  useLayoutEffect(() => {
    const button = focusedTool.current
    focusedTool.current = null
    if (!button?.disabled || !noteTools.current?.contains(button)) return
    // React has now enabled the opposite history action, including after Clear.
    noteTools.current.querySelector<HTMLButtonElement>('[data-history]:enabled')?.focus()
  })
  function publish(list: Note[], selection: Note[] = []) {
    const active = document.activeElement
    if (active instanceof HTMLButtonElement && noteTools.current?.contains(active))
      focusedTool.current = active
    notesRef.current = list
    move(null)
    set(list)
    select(selection)
    latest.current = { ...latest.current, notes: list }
  }
  function resize(b: number) {
    length(b)
    const { first } = regionFor(b)
    page(Math.floor(first / steps))
    jump(Math.floor(first % steps))
  }
  function snapshot(): Edit {
    return {
      instrument,
      instrumentBase,
      automation,
      notes: notesRef.current,
      follow,
      beats,
      voice,
      synth,
      drums,
      levels,
      pan,
      lastHeard: lastHeard.current,
      swing,
      tone,
      level,
    }
  }
  function breakGesture() {
    browsing.current = null
    // A note entered during a slider drag owns its own history entry.
    for (const drag of mixerDrags.current.values()) drag.moving = false
    if (sliderKey.current) sliderKey.current.moving = false
    gesture.current++
  }
  function remember(edit = snapshot()) {
    breakGesture()
    previous.current = [...previous.current.slice(-39), edit]
    future.current = []
  }
  function adjust(change: () => void) {
    const drag = sliderKey.current?.changing
      ? sliderKey.current
      : [...mixerDrags.current.values()].find((d) => d.changing)
    if (!drag?.moving) remember()
    if (drag) drag.moving = true
    change()
  }
  function chooseSynth(patch: SynthPatch) {
    if (recording || (synth && sameSynth(synth.patch, patch))) return
    adjust(() => {
      if (!initial && [voice, names[kind] + ' 01'].includes(name)) rename(synthVoice)
      // Changing only the timbre must never transpose bass notes, even if
      // the editor originally opened on another family of instruments.
      setSynth({ kind, patch: { ...patch } })
      pick(synthVoice)
    })
  }
  function chooseInstrument(next: string) {
    // Arrow keys in a native select apply each option immediately. Browse
    // from one snapshot so passing a bass or the synth never changes the
    // original register, clips high notes or consumes several undo steps.
    const browse = browsing.current
    const origin = browse?.start ?? snapshot()
    const family = browse?.kind ?? kind
    const own = next === synthVoice
    const newKind = own ? family : (voiceByName.get(next)?.kind ?? defaultKind)
    if (browse) {
      previous.current = browse.past
      future.current = browse.future
    }
    if (next === origin.voice) breakGesture()
    else remember(origin)
    browsing.current = browse
    if (!drum && playing && !own) stop()
    if ((family === 1) !== (newKind === 1))
      publish(
        origin.notes.map(([x, n, l, v]) => [
          x,
          bound(n + (newKind === 1 ? -12 : 12), minPitch, maxPitch),
          l,
          v ?? 1,
        ]),
      )
    else if (notes !== origin.notes) publish(origin.notes)
    const originalName = browse?.name ?? name
    if (!initial && [origin.voice, names[family] + ' 01'].includes(originalName))
      rename(next === origin.voice ? originalName : next || names[defaultKind] + ' 01')
    setSynth(
      own
        ? (origin.synth ?? {
            kind: family,
            patch: { ...synthPresets[0].patch },
          })
        : undefined,
    )
    showStudio(own ? 'list' : null)
    pick(next)
  }
  function commit(list: Note[], selection: Note[] = [], strengthChange = false, newBeats = beats) {
    if (list.length > 512) {
      message('Klippet rymmer 512 toner. Skapa ett till klipp för fler.')
      return false
    }
    if (playing && !drum) stop()
    if (!strengthChange || velocityDrag.current !== notesRef.current) remember()
    else gesture.current++
    if (strengthChange && velocityDrag.current) velocityDrag.current = list
    future.current = []
    if (newBeats !== beats) resize(newBeats)
    publish(list, selection)
    message('')
    return true
  }
  function history(back: boolean) {
    if (recording) return
    const from = back ? previous : future,
      to = back ? future : previous
    if (!from.current.length) return
    stop()
    breakGesture()
    to.current.push(snapshot())
    const edit = from.current.pop()!
    // Keep focus inside the editor if the current history button disappears or becomes disabled.
    const active = document.activeElement
    if (
      (!!edit.instrument !== !!instrument && active?.closest('.editor')) ||
      (!from.current.length && active?.closest('.n5History'))
    )
      n5Button.current?.focus()
    else if (edit.instrument?.bandpass && active?.closest('[data-param="morph"]'))
      active.closest('.n5Bank')?.querySelector<HTMLButtonElement>('.n5Bandpass')?.focus()
    if (edit.voice !== voice && !initial && [voice, names[kind] + ' 01'].includes(name))
      rename(edit.voice || names[defaultKind] + ' 01')
    if (!initial && !!edit.instrument !== !!instrument) updateDefaultName(edit.instrument)
    setAutomation(edit.automation)
    setInstrumentBase(edit.instrumentBase)
    setInstrument(edit.instrument)
    setPanel(!!edit.instrument && (panel || !instrument))
    followPlaying(edit.follow)
    setSynth(edit.synth)
    pick(edit.voice)
    kit(edit.drums)
    gains(edit.levels)
    setPan(edit.pan)
    lastHeard.current = edit.lastHeard
    groove(edit.swing)
    filter(edit.tone)
    volume(edit.level)
    if (edit.beats !== beats) resize(edit.beats)
    publish(edit.notes)
    message('')
  }
  function noteOff(n: number, stamp?: number, midi = false) {
    if (current.current && takeRef.current?.up(n, current.current.noteTime(stamp), midi)) scheduleView()
  }
  function stop(wasRecording = recording, stamp?: number, automatic = false) {
    const take = takeRef.current
    if (current.current && wasRecording && take) {
      const now = current.current.noteTime(stamp)
      take.finish(now)
      let curve, problem
      if (filterTake.current && n5) {
        try {
          curve = filterTake.current.finish(
            automatic ? take.span.length : now,
            automation?.Filterfrekvens,
            n5.cutoff,
          )
        } catch (error) {
          problem = (error as Error).message
        }
      }
      if (take.notes.length) {
        const { notes: added, kept } = auto
          ? quantizeNotes(take.notes, take.total, grid, p.bpm, take.span, true, drum)
          : { notes: take.notes, kept: 0 }
        const end = Math.max(0, ...added.map(([x, , len]) => x + len))
        const size = autoLength
          ? Math.min(maxBars, Math.max(1, Math.ceil((Math.max(end, now) - 1e-7) / steps))) * barLength(p)
          : beats
        commit(addNotes(take.previous, added), [], false, size)
        if (autoLength) page((shown) => Math.min(shown, size / barLength(p) - 1))
        message(
          'Tagningen innehåller ' +
            added.length +
            (added.length === 1 ? ' ton.' : ' toner.') +
            (take.limited ? ' MIDI-justeringen begränsades vid starten för att behålla tidiga anslag.' : '') +
            (take.full ? ' Klippet är fullt. Alla toner fick inte plats (512 toner).' : '') +
            (kept ? ' Snabba anslag behöll sin timing.' : '') +
            ' Ångra återställer klippet.',
        )
      } else {
        if (autoLength) page(0)
        message('Inga toner spelades in. Klippet är oförändrat.')
      }
      if (curve) {
        if (!take.notes.length) remember()
        setAutomation({ ...automation, Filterfrekvens: curve })
        message(
          (take.notes.length ? 'Toner och filterrörelse inspelade.' : 'Filterrörelse inspelad.') +
            (take.full ? ' Klippet är fullt. Alla toner fick inte plats.' : '') +
            ' Spara och välj Filterfrekvens i spårets automation.',
        )
      }
      if (problem)
        message(
          'Filterrörelsen sparades inte. ' +
            problem +
            (take.notes.length ? ' Tonerna finns kvar i utkastet.' : ''),
        )
    }
    cleanup()
    protect(false)
    run('idle')
  }
  // Finishing automatically must snapshot the same controls as the Stop button,
  // even when a patch changed after the animation loop was scheduled.
  const finish = useRef(stop)
  useLayoutEffect(() => {
    const active = document.activeElement
    if (recording && (active === document.body || active?.matches(':disabled'))) takeButton.current?.focus()
  }, [recording])
  useLayoutEffect(() => {
    finish.current = stop
  })
  function begin(take: boolean, jam = false) {
    const span = take && autoLength ? { offset: 0, length: maxSteps } : region
    const limit = take && autoLength ? maxSteps : total
    const keep = keptNotes(notesRef.current, take && replaceTake, span, limit)
    const capture = !!(take && n5 && armFilter)
    if (take && !capture && keep.length >= 512) {
      message('Klippet rymmer 512 toner. Välj Ny tagning eller skapa ett till klipp innan du spelar in.')
      return
    }
    cleanup()
    gesture.current++
    move(null)
    write(false)
    select([])
    message('')
    page(firstBar)
    jump(firstStep)
    const shift = take && midi.connected ? (midiAdjustment() * p.bpm) / 15000 : 0
    if (take) takeRef.current = new Take(span, limit, keep, shift, drum)
    // An armed pass monitors the knob directly. The saved curve is untouched
    // until Stop, including when a loading error or cancellation ends the pass.
    if (capture) filterTake.current = new FilterTake(at, span.length)
    const monitor = capture
      ? { ...channel, automation: { ...automation, Filterfrekvens: undefined } }
      : channel
    const backing = {
      ...p,
      tracks: target
        ? p.tracks.map((t) =>
            t.id !== channel.id
              ? t
              : {
                  ...monitor,
                  clips: !omit
                    ? channel.clips
                    : jam
                      ? channel.clips.map((c) => (c.id === omit ? editedClip(c, sound, p) : c))
                      : channel.clips.filter((c) => c.id !== omit),
                },
          )
        : [...p.tracks, monitor],
    }
    const endBeat = jam ? songEnd(backing) : 0
    const startBeat = jam && at >= endBeat ? 0 : at
    function failed() {
      cleanup()
      page(firstBar)
      run('idle')
      protect(false)
      fail()
    }
    let session: Session
    try {
      session = editorTransport(
        backing,
        () => (take && replaceTake ? { ...latest.current, notes: [] } : latest.current),
        startBeat,
        take || jam,
        !jam && countIn,
        take && click,
        failed,
        jam ? { offset: 0, length: (endBeat - startBeat) * 4 } : span,
        monitor,
        jam,
        omit,
      )
    } catch {
      // Creating the audio device itself can fail before the async start.
      failed()
      return
    }
    current.current = session
    if (session.player) session.player.onVoices = voicesOn
    run(take ? 'record' : jam ? 'jam' : 'play')
    protect(take)
    let last = -1
    const tick = () => {
      if (current.current !== session) return
      const time = session.time()
      if (jam) {
        if (time >= session.total) {
          stop(false)
          return
        }
        if (counter.current)
          counter.current.textContent = Number.isFinite(time)
            ? 'Takt ' + (1 + Math.floor((startBeat * 4 + Math.max(0, time)) / steps))
            : 'Laddar…'
        frame.current = requestAnimationFrame(tick)
        return
      }
      if (take && time >= span.length + Math.max(0, takeRef.current?.shift ?? shift)) {
        finish.current(true, undefined, true)
        return
      }
      const elapsed = Math.max(0, time)
      const x =
        (span.offset + (take ? Math.min(elapsed, span.length - 0.001) : elapsed % span.length)) % limit
      const i = Math.floor(x / steps)
      if (i !== last) {
        if (last !== -1) {
          gesture.current++
          move(null)
        }
        page(i)
        jump(i === firstBar ? firstStep : 0)
        last = i
      }
      if (line.current) line.current.style.left = ((x % steps) * 100) / steps + '%'
      if (counter.current)
        counter.current.textContent = !Number.isFinite(time)
          ? 'Laddar…'
          : time < 0
            ? 'Inräkning ' + Math.ceil(-time / (p.meter === '6/8' ? 2 : 4))
            : 'Takt ' + (i + 1) + ' · ' + (Math.floor(x % steps) + 1)
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }
  // Several key / MIDI events can arrive before React paints the next step.
  // Advance the cursor synchronously for both drum hits and pitched notes.
  let cursor = bar === firstBar && step === firstStep ? region.first : start + step
  function enter(n: number, power = drum && accent ? 1.4 : strength, stamp?: number, fromMidi = false) {
    if (current.current && takeRef.current) {
      const take = takeRef.current
      if (current.current.startNote(stamp, (time) => take.down(n, power, time, fromMidi))) scheduleView(n)
    } else if (stepping) {
      scheduleView(n)
      const x = audible(cursor) ? cursor : region.first
      if (x >= total) return
      const note = fit([x, n, drum ? 1 : duration])
      if (power !== 1) note[3] = power
      if (!commit(addNotes(notesRef.current, [note]))) return
      const advance = (x + stride) % total
      const next = audible(advance) ? advance : region.first
      cursor = next
      jump(Math.floor(next % steps))
      page(Math.floor(next / steps))
    }
  }
  function update(list: Note[], transform: (a: Note) => Note, strengthChange = false) {
    const replacements = new Map(list.map((note) => [note, transform(note)]))
    const result = notes.map((note) => replacements.get(note) ?? note)
    // Keep imported unisons, but never silently overwrite an occupied position.
    if (new Set(result.map(pair)).size < new Set(notes.map(pair)).size) {
      message('Två toner skulle hamna på samma plats. Välj ett annat steg eller finare rutnät.')
      return false
    }
    commit(result, [...replacements.values()], strengthChange)
    return true
  }
  function quantize() {
    if (!drum) {
      const list = (selected.length ? selected : notes).filter(([x]) => audible(x))
      if (!list.length) {
        message('Välj toner som hörs i klippet.')
        return
      }
      const result = quantizeNotes(list, total, grid, p.bpm, region)
      let index = 0
      if (update(list, () => result.notes[index++]) && result.kept)
        message('Snabba anslag behöll sin timing.')
      return
    }
    const hits = new Map<string, Note>()
    const hidden: Note[] = []
    for (const note of notes) {
      const [x, n, l, v] = note
      if (!audible(x)) {
        hidden.push(note)
        continue
      }
      const at = snapInClip(localTime(x), region.offset, region.length, total, grid)
      const hit: Note = [at, n, Math.max(0.01, Math.min(total - at, l)), v ?? 1]
      const key = pair(hit)
      if ((hit[3] ?? 1) > (hits.get(key)?.[3] ?? 0)) hits.set(key, hit)
    }
    if (!hits.size) return message('Inga slag hörs i klippet.')
    commit([...hidden, ...hits.values()])
    if (hidden.length + hits.size < notes.length)
      message('Samtidiga slag på samma trumma slogs ihop. Ångra återställer dem.')
  }
  function remove() {
    if (selected.length) commit(notes.filter((a) => !selected.includes(a)))
  }
  function duplicate() {
    if (!selected.length) return
    const left = Math.min(...selected.map((n) => n[0])),
      right = Math.max(...selected.map((n) => n[0] + n[2]))
    const delta = Math.ceil((right - left) / grid) * grid
    if (right + delta > total + 0.00001) {
      message('Kopian får inte plats. Förläng klippet först.')
      return
    }
    const extra = selected.map(([x, n, l, v]): Note => [x + delta, n, l, v ?? 1])
    const occupied = new Set(notes.map(pair))
    if (extra.some((n) => occupied.has(pair(n)))) {
      message('Kopian skulle hamna på befintliga toner. Flytta dem först.')
      return
    }
    if (notes.length + extra.length > 512) return message('Kopian ryms inte i klippet.')
    commit([...notes, ...extra], extra)
    navigate(Math.floor((left + delta) / steps))
  }
  const handleKey = useEffectEvent((e: KeyboardEvent) => {
    const k = e.key.toLowerCase(),
      ctrl = e.ctrlKey || e.metaKey
    if (
      (e.target instanceof HTMLSelectElement && !(ctrl && (k === 'z' || k === 'y'))) ||
      (e.target instanceof HTMLInputElement && e.target.type !== 'range')
    )
      return
    if (k === ' ' && !ctrl && e.target instanceof HTMLElement && e.target.matches('button:focus-visible'))
      return
    if (k === ' ' && !e.repeat) {
      e.preventDefault()
      if (mode !== 'idle') stop(recording, e.timeStamp)
      else if (ctrl || drum || notes.length) begin(ctrl)
      return
    }
    if (recording) return
    if (ctrl && k === 'enter' && !e.repeat && canSave) {
      e.preventDefault()
      stop()
      done(sound, instrument, automation)
      return
    }
    // Only the visible roll owns selection, duplication, deletion and arrows.
    // Undo/redo, playback, keyboard playing and step entry also work in N-5.
    if (n5 && panel && !(ctrl && (k === 'z' || k === 'y'))) {
      if (ctrl && (k === 'a' || k === 'd')) e.preventDefault()
      return
    }
    if (ctrl && ['a', 'z', 'y', 'd'].includes(k)) {
      e.preventDefault()
      // Drum cells do not show multi-selection. A hidden selection would
      // let Delete erase even hits in bars that are not on screen.
      if (k === 'a' && !drum) select(notes)
      if (k === 'z' || k === 'y') history(k === 'z' && !e.shiftKey)
      if (k === 'd') duplicate()
    }
    if (drum || !selected.length || e.target instanceof HTMLInputElement) return
    if (k === 'delete' || k === 'backspace') {
      e.preventDefault()
      remove()
    }
    if (k.startsWith('arrow')) {
      e.preventDefault()
      const dx = k === 'arrowleft' ? -grid : k === 'arrowright' ? grid : 0
      const dy = k === 'arrowup' ? 1 : k === 'arrowdown' ? -1 : 0
      if (
        selected.some(
          ([x, n, l]) =>
            (dx < 0 && x + dx < 0) ||
            (dx > 0 && x + dx + l > total + 1e-7) ||
            n + dy < minPitch ||
            n + dy > maxPitch,
        )
      ) {
        message('Markeringen kan inte flyttas längre åt det hållet.')
        return
      }
      if (update(selected, ([x, n, l, v]) => [x + dx, n + dy, l, v ?? 1]) && dy)
        showPitch(selected[0][1] + dy)
    }
  })
  useEffect(() => {
    const key = (e: KeyboardEvent) => handleKey(e)
    // A window switch can swallow the end of a slider drag. Ignore blur
    // between controls, which can occur at the beginning of a real drag.
    function endDrag() {
      mixerDrags.current.clear()
      sliderKey.current = null
      browsing.current = null
      velocityDrag.current = null
    }
    window.addEventListener('keydown', key)
    window.addEventListener('blur', endDrag)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('blur', endDrag)
    }
  }, [])
  function drag(e: PointerEvent<HTMLButtonElement>, note: Note) {
    if (recording || e.button !== 0) return
    e.stopPropagation()
    const el = e.currentTarget
    const id = ++gesture.current
    if (e.shiftKey) {
      select(selected.includes(note) ? selected.filter((a) => a !== note) : [...selected, note])
      return
    }
    select([note])
    velocity(note[3] ?? 1)
    const width = el.parentElement!.clientWidth / steps
    const height = el.parentElement!.getBoundingClientRect().height
    const resize = (e.target as HTMLElement).tagName === 'I'
    const [x, n, l, v] = note
    let next = note
    el.setPointerCapture(e.pointerId)
    el.onpointermove = (ev) => {
      if (gesture.current !== id) return
      const dx = (ev.clientX - e.clientX) / width,
        dy = Math.round((e.clientY - ev.clientY) / height)
      if (Math.abs(dx * width) < 3 && !dy) {
        next = note
        move(null)
        return
      }
      next = resize
        ? fit([x, n, Math.max(grid, snap(l + dx, grid)), v ?? 1])
        : [
            bound(snap(x + dx, grid), 0, Math.max(0, total - l)),
            bound(n + dy, Math.max(lowPitch, minPitch), Math.min(highPitch, maxPitch)),
            l,
            v ?? 1,
          ]
      move(next)
    }
    const clear = () => {
      el.onpointermove = el.onpointerup = el.onpointercancel = el.onlostpointercapture = null
      move(null)
    }
    el.onpointercancel = el.onlostpointercapture = clear
    el.onpointerup = () => {
      clear()
      // A shortcut (for example Ctrl+D) may have changed the notes during the drag.
      if (gesture.current !== id) return
      if (next !== note) {
        if (!update([note], () => next)) return
        navigate(Math.floor(next[0] / steps))
      }
      audition(next[1])
    }
  }
  function copyBar() {
    const dest = start + steps
    if (dest >= total || !copyInClip) return
    if (drum && dest + steps <= total) {
      if (commit(replaceBar(notes, dest, steps, barHits(notes, start, steps)))) navigate(bar + 1)
      return
    }
    const extra = notes
      .filter(([x]) => x >= start && x < dest && x + steps < total)
      .map(([x, n, l, v]) => fit([x + steps, n, l, v ?? 1]))
    if (commit([...notes.filter(([x]) => x < dest || x >= dest + steps), ...extra])) navigate(bar + 1)
  }
  function chooseBeat(i: number) {
    const phrase = beatPhrase(i, steps, p.meter === '6/8')
    if (!fullPattern) {
      if (completeBar) commit(replaceBar(notes, start, steps, phrase))
      return
    }
    const hits = Array.from({ length: bars }, (_, b) =>
      phrase.map(([x, n, l]): Note => [b * steps + x, n, l]),
    ).flat()
    commit(hits.filter(([x]) => x < total).map(fit))
  }
  function fit([x, n, l, v]: Note): Note {
    const length = Math.max(0.01, Math.min(l, total - x))
    return v === undefined ? [x, n, length] : [x, n, length, v]
  }
  function atCell(at: number, x: number) {
    // Keep even very late hits in the bar whose tools act on them.
    return drum ? drumColumn(at, steps, total) === x : Math.abs(at - x) < 1e-6
  }
  function toggle(n: number, x: number, emphasis: boolean) {
    const matches = ([at, pitch]: Note) => atCell(at, x) && pitch === n
    const here = notesRef.current.find(matches)
    if (here && !emphasis) {
      commit(notesRef.current.filter((a) => (drum ? !matches(a) : a !== here)))
      return
    }
    if (here && emphasis) {
      const power = (here[3] ?? 1) > 1 ? 1 : 1.4
      commit(notesRef.current.map((a) => (matches(a) ? [a[0], a[1], a[2], power] : a)))
      audition(n)
      return
    }
    const note = fit([x, n, drum ? 1 : duration, emphasis ? 1.4 : strength])
    commit([...notesRef.current, note], drum ? [] : [note])
    audition(n)
  }
  function paint(e: PointerEvent<HTMLButtonElement>, n: number, x: number) {
    if (!drum || recording || e.button !== 0) return
    const el = e.currentTarget
    const isAccent = e.shiftKey || accent
    const add = isAccent || !notes.some(([at, k]) => atCell(at, x) && k === n)
    const before = notesRef.current
    toggle(n, x, isAccent)
    if (notesRef.current === before) return
    // The first cell owns the undo entry. Never continue a stroke after another edit.
    const id = gesture.current
    let last = x
    el.setPointerCapture(e.pointerId)
    el.onpointermove = (ev) => {
      if (gesture.current !== id) return
      const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-pos]')
      if (!target || Number(target.dataset.row) !== n) return
      const to = Number(target.dataset.pos)
      if (to === last || to >= total) return
      const direction = Math.sign(to - last)
      const list = [...notesRef.current]
      while (last !== to) {
        const i = last + direction
        const matches = ([at, k]: Note) => k === n && atCell(at, i)
        if (add && !list.some(matches)) {
          if (list.length >= 512) {
            message('Klippet rymmer 512 toner. Skapa ett till klipp för fler.')
            break
          }
          list.push([i, n, 1, isAccent ? 1.4 : 1])
        } else if (!add || isAccent) {
          for (let j = list.length - 1; j >= 0; j--) {
            if (!matches(list[j])) continue
            if (add) list[j] = [list[j][0], n, list[j][2], 1.4]
            else list.splice(j, 1)
          }
        }
        last = i
      }
      publish(list)
    }
    el.onlostpointercapture = () => {
      el.onpointermove = null
    }
  }
  const draft = recording ? takeRef.current : null
  const activeNotes = draft ? [...draft.previous, ...draft.notes] : notes
  const hitsByPitch = new Map<number, number>()
  const byPitch = new Map<number, Note[]>()
  let inside = 0
  if (!drum) {
    for (let i = 0; i < steps; i++) if (autoLength || audible(start + i)) inside |= 1 << i
    for (const a of activeNotes) {
      const [x, n, len] = a
      if (x + len <= start || x >= start + steps) continue
      const group = byPitch.get(n)
      if (group) group.push(a)
      else byPitch.set(n, [a])
      const col = Math.round(x) - start
      if (col >= 0 && col < steps && atCell(x, start + col))
        hitsByPitch.set(n, (hitsByPitch.get(n) ?? 0) | (1 << col))
    }
  }
  // Keep the 25-key view near notes from larger USB keyboards.
  const octaves = Array.from({ length: 8 }, (_, i) => i + firstOctave)
  const localHeld = useRef(new Set<number>())
  function showPitch(n: number) {
    if (localHeld.current.size) return
    if (n < lowPitch || n > highPitch)
      oct(bound(octave + Math.floor((n - base - 1) / 12), firstOctave, firstOctave + 7))
  }
  const midi = useMidi(
    sound,
    p,
    (n, v, stamp) => {
      if (!drum) showPitch(n)
      enter(n, v, stamp, true)
    },
    (n, stamp) => noteOff(n, stamp, true),
    message,
    fail,
    recording,
    input,
    sessionId,
  )
  const locked = mode !== 'idle'
  const canSave = !!notes.length || (!initial && (!!n5 || (!instrument && !!target?.instrument)))
  function updateDefaultName(next?: N5Patch) {
    if (initial) return
    if (next && [preset?.name, voice, names[kind] + ' 01'].includes(name)) rename('N-5')
    if (!next && name === 'N-5') rename(voice || preset?.name || names[kind] + ' 01')
  }
  function changeN5(next: N5Patch, key: string) {
    if (filterTake.current && current.current && n5) {
      if (key === 'cutoff') {
        if (filterTake.current.move(current.current.noteTime(), next.cutoff)) setLiveCutoff(next.cutoff)
        return
      }
      if (key !== 'preset') next = { ...next, cutoff: n5.cutoff }
    }
    adjust(() => {
      if (key === 'preset') setInstrumentBase(next)
      setInstrument(compactN5(next))
    })
  }
  function switchN5(next?: N5Patch) {
    updateDefaultName(next)
    stop()
    remember()
    showStudio(null)
    setInstrumentBase(next)
    setInstrument(next)
    setPanel(!!next)
  }

  return (
    <div
      className={'editor ' + (drum ? 'machine' : 'roll')}
      style={tint(kind)}
      onPointerDownCapture={(e) => {
        if (e.button !== 0) return
        sliderKey.current = null
        browsing.current = null
        if (e.target instanceof HTMLInputElement && e.target.type === 'range')
          mixerDrags.current.set(e.pointerId, {
            slider: e.target,
            moving: false,
            changing: false,
          })
      }}
      onKeyDownCapture={(e) => {
        const slider = e.target
        if (!(slider instanceof HTMLInputElement) || slider.type !== 'range') return
        if (!/^(Arrow(Left|Right|Up|Down)|Page(Up|Down)|Home|End)$/.test(e.key)) return
        const held = sliderKey.current
        if (e.repeat && !held && slider.closest('[data-param="cutoff"]')) {
          e.preventDefault()
          return
        }
        if (!e.repeat || held?.slider !== slider || held.key !== e.key)
          sliderKey.current = {
            slider,
            key: e.key,
            moving: false,
            changing: false,
          }
      }}
      onKeyUpCapture={(e) => {
        if (sliderKey.current?.key === e.key) sliderKey.current = null
      }}
      onBlurCapture={() => {
        sliderKey.current = null
      }}
      onChangeCapture={(e) => {
        // Tab can move to another control while the pointer is still down.
        for (const drag of mixerDrags.current.values()) drag.changing = drag.slider === e.target
        if (sliderKey.current) sliderKey.current.changing = sliderKey.current.slider === e.target
      }}
      onChange={() => {
        for (const drag of mixerDrags.current.values()) drag.changing = false
        if (sliderKey.current) sliderKey.current.changing = false
      }}
      onPointerUpCapture={(e) => {
        mixerDrags.current.delete(e.pointerId)
      }}
      onPointerCancelCapture={(e) => {
        mixerDrags.current.delete(e.pointerId)
      }}
      onLostPointerCapture={(e) => {
        mixerDrags.current.delete(e.pointerId)
      }}
    >
      <div className="edTop">
        {!drum && !sampler && (
          <button
            className="n5Choice"
            ref={n5Button}
            aria-label="N-5"
            title="Najad N-5 · Spårinstrument"
            aria-expanded={!!n5 && panel}
            aria-pressed={!!n5}
            disabled={locked && !n5}
            onClick={() => (n5 ? setPanel(!panel) : switchN5(n5Presets[0].patch))}
          >
            N-5 {n5 && (panel ? '· Visa noter' : '· Visa panel')}
          </button>
        )}
        {n5 ? (
          <button
            disabled={locked}
            onClick={() => {
              n5Button.current?.focus()
              switchN5()
            }}
            title="Återgå till de sparade klangvalen för varje klipp på spåret"
          >
            Använd klippklanger
          </button>
        ) : sampler ? (
          <>
            <b title={sampler.name} className="sampleName">
              {sampler.name}
            </b>
            <label>
              Grundton
              <select
                aria-label="Grundton"
                value={sampler.root}
                disabled={locked}
                onChange={(e) => custom({ ...sampler, root: +e.target.value })}
              >
                {Array.from({ length: 73 }, (_, i) => (
                  <option key={i} value={24 + i}>
                    {noteName(24 + i)}
                  </option>
                ))}
              </select>
            </label>
            <button
              aria-pressed={sampler.loop}
              disabled={locked}
              onClick={() => custom({ ...sampler, loop: !sampler.loop })}
            >
              Loopa ljud
            </button>
          </>
        ) : (
          <select
            aria-label="Instrument"
            disabled={recording}
            value={voice}
            onKeyDown={(e) => {
              if (!drum && !browsing.current && /^(Arrow|Page|Home|End)/.test(e.key))
                browsing.current = {
                  start: snapshot(),
                  kind,
                  name,
                  past: previous.current,
                  future: future.current,
                }
            }}
            onBlur={() => {
              browsing.current = null
            }}
            onChange={(e) => chooseInstrument(e.target.value)}
          >
            {(defaultKind <= 3 || !(initial?.voice || preset?.voice)) && (
              <option value="">{names[Math.min(3, defaultKind)]} · Klassisk</option>
            )}
            {!drum && <option value={synthVoice}>Syntstudio</option>}
            {Array.from(new Set(voices.filter((v) => (v.kind === 0) === drum).map((v) => v.category))).map(
              (c) => (
                <optgroup key={c} label={c}>
                  {voices
                    .filter((v) => v.category === c)
                    .map((v) => (
                      <option key={v.name}>{v.name}</option>
                    ))}
                </optgroup>
              ),
            )}
          </select>
        )}
        {!drum && !sampler && !n5 && (
          <button
            ref={studioButton}
            aria-expanded={!!studio}
            aria-controls={studio ? 'synth-studio' : undefined}
            onClick={() => showStudio(studio ? null : 'button')}
          >
            <SlidersHorizontal size={16} />
            Syntstudio
          </button>
        )}
        {!n5 && preset && !sampler && !preset.synth && (
          <button
            disabled={recording || !!notes.length}
            onClick={() => {
              commit(preset.notes!.filter(([at]) => at < total).map(fit))
              if (!synth) {
                pick(preset.voice!)
                rename(preset.name)
              }
            }}
          >
            Exempel
          </button>
        )}
        <label>
          Volym
          <Range label="Instrumentvolym" value={level} set={(v) => adjust(() => volume(v))} />
        </label>
        {!n5 && (
          <label>
            Klang
            <Range label="Klang" value={tone} set={(v) => adjust(() => filter(v))} />
          </label>
        )}
        {drum ? (
          <label>
            Swing
            <Range label="Swing" value={swing} set={(v) => adjust(() => groove(v))} />
          </label>
        ) : (
          <label>
            Oktav
            <select
              aria-label="Oktav"
              value={octave}
              disabled={recording}
              onChange={(e) => oct(+e.target.value)}
            >
              {octaves.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        )}
        <input aria-label="Klippnamn" maxLength={50} value={name} onChange={(e) => rename(e.target.value)} />
      </div>
      <div className="edTransport">
        <button
          ref={takeButton}
          className="take"
          aria-label={recording ? 'Avsluta tagning' : 'Spela in instrument'}
          aria-pressed={recording}
          disabled={playing}
          onClick={(e) => (recording ? stop(true, e.timeStamp) : begin(true))}
        >
          <i />
          {recording ? 'Avsluta tagning' : 'Spela in'}
        </button>
        {n5 && (
          <button
            disabled={locked}
            aria-pressed={armFilter}
            title="Spela in Filterfrekvens eller Ljushet från första rörelsen till stopp. Det aktiverar spårets filterkurva."
            onClick={() => setArmFilter(!armFilter)}
          >
            Spela in filter
          </button>
        )}
        {n5 && recording && (
          <button
            ref={cancelButton}
            onClick={() => {
              takeButton.current?.focus()
              stop(false)
              message('Tagningen avbröts. Inga nya toner eller filterrörelser sparades.')
            }}
          >
            Avbryt tagning
          </button>
        )}
        <button
          disabled={recording || mode === 'jam' || (!drum && !notes.length)}
          onClick={() => (playing ? stop() : begin(false))}
        >
          {playing ? <Square /> : <Play />}
          {mode === 'play' ? 'Stoppa' : 'Lyssna'}
          <Repeat2 />
        </button>
        {!!songEnd(p) && (
          <button
            disabled={locked && mode !== 'jam'}
            aria-pressed={mode === 'jam'}
            onClick={() => (mode === 'jam' ? stop() : begin(false, true))}
            title="Spela fritt med låten från markören utan att spara toner"
          >
            {mode === 'jam' ? 'Stoppa låten' : 'Spela med låten'}
          </button>
        )}
        <span ref={counter} className={recording ? 'redTime' : ''}>
          {locked ? 'Laddar…' : p.bpm + ' BPM · ' + (p.meter ?? '4/4')}
        </span>
        <Btn
          label="Metronom vid inspelning"
          disabled={locked}
          aria-pressed={click}
          onClick={() => metro(!click)}
        >
          <Metronome />
        </Btn>
        <button aria-pressed={countIn} disabled={locked} onClick={() => count(!countIn)}>
          Inräkning
        </button>
        <button
          aria-pressed={auto}
          disabled={locked}
          title="Anpassa nya toner till rutnätet"
          onClick={() => align(!auto)}
        >
          Auto-kvantisera
        </button>
        <button
          aria-pressed={stepping}
          disabled={locked || !canStep}
          title={drum ? 'Steglängden följer kvantiseringen, som minst 1/16.' : undefined}
          onClick={() => write(!writing)}
        >
          Steginmatning{stepping ? ' · ' + (step + 1) : ''}
        </button>
      </div>
      <Keyboard
        sessionId={sessionId}
        audition={n5 ? n5AuditionMs(n5) : undefined}
        power={drum && accent ? 1.4 : strength}
        input={input}
        midiKeys={midi.keys}
        sound={sound}
        p={p}
        base={base}
        enter={(n, stamp) => {
          localHeld.current.add(n)
          enter(n, undefined, stamp)
        }}
        leave={(n, stamp) => {
          localHeld.current.delete(n)
          noteOff(n, stamp)
        }}
        fail={fail}
      />
      {n5 && panel ? (
        <>
          <N5Panel
            base={instrumentBase ?? n5}
            patch={liveCutoff === undefined ? n5 : { ...n5, cutoff: liveCutoff }}
            mask={mask}
            track={trackName}
            change={changeN5}
          />
          <div className="editTools n5History">
            <Btn
              label="Ångra N-5"
              disabled={!previous.current.length || recording}
              onClick={() => history(true)}
            >
              <Undo2 /> Ångra
            </Btn>
            <Btn
              label="Gör om N-5"
              disabled={!future.current.length || recording}
              onClick={() => history(false)}
            >
              <Redo2 /> Gör om
            </Btn>
            <button
              onClick={() => {
                n5Button.current?.focus()
                setPanel(false)
              }}
            >
              Redigera noter · {notes.length}
            </button>
            {automation?.Filterfrekvens && (
              <span>
                Filterkurva · {automation.Filterfrekvens.disabled ? 'av' : 'på'} ·{' '}
                {automation.Filterfrekvens.points.length} punkter
              </span>
            )}
          </div>
        </>
      ) : (
        <>
          {studio && (
            <SynthStudio
              focusTrial={studio === 'button'}
              patch={synth?.patch}
              change={chooseSynth}
              disabled={recording}
              close={() => {
                showStudio(null)
                studioButton.current?.focus()
              }}
              audition={(patch) =>
                audition(bound(base + 12, minPitch, maxPitch), {
                  ...sound,
                  voice: synthVoice,
                  synth: patch,
                })
              }
            />
          )}
          <div className="editTools" ref={noteTools}>
            <Btn
              data-history="undo"
              label="Ångra toner"
              disabled={!previous.current.length || recording}
              onClick={() => history(true)}
            >
              <Undo2 />
            </Btn>
            <Btn
              data-history="redo"
              label="Gör om toner"
              disabled={!future.current.length || recording}
              onClick={() => history(false)}
            >
              <Redo2 />
            </Btn>
            <i />
            {drum ? (
              <>
                <select
                  disabled={recording || (!fullPattern && !completeBar)}
                  aria-label="Välj trummönster"
                  title={
                    fullPattern
                      ? 'Ersätt hela mönstret'
                      : completeBar
                        ? 'Ersätt denna takt'
                        : 'Välj en hel takt inuti klippet'
                  }
                  value=""
                  onChange={(e) => chooseBeat(+e.target.value)}
                >
                  <option disabled value="">
                    Färdiga beats
                  </option>
                  {beatNames.map((s, i) => (
                    <option value={i} key={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button aria-pressed={accent} disabled={recording} onClick={() => stress(!accent)}>
                  Accent
                </button>
              </>
            ) : (
              <>
                <Btn label="Duplicera toner" disabled={recording || !selected.length} onClick={duplicate}>
                  <Copy />
                </Btn>
                <Btn label="Ta bort toner" disabled={recording || !selected.length} onClick={remove}>
                  <Trash2 />
                </Btn>
                <label>
                  Längd
                  <select
                    aria-label="Notlängd"
                    disabled={recording}
                    value={duration}
                    onChange={(e) => {
                      const d = +e.target.value
                      size(d)
                      if (selected.length) update(selected, ([x, n, , v]) => fit([x, n, d, v ?? 1]))
                    }}
                  >
                    {[1, 2, 4, 8].map((n) => (
                      <option value={n} key={n}>
                        1/{16 / n}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Styrka
                  <input
                    type="range"
                    min="1"
                    max="150"
                    aria-label="Anslagsstyrka"
                    onPointerDown={() => {
                      velocityDrag.current = []
                    }}
                    onLostPointerCapture={() => {
                      velocityDrag.current = null
                    }}
                    onBlur={() => {
                      velocityDrag.current = null
                    }}
                    disabled={recording}
                    value={Math.round(strength * 100)}
                    style={
                      {
                        '--value': (strength / 1.5) * 100 + '%',
                      } as CSSProperties
                    }
                    onChange={(e) => {
                      const v = +e.target.value / 100
                      velocity(v)
                      if (selected.length) update(selected, ([x, n, l]) => [x, n, l, v], true)
                    }}
                  />
                  {Math.round(strength * 100)} %
                </label>
              </>
            )}
            <i />
            <select
              aria-label="Kvantisering"
              disabled={recording}
              value={grid}
              onChange={(e) => divide(+e.target.value)}
            >
              {[0.5, 1, 2, 4].map((n) => (
                <option key={n} value={n}>
                  1/{16 / n}
                </option>
              ))}
            </select>
            <button disabled={!notes.length || recording} onClick={quantize}>
              Kvantisera
            </button>
            <button
              disabled={!notes.length || recording}
              onClick={() => {
                commit([])
                jump(firstStep)
                page(firstBar)
              }}
            >
              Rensa
            </button>
            {drum && (
              <BeatButtons
                panel={beatPanel}
                recording={recording}
                change={(next) => {
                  openPanel(next)
                  message('')
                }}
              />
            )}
          </div>
          <div className="barTools">
            <select
              aria-label="Klippets längd"
              disabled={locked}
              value={autoLength ? 'auto' : beats}
              onChange={(e) => {
                if (e.target.value === 'auto') {
                  remember()
                  followPlaying(true)
                  return
                }
                const b = +e.target.value
                if (notes.some(([x, , l]) => x >= b * 4 || (!drum && x + l > b * 4 + 0.001))) {
                  message('Flytta eller ta bort toner som ligger utanför den nya längden först.')
                  return
                }
                if (commit(notes, [], false, b)) followPlaying(false)
              }}
            >
              {!initial && !drum && !notes.length && (
                <option value="auto">Auto · upp till {maxBars} takter</option>
              )}
              {Array.from(
                new Set(
                  [1, 2, 3, 4, 5, 6, 7, 8]
                    .map((n) => n * barLength(p))
                    .filter((n) => n <= 32)
                    .concat(beats),
                ),
              )
                .sort((a, b) => a - b)
                .map((b) => (
                  <option key={b} value={b}>
                    {Number.isInteger(b / barLength(p))
                      ? b / barLength(p) + (b === barLength(p) ? ' takt' : ' takter')
                      : b + ' slag'}
                  </option>
                ))}
            </select>
            {!!notes.length && (
              <select
                aria-label="Inspelningssätt"
                title={
                  replaceTake
                    ? 'Ersätt tonerna i klippet om du spelar något'
                    : 'Spela tillsammans med de befintliga tonerna'
                }
                value={replaceTake ? 'replace' : 'layer'}
                disabled={locked}
                onChange={(e) => replacePlaying(e.target.value === 'replace')}
              >
                <option value="layer">Pålägg</option>
                <option value="replace">Ny tagning</option>
              </select>
            )}
            {Array.from({ length: displayBars }, (_, i) => (
              <Btn
                key={i}
                disabled={locked}
                label={'Takt ' + (i + 1)}
                aria-pressed={bar === i}
                onClick={() => {
                  gesture.current++
                  move(null)
                  page(i)
                  jump(i === firstBar ? firstStep : 0)
                  select([])
                }}
              >
                {i + 1}
              </Btn>
            ))}
            {guide.toggle}
            <button
              className="copyBar"
              disabled={locked || bar + 1 >= bars || !copyInClip}
              title={
                copyInClip
                  ? 'Ersätt nästa takt med en kopia'
                  : 'Båda takterna och de berörda tonerna måste rymmas i klippet.'
              }
              onClick={copyBar}
            >
              <Copy />
              Kopiera till nästa takt
            </button>
          </div>
          {guide.controls}
          {drum &&
            beatPanel &&
            !recording &&
            (beatPanel === 'mix' ? (
              <DrumMix
                sound={sound}
                p={p}
                setLevels={(v) => adjust(() => gains(v))}
                setPan={(v) => adjust(() => setPan(v))}
                reset={() =>
                  adjust(() => {
                    gains(pads.map(() => 1))
                    setPan(pads.map(() => 0))
                  })
                }
                audition={audition}
              />
            ) : (
              <BeatTools
                panel={beatPanel}
                notes={notes}
                start={start}
                steps={steps}
                meter={p.meter ?? '4/4'}
                complete={completeBar}
                playing={playing}
                commit={commit}
                message={message}
              />
            ))}
          <div className="noteViewport" ref={matrix}>
            <div className="noteCanvas">
              <div className="editRow stepRuler">
                <span>{drum ? 'Ljud per rad' : 'Ton'}</span>
                <div className="stepLine">
                  {Array.from({ length: steps }, (_, i) => (
                    <small key={i}>{i + 1}</small>
                  ))}
                </div>
              </div>
              {rows.map((n, r) => (
                <div
                  className={
                    'editRow ' +
                    (!drum && [1, 3, 6, 8, 10].includes((n + transpose(p) + 12) % 12) ? 'blackRow' : '')
                  }
                  data-note={n}
                  key={n}
                >
                  <span>
                    <button className="rowName" onClick={() => audition(n)}>
                      {labels[r]}
                    </button>
                    {drum && (
                      <>
                        <select
                          aria-label={'Ljud för ' + pads[n]}
                          disabled={recording}
                          value={drums[n]}
                          onChange={(e) => {
                            const next = drums.map((d, i) => (i === n ? e.target.value : d))
                            adjust(() => kit(next))
                            audition(n, { ...sound, drums: next })
                          }}
                        >
                          <option value="">Trumset</option>
                          <PersonalDrums p={p} />
                          {oneShots.map((s) => (
                            <option key={s.file} value={s.file}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <Btn
                          label={'Tysta ' + pads[n]}
                          disabled={recording}
                          aria-pressed={!levels[n]}
                          onClick={() =>
                            adjust(() =>
                              gains(levels.map((v, i) => (i === n ? (v ? 0 : lastHeard.current[i]) : v))),
                            )
                          }
                        >
                          {levels[n] ? <Volume2 /> : <VolumeX />}
                        </Btn>
                      </>
                    )}
                  </span>
                  <div
                    className="stepLine"
                    onClick={
                      drum
                        ? undefined
                        : (e) => {
                            const cell = e.target
                            if (
                              !recording &&
                              cell instanceof HTMLButtonElement &&
                              cell.dataset.pos !== undefined
                            )
                              toggle(n, Number(cell.dataset.pos), false)
                          }
                    }
                  >
                    {!drum ? (
                      <PitchCells
                        n={n}
                        label={labels[r]}
                        start={start}
                        steps={steps}
                        total={displayTotal}
                        now={stepping ? step : -1}
                        hits={hitsByPitch.get(n) ?? 0}
                        inside={inside}
                        pitch={bound(n + transpose(p), 0, 127)}
                        columns={guide.columns}
                        inScale={guide.inScale(bound(n + transpose(p), 0, 127))}
                        recording={recording || n < minPitch || n > maxPitch}
                      />
                    ) : (
                      Array.from({ length: steps }, (_, i) => {
                        const x = start + i
                        const hit = activeNotes.find(([at, k]) => atCell(at, x) && k === n)
                        const velocity = drum && hit ? Math.round((hit[3] ?? 1) * 100) : undefined
                        return (
                          <Btn
                            key={i}
                            label={labels[r] + ', steg ' + (i + 1)}
                            title={
                              labels[r] + ', steg ' + (i + 1) + (velocity ? ' · ' + velocity + ' %' : '')
                            }
                            aria-description={velocity ? 'Anslag ' + velocity + ' %' : undefined}
                            data-pos={x}
                            data-row={n}
                            style={
                              velocity
                                ? ({
                                    opacity: audible(x) ? undefined : 0.4,
                                    '--attack': velocity * 0.56 + '%',
                                  } as CSSProperties)
                                : audible(x)
                                  ? undefined
                                  : { opacity: 0.4 }
                            }
                            disabled={recording || x >= total}
                            aria-pressed={!!hit}
                            className={
                              'cell ' +
                              (stepping && step === i ? 'now ' : '') +
                              (drum && hit && (hit[3] ?? 1) > 1 ? 'strong' : '')
                            }
                            onPointerDown={(e) => paint(e, n, x)}
                            onClick={(e) => {
                              if (!drum || e.detail === 0) toggle(n, x, drum && (accent || e.shiftKey))
                            }}
                          />
                        )
                      })
                    )}
                    {!drum &&
                      byPitch.get(n)?.map((a, i) => {
                        const [x, pitch, len, v = 1] = a
                        if (pitch !== n || x + len <= start || x >= start + steps) return null
                        const [gx, gn, gl] = ghost && selected[0] === a ? ghost : a
                        const left = Math.max(0, gx - start)
                        return (
                          <button
                            key={i}
                            className={'noteBlock ' + (selected.includes(a) ? 'picked' : '')}
                            aria-label={'Ton ' + labels[r] + ', steg ' + (x + 1).toFixed(2)}
                            disabled={recording}
                            title={labels[r] + ' · ' + Math.round(v * 100) + ' %'}
                            style={{
                              left: (left * 100) / steps + '%',
                              width:
                                Math.max(0.3, ((Math.min(steps, gx - start + gl) - left) * 100) / steps) +
                                '%',
                              transform: 'translateY(' + (n - gn) * 100 + '%)',
                              opacity: autoLength || audible(gx) ? 0.45 + v * 0.36 : 0.35,
                            }}
                            onPointerDown={(e) => drag(e, a)}
                            onDoubleClick={() => commit(notes.filter((b) => b !== a))}
                            onClick={(e) => {
                              if (e.detail === 0) {
                                select([a])
                                audition(n)
                              }
                            }}
                          >
                            <i title="Dra för att ändra längd" />
                          </button>
                        )
                      })}
                  </div>
                </div>
              ))}
              <div className="editorGuide">
                {locked && <div ref={line} className={recording ? 'live' : ''} />}
              </div>
            </div>
          </div>
        </>
      )}
      <div className="edBottom">
        {midi.controls}
        {target && !(panel && n5) && (
          <b className="playingOn" title={trackName}>
            {trackName}
          </b>
        )}
        <span role="status">
          {recording
            ? draft?.full
              ? 'Klippet är fullt. Alla toner fick inte plats (512 toner).'
              : filterTake.current
                ? 'Spela toner eller ändra Filterfrekvens eller Ljushet efter inräkning. Avsluta för att behålla.'
                : autoLength
                  ? 'Spela fritt i upp till ' + maxBars + ' takter. Avsluta när du är klar.'
                  : replaceTake
                    ? 'En ny tagning ersätter tonerna i klippet. Du kan ångra.'
                    : 'Spela med tangenterna. Tagningen läggs till i klippet.'
            : status ||
              (muted(channel, p)
                ? 'Spåret är tyst. Kontrollera Tyst och Solo i mixern.'
                : n5 && panel
                  ? armFilter
                    ? 'Tryck Spela in. Från första filterrörelsen till stopp ersätts kurvan och aktiveras.'
                    : automation?.Filterfrekvens && !automation.Filterfrekvens.disabled
                      ? 'Filterkurvan styr uppspelningen. Ändra den i spårets automation.'
                      : 'Spela med bokstavstangenterna. Dra en ratt uppåt eller åt höger för att öka.'
                  : hint)}
        </span>
        <button
          className="primary"
          disabled={!canSave || recording}
          title="Godkänn klippet (Ctrl + Enter). Ctrl + S sparar projektfilen när rutan är stängd."
          onClick={() => {
            stop()
            done(sound, instrument, automation)
          }}
        >
          {!notes.length && canSave
            ? target
              ? 'Spara spårklang'
              : 'Skapa N-5-spår'
            : initial
              ? 'Spara ändringar'
              : destination
                ? 'Lägg till på ' + destination
                : 'Lägg till i låten'}
        </button>
      </div>
    </div>
  )
}
