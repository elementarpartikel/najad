import { useEffect, useEffectEvent, useRef, useState, type PointerEvent, type CSSProperties } from 'react'
import { Play, Square, Undo2, Redo2, Copy, Trash2, Metronome, Repeat2, Volume2, VolumeX } from 'lucide-react'
import { Btn, Range, tint, Keyboard } from './components'
import { patternTitle } from './patternTitle'
import {
  type Note,
  type Sound,
  type Song,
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
import { press, editorTransport, quiet } from './audio'
import { BeatButtons, BeatTools, type BeatPanel } from './beatPanel'
import { barHits, drumColumn, replaceBar, wholeBar } from './beats'
import { DrumMix, PersonalDrums } from './drumMix'

import { useMidi } from './midi'
type Session = ReturnType<typeof editorTransport>
type Edit = {
  notes: Note[]
  beats: number
  voice: string
  drums: string[]
  levels: number[]
  pan: number[]
  lastHeard: number[]
  swing: number
  tone: number
  level: number
}
const beatNames = ['Hiphop', 'House', 'Trap', 'Avslappnat']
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
const snap = (x: number, grid: number) => Math.round(x / grid) * grid
// A trim can start between steps. Search both sides of the loop, since a
// pattern need not be a multiple of the chosen grid. Preserve the original
// onset if the slice has no grid point at all.
function snapInClip(time: number, offset: number, length: number, total: number, grid: number) {
  const at = offset + time
  let pos = at % total
  let distance = Infinity
  for (const base of [0, total]) {
    const first = Math.ceil(Math.max(0, offset - base) / grid) * grid
    const last = (Math.ceil(Math.min(total, offset + length - base) / grid) - 1) * grid
    if (first > last) continue
    const candidate = bound(snap(at - base, grid), first, last)
    const delta = Math.abs(base + candidate - at)
    if (delta <= distance) {
      pos = candidate
      distance = delta
    }
  }
  return pos
}
const pair = (n: Note) => n[0] + '-' + n[1]
function merge(prev: Note[], updates: Note[]) {
  // Replace only the onsets being recorded. Imported unisons elsewhere must survive.
  const byKey = new Map(updates.map((n) => [pair(n), n]))
  return [...prev.filter((n) => !byKey.has(pair(n))), ...byKey.values()]
}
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
}: {
  p: Song
  kind: number
  done: (s: Sound) => void
  initial?: Sound
  segment?: { offset: number; len: number }
  preset?: Sound
  at: number
  omit?: string
  protect: (v: boolean) => void
  dirty: (v: boolean) => void
  destination?: string
}) {
  const [sampler, custom] = useState(initial?.sampler ?? preset?.sampler)
  const [voice, pick] = useState(initial?.voice || preset?.voice || '')
  const kind = voiceByName.get(voice)?.kind ?? defaultKind,
    drum = kind === 0
  const [name, rename] = useState(
    () => (initial && patternTitle(initial, p)) || preset?.name || names[kind] + ' 01',
  )
  const [level, volume] = useState(initial?.level ?? 1),
    [tone, filter] = useState(initial?.tone ?? 1)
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
  // Keep the 25-key keyboard C-based. Extend the roll at both ends to show all MIDI pitches.
  const firstOctave = kind === 1 ? -2 : -3
  const octave = bound(octaveChoice, firstOctave, firstOctave + 7)
  const base = (octave - firstOctave + 1) * 12 - transpose(p)
  const lowPitch = octave === firstOctave ? 0 : base
  const highPitch = octave === firstOctave + 7 ? 127 : base + 24
  const steps = barLength(p) * 4
  const [beats, length] = useState(initial?.beats ?? barLength(p) * 2)
  const total = beats * 4,
    bars = Math.ceil(total / steps)
  // The timeline can play a slice of a pattern, including across a loop boundary.
  // A full clip follows changes to the pattern length, just as on save.
  function regionFor(b: number) {
    const full = !segment || (segment.offset === 0 && segment.len === initial?.beats)
    const offset = full ? 0 : (segment.offset * 4) % (b * 4)
    const length = full ? b * 4 : Math.min(segment.len, b) * 4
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
  const [notes, set] = useState<Note[]>(initial?.notes ?? [])
  const [bar, page] = useState(firstBar),
    [step, jump] = useState(firstStep),
    start = bar * steps
  const completeBar = wholeBar(start, steps, total, region)
  const stepping = writing && canStep
  // After a meter change the last bar can be shorter than the current step.
  function navigate(next: number) {
    page(next)
    if (next !== bar) jump(0)
  }
  const [selected, select] = useState<Note[]>([])
  const [ghost, move] = useState<Note | null>(null)
  const [, refresh] = useState(0)
  const [mode, run] = useState<'idle' | 'play' | 'record'>('idle')
  const recording = mode === 'record',
    playing = mode === 'play'
  const previous = useRef<Edit[]>([]),
    future = useRef<Edit[]>([])
  const gesture = useRef(0)
  const velocityDrag = useRef<Note[] | null>(null)
  const mixerDrag = useRef<'idle' | 'start' | 'moving'>('idle')
  const matrix = useRef<HTMLDivElement>(null),
    line = useRef<HTMLDivElement>(null),
    counter = useRef<HTMLSpanElement>(null)
  const current = useRef<Session | null>(null),
    frame = useRef(0)
  const held = useRef(new Map<number, { time: number; power: number }>()),
    recorded = useRef<Note[]>([]),
    overflow = useRef(false)
  const notesRef = useRef(notes)
  const sound: Sound = {
    kind,
    voice: voice || undefined,
    sampler,
    name: name.trim() || names[kind],
    category: voiceByName.get(voice)?.category ?? names[kind],
    notes,
    beats,
    level,
    tone,
    ...(drum ? { swing, drums, drumLevels: levels } : {}),
    ...(drum && pan.some((v) => v !== 0) ? { drumPan: pan } : {}),
  }
  const original = useRef(JSON.stringify(sound))
  useEffect(() => {
    dirty(JSON.stringify(sound) !== original.current)
  }, [notes, voice, beats, name, level, tone, drums, swing, levels, pan, sampler])
  const latest = useRef(sound)
  latest.current = sound
  const rows = drum
    ? [0, 1, 2, 3, 4]
    : Array.from({ length: highPitch - lowPitch + 1 }, (_, i) => highPitch - i)
  const labels = drum ? pads : rows.map((n) => noteName(n + transpose(p)))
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
  }, [bar, base])
  function cleanup() {
    cancelAnimationFrame(frame.current)
    current.current?.stop()
    current.current = null
    held.current.clear()
  }
  useEffect(
    () => () => {
      cleanup()
      quiet()
      protect(false)
    },
    [],
  )
  function fail() {
    message('Ljudet kunde inte spelas. Kontrollera ljudenheten och offlinestatusen.')
  }
  function audition(n: number, s = sound) {
    const release = press(s, p, n, fail)
    window.setTimeout(release, 190)
  }
  function publish(list: Note[], selection: Note[] = []) {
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
      notes: notesRef.current,
      beats,
      voice,
      drums,
      levels,
      pan,
      lastHeard: lastHeard.current,
      swing,
      tone,
      level,
    }
  }
  function remember() {
    previous.current = [...previous.current.slice(-39), snapshot()]
    future.current = []
    gesture.current++
  }
  function adjust(change: () => void) {
    if (mixerDrag.current !== 'moving') remember()
    if (mixerDrag.current === 'start') mixerDrag.current = 'moving'
    change()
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
    gesture.current++
    mixerDrag.current = 'idle'
    to.current.push(snapshot())
    const edit = from.current.pop()!
    if (edit.voice !== voice && !initial && [voice, names[kind] + ' 01'].includes(name))
      rename(edit.voice || names[defaultKind] + ' 01')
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
  function noteOff(n: number, stamp?: number) {
    const hit = held.current.get(n),
      session = current.current
    if (!hit || !session) return
    const { time, power } = hit
    held.current.delete(n)
    const pos = auto
      ? snapInClip(time, region.offset, region.length, total, grid)
      : (region.offset + time) % total
    const raw = Math.max(0.12, session.noteTime(stamp) - time)
    const len = drum ? 1 : auto ? Math.max(grid, snap(raw, grid)) : raw
    if (notesRef.current.length + recorded.current.length >= 512) {
      overflow.current = true
      refresh((v) => v + 1)
      return
    }
    recorded.current.push([
      pos,
      n,
      Math.max(0.01, Math.min(total - pos, region.length - localTime(pos), len)),
      power,
    ])
    refresh((v) => v + 1)
  }
  function stop(wasRecording = recording, stamp?: number) {
    if (current.current && wasRecording) {
      for (const n of held.current.keys()) noteOff(n, stamp)
      const added = recorded.current
      if (added.length) {
        commit(merge(notesRef.current, added))
        message(
          'Tagningen innehåller ' +
            added.length +
            (added.length === 1 ? ' ton.' : ' toner.') +
            (overflow.current ? ' Klippet är fullt. Alla toner fick inte plats (512 toner).' : '') +
            ' Ångra tar bort tagningen.',
        )
      } else message('Inga toner spelades in.')
      recorded.current = []
    }
    cleanup()
    protect(false)
    run('idle')
  }
  function begin(take: boolean) {
    if (take && notesRef.current.length >= 512) {
      message('Klippet rymmer 512 toner. Skapa ett till klipp innan du spelar in.')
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
    recorded.current = []
    overflow.current = false
    const backing = omit
      ? {
          ...p,
          tracks: p.tracks.map((t) => ({
            ...t,
            clips: t.clips.filter((c) => c.id !== omit),
          })),
        }
      : p
    function failed() {
      cleanup()
      run('idle')
      protect(false)
      fail()
    }
    let session: Session
    try {
      session = editorTransport(
        backing,
        () => latest.current,
        at,
        take,
        countIn,
        take && click,
        failed,
        region,
      )
    } catch {
      // Creating the audio device itself can fail before the async start.
      failed()
      return
    }
    current.current = session
    run(take ? 'record' : 'play')
    protect(take)
    let last = -1
    const tick = () => {
      if (current.current !== session) return
      const time = session.time()
      if (take && time >= region.length) {
        stop(true)
        return
      }
      const x = (region.offset + (Math.max(0, time) % region.length)) % total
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
  function enter(n: number, power = drum && accent ? 1.4 : strength, stamp?: number) {
    if (recording && current.current) {
      const x = current.current.noteTime(stamp)
      if (x >= -0.5 && x < region.length - 0.01) {
        held.current.set(n, { time: Math.max(0, x), power })
        reveal(n)
      }
    } else if (stepping) {
      reveal(n)
      const x = audible(cursor) ? cursor : region.first
      if (x >= total) return
      const note = fit([x, n, drum ? 1 : duration])
      if (power !== 1) note[3] = power
      if (!commit(merge(notesRef.current, [note]))) return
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
    function quantized([x, n, l, v]: Note): Note {
      const at = bound(snap(x, grid), 0, total - grid)
      return [at, n, Math.min(total - at, l), v ?? 1]
    }
    if (!drum) return update(selected.length ? selected : notes, quantized)
    const hits = new Map<string, Note>()
    for (const note of notes) {
      const hit = quantized(note)
      const key = pair(hit)
      if ((hit[3] ?? 1) > (hits.get(key)?.[3] ?? 0)) hits.set(key, hit)
    }
    commit([...hits.values()])
    if (hits.size < notes.length) message('Samtidiga slag på samma trumma slogs ihop. Ångra återställer dem.')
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
      if (mode !== 'idle') stop()
      else if (ctrl || drum || notes.length) begin(ctrl)
      return
    }
    if (recording) return
    if (ctrl && k === 'enter' && !e.repeat && notes.length) {
      e.preventDefault()
      stop()
      done(sound)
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
            (dx < 0 && x + dx < 0) || (dx > 0 && x + dx + l > total + 1e-7) || n + dy < 0 || n + dy > 127,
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
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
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
            bound(n + dy, lowPitch, highPitch),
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
    if (dest >= total) return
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
  const activeNotes = recording ? [...notes, ...recorded.current] : notes
  // Keep the 25-key view near notes from larger USB keyboards.
  const octaves = Array.from({ length: 8 }, (_, i) => i + firstOctave)
  function showPitch(n: number) {
    if (n < lowPitch || n > highPitch)
      oct(bound(octave + Math.floor((n - base - 1) / 12), firstOctave, firstOctave + 7))
  }
  const midi = useMidi(
    sound,
    p,
    (n, v, stamp) => {
      if (!drum) showPitch(n)
      enter(n, v, stamp)
    },
    noteOff,
    message,
    fail,
  )
  const locked = mode !== 'idle'

  return (
    <div
      className={'editor ' + (drum ? 'machine' : 'roll')}
      style={tint(kind)}
      onPointerDownCapture={(e) => {
        mixerDrag.current =
          e.target instanceof HTMLInputElement && e.target.type === 'range' ? 'start' : 'idle'
      }}
      onPointerUpCapture={() => {
        mixerDrag.current = 'idle'
      }}
      onPointerCancelCapture={() => {
        mixerDrag.current = 'idle'
      }}
      onLostPointerCapture={() => {
        mixerDrag.current = 'idle'
      }}
    >
      <div className="edTop">
        {sampler ? (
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
            onChange={(e) => {
              const next = e.target.value
              const newKind = voiceByName.get(next)?.kind ?? defaultKind
              if ((kind === 1) !== (newKind === 1))
                commit(
                  notes.map(([x, n, l, v]) => [x, bound(n + (newKind === 1 ? -12 : 12), 0, 127), l, v ?? 1]),
                )
              else remember()
              if (!initial && [voice, names[kind] + ' 01'].includes(name))
                rename(next || names[defaultKind] + ' 01')
              if (!drum && playing) stop()
              pick(next)
            }}
          >
            {defaultKind <= 3 && <option value="">{names[defaultKind]} · Klassisk</option>}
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
        {preset && !sampler && (
          <button
            disabled={recording || !!notes.length}
            onClick={() => {
              pick(preset.voice!)
              commit(preset.notes!.filter(([at]) => at < total).map(fit))
              rename(preset.name)
            }}
          >
            Exempel
          </button>
        )}
        <label>
          Volym
          <Range label="Instrumentvolym" value={level} set={(v) => adjust(() => volume(v))} />
        </label>
        <label>
          Klang
          <Range label="Klang" value={tone} set={(v) => adjust(() => filter(v))} />
        </label>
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
          className="take"
          aria-label={recording ? 'Avsluta tagning' : 'Spela in instrument'}
          aria-pressed={recording}
          disabled={playing}
          onClick={(e) => (recording ? stop(true, e.timeStamp) : begin(true))}
        >
          <i />
          {recording ? 'Avsluta tagning' : 'Spela in'}
        </button>
        <button
          disabled={recording || (!drum && !notes.length)}
          onClick={() => (playing ? stop() : begin(false))}
        >
          {playing ? <Square /> : <Play />}
          {playing ? 'Stoppa' : 'Lyssna'}
          <Repeat2 />
        </button>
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
        midiKeys={midi.keys}
        sound={sound}
        p={p}
        base={base}
        enter={(n, stamp) => enter(n, undefined, stamp)}
        leave={noteOff}
        fail={fail}
      />
      <div className="editTools">
        <Btn
          label="Ångra toner"
          disabled={!previous.current.length || recording}
          onClick={() => history(true)}
        >
          <Undo2 />
        </Btn>
        <Btn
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
                style={{ '--value': (strength / 1.5) * 100 + '%' } as CSSProperties}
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
          value={beats}
          onChange={(e) => {
            const b = +e.target.value
            if (notes.some(([x, , l]) => x >= b * 4 || (!drum && x + l > b * 4 + 0.001))) {
              message('Flytta eller ta bort toner som ligger utanför den nya längden först.')
              return
            }
            commit(notes, [], false, b)
          }}
        >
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
        {Array.from({ length: bars }, (_, i) => (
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
        <button
          className="copyBar"
          disabled={
            locked ||
            bar + 1 >= bars ||
            (drum && !fullPattern && (!completeBar || !wholeBar(start + steps, steps, total, region)))
          }
          title="Ersätt nästa takt med en kopia"
          onClick={copyBar}
        >
          <Copy />
          Kopiera till nästa takt
        </button>
      </div>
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
              <div className="stepLine">
                {Array.from({ length: steps }, (_, i) => {
                  const x = start + i
                  const hit = activeNotes.find(([at, k]) => atCell(at, x) && k === n)
                  const velocity = drum && hit ? Math.round((hit[3] ?? 1) * 100) : undefined
                  return (
                    <Btn
                      key={i}
                      label={labels[r] + ', steg ' + (i + 1)}
                      title={labels[r] + ', steg ' + (i + 1) + (velocity ? ' · ' + velocity + ' %' : '')}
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
                })}
                {!drum &&
                  activeNotes.map((a, i) => {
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
                            Math.max(0.3, ((Math.min(steps, gx - start + gl) - left) * 100) / steps) + '%',
                          transform: 'translateY(' + (n - gn) * 100 + '%)',
                          opacity: audible(gx) ? 0.45 + v * 0.36 : 0.35,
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
      <div className="edBottom">
        {midi.controls}
        <span role="status">
          {recording
            ? overflow.current
              ? 'Klippet är fullt. Alla toner fick inte plats (512 toner).'
              : 'Spela med tangenterna. Tagningen läggs till i klippet.'
            : status || hint}
        </span>
        <button
          className="primary"
          disabled={!notes.length || recording}
          title="Godkänn klippet (Ctrl + Enter). Ctrl + S sparar projektfilen när rutan är stängd."
          onClick={() => {
            stop()
            done(sound)
          }}
        >
          {initial ? 'Spara ändringar' : destination ? 'Lägg till på ' + destination : 'Lägg till i låten'}
        </button>
      </div>
    </div>
  )
}
