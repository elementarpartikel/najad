import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { Mic, Play, Plus, Square, Trash2, Undo2 } from 'lucide-react'
import { type Song, type Clip, type Track, bound, end } from './music'
import { halt, play, position } from './audio'
import { requestWaveform } from './waveforms'
import { assembleTakes, secondTake, takeOptions, validPart, type Take, type TakePart } from './comp'
import { maxClips } from './projectLimits'
import './takeStudio.css'

type Props = {
  p: Song
  chosen?: Clip
  apply: (t: Track, sources: string[], mute: boolean) => boolean
  capture: (a?: Clip, b?: Clip) => void
  dirty: (changed: boolean) => void
}

type Span = { from: number; to: number }
type Draft = { parts: TakePart[]; ms: number }
const format = (seconds: number) => String(+seconds.toFixed(3)).replace('.', ',')

export function TakeStudio({ p, chosen, apply, dirty, capture }: Props) {
  const options = useMemo(() => takeOptions(p), [p])
  const first =
    options.find((s) => s.clip.id === chosen?.id) ??
    options.find((s) => s.clip.sound.category === 'Tagning') ??
    options[0]
  const [a, setA] = useState(first)
  const [b, setB] = useState(() => secondTake(options, first))
  const common = Math.min(a?.seconds ?? 0, b?.seconds ?? Infinity)
  const [{ from, to }, select] = useState<Span>({ from: 0, to: common })
  const [draft, setDraft] = useState<Draft>({ parts: [], ms: 0 })
  const { parts, ms } = draft
  const [mute, toggle] = useState(false)
  const history = useRef<Draft[]>([])
  const [error, warn] = useState('')
  const [playing, listen] = useState('')
  const job = useRef(0)
  const tick = useRef<number>(0)
  const undo = useRef<HTMLButtonElement>(null)
  const sourceA = useRef<HTMLSelectElement>(null)
  const until = useRef<HTMLInputElement>(null)
  function stop() {
    ++job.current
    clearTimeout(tick.current)
    halt()
    listen('')
    warn('')
  }
  useLayoutEffect(
    () => () => {
      ++job.current
      clearTimeout(tick.current)
      halt()
    },
    [],
  )
  const result = useMemo(() => {
    if (!parts.length) return
    try {
      return assembleTakes(parts, p.bpm, ms / 1000)
    } catch (e) {
      return (e as Error).message
    }
  }, [draft, p.bpm])
  const ready = typeof result === 'object' ? result : undefined
  function range(next: Span) {
    stop()
    select(next)
  }
  function change(next: Draft, remember = true) {
    stop()
    if (remember) history.current = [...history.current.slice(-39), draft]
    setDraft(next)
    dirty(!!next.parts.length)
  }
  async function hear(name: string, part?: TakePart) {
    stop()
    if (playing === name) return
    const token = job.current
    try {
      const t = part ? assembleTakes([part], p.bpm, 0).result : ready?.result
      if (!t) return
      const song = { ...p, tracks: [t], groups: undefined }
      const start = t.clips[0].start,
        finish = end(song)
      listen(name)
      const started = await play(song, start, false)
      if (token !== job.current) return
      if (!started) return stop()
      // The audio clock, not the wall clock, determines when a take ends.
      const check = () => {
        if (token !== job.current) return
        const remaining = ((finish - position()) * 60000) / p.bpm
        if (remaining <= 0) stop()
        else tick.current = window.setTimeout(check, Math.min(remaining + 40, 1000))
      }
      check()
    } catch {
      if (token !== job.current) return
      stop()
      warn('Kunde inte spela upp ljudet. Kontrollera ljudenheten och försök igen.')
    }
  }
  function listenButton(label: string, part?: TakePart) {
    const active = playing === label
    return (
      <button
        aria-pressed={active}
        disabled={part ? !validPart(part) : !ready}
        onClick={() => void hear(label, part)}
      >
        {active ? <Square /> : <Play />}
        {active ? 'Stoppa ' : 'Lyssna på '}
        {label}
      </button>
    )
  }
  function row(label: 'A' | 'B', source: Take) {
    const part = { source, from, to }
    const valid = validPart(part)
    const other = label === 'A' ? b : a
    return (
      <div className="takeRow">
        <div className="takeBar">
          <strong>{label}</strong>
          <select
            ref={label === 'A' ? sourceA : undefined}
            aria-label={'Tagning ' + label}
            value={source.clip.id}
            onChange={(e) => {
              const next = options[e.target.selectedIndex]
              stop()
              if (next === other) {
                setA(b!)
                setB(a)
                return
              }
              if (label === 'A') setA(next)
              else setB(next)
              if (from === 0 && to === common)
                select({
                  from: 0,
                  to: Math.min(next.seconds, other?.seconds ?? Infinity),
                })
            }}
          >
            {options.map((s) => (
              <option key={s.clip.id} value={s.clip.id}>
                {s.label} · {format(s.seconds)} s
              </option>
            ))}
          </select>
          <button onClick={() => range({ from: 0, to: source.seconds })}>Hela {label}</button>
          {listenButton(label, part)}
          <button
            disabled={!valid || parts.length >= maxClips}
            onClick={() => change({ parts: [...parts, part], ms })}
          >
            <Plus />
            Lägg till {label}
          </button>
        </div>
        <TakeWave key={source.clip.id} p={p} source={source} from={from} to={to} range={range} />
        {!valid && (
          <span>
            Välj ett avsnitt på minst 1 ms inom 0–{format(source.seconds)} s för {label}.
          </span>
        )}
      </div>
    )
  }
  return (
    <div className="takeStudio">
      <div className="takeBar">
        <button
          onClick={() => {
            stop()
            capture(a?.clip, b?.clip)
          }}
        >
          <Mic />
          Spela in ny tagning
        </button>
        <span>
          {a
            ? 'Startar vid A. Valda källspår och tagningar vid samma start tystas under inspelning.'
            : 'Startar vid markören. Du kan också importera ljud till tidslinjen.'}
        </span>
      </div>
      {a && (
        <>
          <p>
            Dra i vågformen eller ange sekunder från klippets början. Lyssna på samma del av varje tagning
            utan spåreffekter. Lägg till delarna i önskad ordning.
          </p>
          <div className="takeBar">
            <label>
              Från sekund
              <input
                type="number"
                step=".001"
                min={0}
                value={Number.isFinite(from) ? +from.toFixed(6) : ''}
                onChange={(e) => range({ from: e.target.valueAsNumber, to })}
              />
            </label>
            <label>
              Till sekund
              <input
                type="number"
                step=".001"
                min={0}
                ref={until}
                value={Number.isFinite(to) ? +to.toFixed(6) : ''}
                onChange={(e) => range({ from, to: e.target.valueAsNumber })}
              />
            </label>
            {b && <button onClick={() => range({ from: 0, to: common })}>Gemensam längd</button>}
            <button
              disabled={!(to > from && to < common)}
              onClick={() => {
                range({ from: to, to: common })
                until.current?.focus()
                until.current?.select()
              }}
            >
              Fortsätt därifrån
            </button>
          </div>
          {row('A', a)}
          {b ? row('B', b) : <p>Spela in eller importera ett klipp till för att jämföra två tagningar.</p>}
          <div className="takeBar">
            <h3>Utkast</h3>
            <label>
              Övertoning
              <select
                aria-label="Övertoning"
                value={ms}
                onChange={(e) => change({ parts, ms: +e.target.value }, !!parts.length)}
              >
                {[0, 10, 20, 50, 100, 250].map((n) => (
                  <option key={n} value={n}>
                    {n ? n + ' ms' : 'Av'}
                  </option>
                ))}
              </select>
            </label>
            <button
              ref={undo}
              disabled={!history.current.length}
              onClick={() => {
                change(history.current.pop()!, false)
                if (!history.current.length) sourceA.current?.focus()
              }}
            >
              <Undo2 />
              Ångra i utkast
            </button>
            {listenButton('utkast')}
          </div>
          <ol aria-label="Valda delar">
            {parts.map((part, i) => (
              <li key={i}>
                <div className="takeBar">
                  <span>{part.source.label}</span>
                  {format(part.from)}–{format(part.to)} s
                  <button
                    aria-label={'Ta bort del ' + (i + 1)}
                    onClick={() => {
                      change({ parts: parts.filter((_, k) => k !== i), ms })
                      undo.current?.focus()
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              </li>
            ))}
          </ol>
          <div role="status">
            {ready
              ? parts.length +
                (parts.length === 1 ? ' del · ' : ' delar · ') +
                format(ready.seconds) +
                ' s · Start vid ' +
                parts[0].source.label
              : typeof result === 'string'
                ? result
                : 'Lägg till en del för att skapa ett nytt spår.'}
            {!!ready?.joined &&
              ' Övertoning ersätter toningar vid skarvarna och kortar utkastet med ' +
                format(ready.joined) +
                ' s.'}
            {parts.length === maxClips && ' Gränsen är 2 000 delar.'}
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <label>
              <input type="checkbox" checked={mute} onChange={(e) => toggle(e.target.checked)} />
              Tysta källspår vid infogning
            </label>
            <button
              className="primary"
              disabled={!ready}
              onClick={() => {
                if (!ready) return
                stop()
                if (!apply(ready.result, ready.sources, mute))
                  warn('Kunde inte lägga till spåret. Ditt utkast finns kvar.')
              }}
            >
              Lägg till som nytt spår
            </button>
          </div>
          {mute && <p>Hela spåren som utkastet använder tystas, även andra klipp på dessa spår.</p>}
        </>
      )}
    </div>
  )
}

function TakeWave({
  p,
  source,
  from,
  to,
  range,
}: Span & { p: Song; source: Take; range: (r: Span) => void }) {
  const [bars, show] = useState<number[]>()
  const { clip: c, seconds } = source
  const blob = p.assets[c.sound.file!]
  useLayoutEffect(() => requestWaveform(blob, 4096, show), [blob])
  const path = useMemo(() => {
    if (!bars?.length) return ''
    const offset = (c.offset * 60) / p.bpm
    const length = c.sound.seconds!
    const index = (time: number) => Math.floor(((offset + time) / length) * bars.length)
    return Array.from({ length: 640 }, (_, x) => {
      const lo = index((seconds * x) / 640)
      const hi = Math.max(lo + 1, index((seconds * (x + 1)) / 640))
      let height = 0
      for (let i = lo; i < hi && i < bars.length; i++) height = Math.max(height, bars[i])
      const h = Math.round(bound(height * 28, 0.5, 30))
      return 'M' + x + ' ' + (30 - h) + 'v' + 2 * h
    }).join('')
  }, [bars, c, p.bpm, seconds])
  function draw(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return
    const el = e.currentTarget,
      rect = el.getBoundingClientRect()
    const time = (x: number) =>
      bound(Math.round(((x - rect.left) / rect.width) * seconds * 1000) / 1000, 0, seconds)
    const a = time(e.clientX)
    el.setPointerCapture(e.pointerId)
    el.onpointermove = (ev) => {
      if (ev.pointerId !== e.pointerId) return
      const b = time(ev.clientX)
      if (Math.abs(b - a) >= 0.001) range({ from: Math.min(a, b), to: Math.max(a, b) })
    }
    el.onlostpointercapture = () => {
      el.onpointermove = null
    }
  }
  return (
    <div className="takeWave" onPointerDown={draw}>
      <svg viewBox="0 0 640 60" preserveAspectRatio="none" aria-hidden="true">
        <path d={path} />
      </svg>
      {to > from && from < seconds && to > 0 && (
        <i
          style={{
            left: (100 * Math.max(0, from)) / seconds + '%',
            right: 100 * Math.max(0, 1 - to / seconds) + '%',
          }}
        />
      )}
      {!path && <span>{bars ? 'Vågformen kunde inte visas.' : 'Hämtar vågform…'}</span>}
    </div>
  )
}
