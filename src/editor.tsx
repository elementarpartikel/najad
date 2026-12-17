import { useEffect, useEffectEvent, useRef, useState, type PointerEvent, type CSSProperties } from 'react'
import { Play, Square, Undo2, Redo2, Copy, Trash2, Metronome, Repeat2, Volume2, VolumeX } from 'lucide-react'
import { Btn, Range, tint, Keyboard } from './components'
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
import { press, editorTransport } from './audio'

import { useMidi } from './midi'
type Session = ReturnType<typeof editorTransport>
const beatNames = ['Hiphop', 'House', 'Trap', 'Avslappnat']
const snap = (x: number, grid: number) => Math.round(x / grid) * grid
const pair = (n: Note) => n[0] + '-' + n[1]
function merge(prev: Note[], updates: Note[]) {
  const byKey = new Map(prev.map((n) => [pair(n), n]))
  for (const n of updates) byKey.set(pair(n), n)
  return [...byKey.values()]
}
export function Pattern({
  p,
  kind: defaultKind,
  done,
  initial,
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
  const [name, rename] = useState(initial?.name || preset?.name || names[kind] + ' 01')
  const [level, volume] = useState(initial?.level ?? 1),
    [tone, filter] = useState(initial?.tone ?? 1)
  const [swing, groove] = useState(initial?.swing ?? 0)
  const [drums, kit] = useState<string[]>(initial?.drums ?? Array(5).fill(''))
  const [levels, gains] = useState<number[]>(initial?.drumLevels ?? Array(5).fill(1))
  const [octave, oct] = useState(0),
    [writing, write] = useState(false),
    [step, jump] = useState(0),
    [duration, size] = useState(2)
  const [grid, divide] = useState(1),
    [strength, velocity] = useState(1),
    [accent, stress] = useState(false)
  const [click, metro] = useState(true),
    [countIn, count] = useState(true),
    [auto, align] = useState(false)
  const [status, message] = useState('')
  const base = bound((kind === 1 ? 36 : 48) + octave * 12, 12, 96) - transpose(p)
  const steps = barLength(p) * 4
  const [beats, length] = useState(initial?.beats ?? barLength(p) * 2)
  const total = beats * 4,
    bars = Math.ceil(total / steps)
  const [notes, set] = useState<Note[]>(initial?.notes ?? [])
  const [bar, page] = useState(0),
    start = bar * steps
  const [selected, select] = useState<Note[]>([])
  const [ghost, move] = useState<Note | null>(null)
  const [, refresh] = useState(0)
  const [mode, run] = useState<'idle' | 'play' | 'record'>('idle')
  const recording = mode === 'record',
    playing = mode === 'play'
  const previous = useRef<Note[][]>([]),
    future = useRef<Note[][]>([])
  const matrix = useRef<HTMLDivElement>(null),
    line = useRef<HTMLDivElement>(null),
    counter = useRef<HTMLSpanElement>(null)
  const current = useRef<Session | null>(null),
    frame = useRef(0)
  const held = useRef(new Map<number, { time: number; power: number }>()),
    recorded = useRef<Note[]>([])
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
  }
  const original = useRef(JSON.stringify(sound))
  useEffect(() => {
    dirty(JSON.stringify(sound) !== original.current)
  }, [notes, voice, beats, name, level, tone, drums, swing, levels, sampler])
  const latest = useRef(sound)
  latest.current = sound
  const rows = drum ? [0, 1, 2, 3, 4] : Array.from({ length: 25 }, (_, i) => base + 24 - i)
  const labels = drum ? pads : rows.map((n) => noteName(n + transpose(p)))
  const hint = drum
    ? 'Klicka eller dra över rutorna. Skiftklick ger ett starkare slag.'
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
      const n = notes.find(([x]) => Math.floor(x / steps) === bar)?.[1]
      if (n !== undefined && matrix.current)
        matrix.current.scrollTop = Math.max(0, (base + 24 - n) * 21 - matrix.current.clientHeight / 2)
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
      protect(false)
    },
    [],
  )
  function fail() {
    message('Ljudet kunde inte spelas. Kontrollera offlinestatusen.')
  }
  function audition(n: number, s = sound) {
    const release = press(s, p, n, fail)
    window.setTimeout(release, 190)
  }
  function publish(list: Note[], selection: Note[] = []) {
    notesRef.current = list
    set(list)
    select(selection)
    latest.current = { ...latest.current, notes: list }
  }
  function commit(list: Note[], selection: Note[] = []) {
    if (list.length > 512) {
      message('Klippet rymmer 512 toner. Skapa ett till klipp för fler.')
      return
    }
    if (playing && !drum) stop()
    previous.current = [...previous.current.slice(-39), notesRef.current]
    future.current = []
    publish(list, selection)
    message('')
  }
  function history(back: boolean) {
    if (recording) return
    const from = back ? previous : future,
      to = back ? future : previous
    if (!from.current.length) return
    stop()
    to.current.push(notesRef.current)
    publish(from.current.pop()!)
    message('')
  }
  function noteOff(n: number) {
    const hit = held.current.get(n),
      session = current.current
    if (!hit || !session) return
    const { time, power } = hit
    held.current.delete(n)
    const pos = auto ? bound(snap(time, grid), 0, total - grid) : time
    const raw = Math.max(0.12, session.noteTime() - time)
    const len = drum ? 1 : auto ? Math.max(grid, snap(raw, grid)) : raw
    if (notesRef.current.length + recorded.current.length >= 512) {
      message('Klippet är fullt.')
      return
    }
    recorded.current.push([pos, n, Math.max(0.01, Math.min(total - pos, len)), power])
    refresh((v) => v + 1)
  }
  function stop(wasRecording = recording) {
    if (current.current && wasRecording) {
      for (const n of held.current.keys()) noteOff(n)
      const added = recorded.current
      if (added.length) {
        commit(merge(notesRef.current, added))
        message(
          'Tagningen innehåller ' +
            added.length +
            (added.length === 1 ? ' ton.' : ' toner.') +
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
    cleanup()
    write(false)
    select([])
    message('')
    page(0)
    jump(0)
    recorded.current = []
    const backing = omit
      ? { ...p, tracks: p.tracks.map((t) => ({ ...t, clips: t.clips.filter((c) => c.id !== omit) })) }
      : p
    const session = editorTransport(
      backing,
      () => latest.current,
      at,
      take,
      countIn,
      take && click,
      () => {
        cleanup()
        run('idle')
        protect(false)
        fail()
      },
    )
    current.current = session
    run(take ? 'record' : 'play')
    protect(take)
    let last = -1
    const tick = () => {
      if (current.current !== session) return
      const time = session.time()
      if (take && time >= total) {
        stop(true)
        return
      }
      const x = Math.max(0, time) % total
      const i = Math.floor(x / steps)
      if (i !== last) {
        page(i)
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
  function enter(n: number, power = drum && accent ? 1.4 : strength) {
    if (recording && current.current) {
      const x = current.current.noteTime()
      if (x >= -0.5 && x < total - 0.01) {
        held.current.set(n, { time: Math.max(0, x), power })
        reveal(n)
      }
    } else if (writing) {
      reveal(n)
      const x = start + step
      const note: Note = [x, n, Math.min(duration, total - x)]
      if (power !== 1) note[3] = power
      commit(merge(notesRef.current, [note]))
      const next = (x + duration) % total
      jump(next % steps)
      page(Math.floor(next / steps))
    }
  }
  function update(list: Note[], transform: (a: Note) => Note) {
    const next = list.map(transform)
    commit(
      merge(
        notes.filter((a) => !list.includes(a)),
        next,
      ),
      next,
    )
  }
  function quantize() {
    update(selected.length ? selected : notes, ([x, n, l, v]) => {
      const at = bound(snap(x, grid), 0, total - grid)
      return [at, n, Math.min(total - at, l), v ?? 1]
    })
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
    commit(merge(notes, extra), extra)
    page(Math.floor((left + delta) / steps))
  }
  const handleKey = useEffectEvent((e: KeyboardEvent) => {
    if (
      e.target instanceof HTMLSelectElement ||
      (e.target instanceof HTMLInputElement && e.target.type !== 'range')
    )
      return
    const k = e.key.toLowerCase(),
      ctrl = e.ctrlKey || e.metaKey
    if (k === ' ' && !e.repeat) {
      e.preventDefault()
      if (mode !== 'idle') stop()
      else if (ctrl || notes.length) begin(ctrl)
      return
    }
    if (recording) return
    if (ctrl && ['a', 'z', 'y', 'd', 's'].includes(k)) {
      e.preventDefault()
      if (k === 'a') select(notes)
      if (k === 'z' || k === 'y') history(k === 'z' && !e.shiftKey)
      if (k === 'd') duplicate()
      if (k === 's' && notes.length) done(sound)
    }
    if (!selected.length || e.target instanceof HTMLInputElement) return
    if (k === 'delete' || k === 'backspace') {
      e.preventDefault()
      remove()
    }
    if (k.startsWith('arrow')) {
      e.preventDefault()
      const dx = k === 'arrowleft' ? -grid : k === 'arrowright' ? grid : 0
      const dy = k === 'arrowup' ? 1 : k === 'arrowdown' ? -1 : 0
      update(selected, ([x, n, l, v]) => [
        bound(x + dx, 0, total - l),
        bound(n + (drum ? -dy : dy), drum ? 0 : 6, drum ? 4 : 121),
        l,
        v ?? 1,
      ])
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
      const dx = (ev.clientX - e.clientX) / width,
        dy = Math.round((e.clientY - ev.clientY) / height)
      if (Math.abs(dx * width) < 3 && !dy) return
      next = resize
        ? [x, n, bound(snap(l + dx, grid), Math.min(grid, total - x), total - x), v ?? 1]
        : [bound(snap(x + dx, grid), 0, total - l), bound(n + dy, base, base + 24), l, v ?? 1]
      move(next)
    }
    const clear = () => {
      el.onpointermove = el.onpointerup = el.onpointercancel = null
      move(null)
    }
    el.onpointercancel = clear
    el.onpointerup = () => {
      clear()
      if (next !== note) {
        update([note], () => next)
        page(Math.floor(next[0] / steps))
      }
      audition(next[1])
    }
  }
  function copyBar() {
    const dest = start + steps
    if (dest >= total) return
    const extra = notes
      .filter(([x]) => x >= start && x < dest && x + steps < total)
      .map(([x, n, l, v]): Note => [x + steps, n, Math.min(l, total - x - steps), v ?? 1])
    commit([...notes.filter(([x]) => x < dest || x >= dest + steps), ...extra])
    page(bar + 1)
  }
  function chooseBeat(i: number) {
    const phrase = pattern(0, i)
    const hits = Array.from({ length: bars }, (_, b) =>
      phrase
        .filter(([x]) => Math.floor(x / 16) === b % 2 && x % 16 < steps)
        .map(([x, n, l]): Note => [b * steps + (x % 16), n, l]),
    ).flat()
    commit(hits.filter(([x]) => x < total))
  }
  function toggle(n: number, x: number, emphasis: boolean) {
    const here = notesRef.current.find(([at, pitch]) => Math.floor(at) === x && pitch === n)
    if (here && !emphasis) {
      commit(notesRef.current.filter((a) => a !== here))
      return
    }
    const note: Note = [
      x,
      n,
      drum ? 1 : Math.min(duration, total - x),
      emphasis ? (here?.[3] === 1.4 ? 1 : 1.4) : strength,
    ]
    commit(
      merge(
        notesRef.current.filter((a) => a !== here),
        [note],
      ),
      drum ? [] : [note],
    )
    audition(n)
  }
  const painted = useRef<{ before: Note[]; last: number; add: boolean; row: number } | null>(null)
  function paint(e: PointerEvent<HTMLButtonElement>, n: number, x: number) {
    if (!drum || recording || e.button !== 0) return
    const el = e.currentTarget
    const isAccent = e.shiftKey || accent
    painted.current = {
      before: notes,
      row: n,
      last: x,
      add: isAccent || !notes.some(([at, k]) => Math.floor(at) === x && k === n),
    }
    toggle(n, x, isAccent)
    el.setPointerCapture(e.pointerId)
    el.onpointermove = (ev) => {
      const a = painted.current
      const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-pos]')
      if (!target || !a || Number(target.dataset.row) !== n) return
      const to = Number(target.dataset.pos)
      if (to === a.last || to >= total) return
      const low = Math.min(a.last, to),
        high = Math.max(a.last, to)
      const list = notesRef.current.filter(
        ([at, k]) => k !== n || Math.floor(at) < low || Math.floor(at) > high,
      )
      if (a.add) for (let i = low; i <= high; i++) list.push([i, n, 1, isAccent ? 1.4 : 1])
      if (list.length <= 512) publish(list)
      a.last = to
    }
    el.onlostpointercapture = () => {
      el.onpointermove = null
      painted.current = null
    }
  }
  const activeNotes = recording ? [...notes, ...recorded.current] : notes
  // Keep the 25-key view near notes from larger USB keyboards.
  const octaves = Array.from({ length: 8 }, (_, i) => i - (kind === 1 ? 2 : 3))
  const midi = useMidi(
    sound,
    p,
    (n, v) => {
      if (!drum && (n < base || n > base + 24)) {
        oct(bound(octave + Math.floor((n - base - 1) / 12), octaves[0], octaves.at(-1)!))
      }
      enter(n, v)
    },
    noteOff,
    message,
    fail,
  )
  const locked = mode !== 'idle'

  return (
    <div className={'editor ' + (drum ? 'machine' : 'roll')} style={tint(kind)}>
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
              if (!initial && [voice, names[kind] + ' 01'].includes(name))
                rename(next || names[defaultKind] + ' 01')
              if (!drum && playing) stop()
              if (drum) kit(Array(5).fill(''))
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
              commit(preset.notes!.filter(([at]) => at < total))
              rename(preset.name)
            }}
          >
            Exempel
          </button>
        )}
        <label>
          Volym
          <Range label="Instrumentvolym" value={level} set={volume} />
        </label>
        <label>
          Klang
          <Range label="Klang" value={tone} set={filter} />
        </label>
        {drum ? (
          <label>
            Swing
            <Range label="Swing" value={swing} set={groove} />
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
          onClick={() => (recording ? stop() : begin(true))}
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
        <button aria-pressed={writing} disabled={locked} onClick={() => write(!writing)}>
          Steginmatning{writing ? ' · ' + (step + 1) : ''}
        </button>
      </div>
      <Keyboard
        midiKeys={midi.keys}
        sound={sound}
        p={p}
        base={base}
        enter={enter}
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
              disabled={recording}
              aria-label="Välj trummönster"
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
                  if (selected.length)
                    update(selected, ([x, n, , v]) => [x, n, Math.min(d, total - x), v ?? 1])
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
                disabled={recording}
                value={Math.round(strength * 100)}
                style={{ '--value': (strength / 1.5) * 100 + '%' } as CSSProperties}
                onChange={(e) => {
                  const v = +e.target.value / 100
                  velocity(v)
                  if (selected.length) update(selected, ([x, n, l]) => [x, n, l, v])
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
            jump(0)
            page(0)
          }}
        >
          Rensa
        </button>
      </div>
      <div className="barTools">
        <select
          aria-label="Klippets längd"
          disabled={locked}
          value={beats}
          onChange={(e) => {
            const b = +e.target.value
            if (notes.some(([x, , l]) => x + l > b * 4 + 0.001)) {
              message('Flytta eller ta bort toner som ligger utanför den nya längden först.')
              return
            }
            length(b)
            page(0)
            jump(0)
            message('')
            previous.current = []
            future.current = []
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
              page(i)
              jump(0)
              select([])
            }}
          >
            {i + 1}
          </Btn>
        ))}
        <button
          className="copyBar"
          disabled={locked || bar + 1 >= bars}
          title="Ersätt nästa takt med en kopia"
          onClick={copyBar}
        >
          <Copy />
          Kopiera till nästa takt
        </button>
      </div>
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
                'editRow ' + (!drum && [1, 3, 6, 8, 10].includes((n + transpose(p)) % 12) ? 'blackRow' : '')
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
                        kit(next)
                        audition(n, { ...sound, drums: next })
                      }}
                    >
                      <option value="">Trumset</option>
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
                      onClick={() => gains(levels.map((v, i) => (i === n ? 1 - v : v)))}
                    >
                      {levels[n] ? <Volume2 /> : <VolumeX />}
                    </Btn>
                  </>
                )}
              </span>
              <div className="stepLine">
                {Array.from({ length: steps }, (_, i) => {
                  const x = start + i
                  const hit = activeNotes.find(([at, k]) => Math.floor(at) === x && k === n)
                  return (
                    <Btn
                      key={i}
                      label={labels[r] + ', steg ' + (i + 1)}
                      data-pos={x}
                      data-row={n}
                      disabled={recording || x >= total}
                      aria-pressed={!!hit}
                      className={
                        'cell ' +
                        (writing && step === i ? 'now ' : '') +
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
                          opacity: 0.45 + v * 0.36,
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
          {recording ? 'Spela med tangenterna. Tagningen läggs till i klippet.' : status || hint}
        </span>
        <button
          className="primary"
          disabled={!notes.length || recording}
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
