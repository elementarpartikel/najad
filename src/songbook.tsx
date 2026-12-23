import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react'
import { usePanelFocus } from './panelFocus'
import {
  ListMusic,
  Repeat2,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  Plus,
  Download,
  X,
  GripVertical,
  NotebookPen,
  LocateFixed,
  ChevronRight,
} from 'lucide-react'
import { type Song, type Section, type Cycle, barLength, clock, end, uid } from './music'
import { Btn } from './components'
import { download } from './storage'
import { arrange, layout, colors, newSection, labels, markBars } from './arrange'
import { sounding, sources } from './sounding'
import './songbook190.css'

const tint = (n: number) => ({ '--part': colors[n] }) as CSSProperties
export function SectionStrip({
  p,
  px,
  edit,
  go,
  blocked,
}: {
  p: Song
  px: number
  edit: () => void
  go: (at: number, to?: number) => void
  blocked: boolean
}) {
  return (
    <div className="row partRow">
      <div className="rail">
        <button disabled={blocked} onClick={edit}>
          <ListMusic />
          Låtstruktur
          <ChevronRight />
        </button>
      </div>
      <div className="partRibbon">
        {layout(p).map(({ start, end, part, index }) => (
          <div key={part.id} data-part={part.id} style={{ ...tint(part.color), width: (end - start) * px }}>
            <Btn
              label={'Gå till ' + part.name + ' · del ' + (index + 1)}
              disabled={blocked}
              onClick={() => go(start)}
            >
              <span>{part.name}</span>
            </Btn>
            {(end - start) * px > 80 && (
              <Btn label={'Loopa del ' + (index + 1)} disabled={blocked} onClick={() => go(start, end)}>
                <Repeat2 />
              </Btn>
            )}
          </div>
        ))}
        <Btn label="Redigera låtdelar" disabled={blocked} onClick={edit}>
          <Plus />
        </Btn>
      </div>
    </div>
  )
}

function markedRange(p: Song, selection: ReadonlySet<string>) {
  let start = Infinity,
    end = 0
  for (const t of p.tracks)
    for (const c of t.clips)
      if (selection.has(c.id)) {
        start = Math.min(start, c.start)
        end = Math.max(end, c.start + c.len)
      }
  return end > start ? { start, end } : undefined
}

function PartRange({
  p,
  selection,
  change,
}: {
  p: Song
  selection: ReadonlySet<string>
  change: (song: Song) => void
}) {
  const bar = barLength(p)
  const clips = useMemo(() => markedRange(p, selection), [p.tracks, selection])
  const whole = (range: Cycle) => ({
    first: String(1 + Math.floor(range.start / bar + 1e-9)),
    last: String(Math.ceil(range.end / bar - 1e-9)),
  })
  const [{ first, last }, set] = useState(() => whole(clips ?? p.cycle ?? { start: 0, end: bar * 4 }))
  const [kind, choose] = useState(1),
    [error, fail] = useState('')
  const details = useRef<HTMLDetailsElement>(null)
  function apply() {
    try {
      change(markBars(p, Number(first), Number(last), kind))
      fail('')
      details.current!.open = false
      details.current!.querySelector('summary')?.focus()
    } catch (e) {
      fail((e as Error).message)
    }
  }
  return (
    <details className="partRange" ref={details}>
      <summary>Skapa låtdel från intervall</summary>
      <p>
        Välj hela takter. Tomrum före delen får egna markeringar. När en del delas ligger text och ackord kvar
        i den första delen. Musiken ligger kvar.
      </p>
      <div>
        {clips && <button onClick={() => set(whole(clips))}>Markerade klipp</button>}
        {p.cycle && <button onClick={() => set(whole(p.cycle!))}>Loopområde</button>}
        <label>
          Från takt
          <input type="number" min={1} value={first} onChange={(e) => set({ first: e.target.value, last })} />
        </label>
        <label>
          Till och med takt
          <input type="number" min={1} value={last} onChange={(e) => set({ first, last: e.target.value })} />
        </label>
        <select aria-label="Typ av låtdel" value={kind} onChange={(e) => choose(+e.target.value)}>
          {labels.map((n, i) => (
            <option key={i} value={i}>
              {n}
            </option>
          ))}
        </select>
        <button className="primary" onClick={apply}>
          Skapa låtdel
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </details>
  )
}

function CopyInfo({
  tracks,
  start,
  end,
  part,
  music,
}: {
  tracks: Song['tracks']
  start: number
  end: number
  part: Section
  music: boolean
}) {
  const summary = useMemo(() => {
    if (!music) return 'utan klipp och automation'
    let clips = 0,
      lanes = 0,
      curves = 0
    for (const t of tracks) {
      const before = clips
      for (const c of t.clips) if (c.start < end && c.start + c.len > start) clips++
      if (before !== clips) lanes++
      curves += Object.keys(t.automation ?? {}).length
    }
    return clips + ' klipp på ' + lanes + ' spår · ' + curves + (curves === 1 ? ' kurva' : ' kurvor')
  }, [tracks, start, end, music])
  return (
    <small id={'copy-' + part.id}>
      Vid duplicering · {summary}
      {part.lyrics && ' · låttext'}
      {part.chords && ' · ackord'}
    </small>
  )
}

export function Structure({
  p,
  selection,
  change,
  go,
}: {
  p: Song
  selection: ReadonlySet<string>
  change: (p: Song, key?: string) => void
  go: (at: number, to?: number) => void
}) {
  const parts = p.sections ?? [],
    ranges = layout(p)
  const [music, include] = useState(true),
    [error, fail] = useState('')
  const structure = useRef<HTMLDivElement>(null)
  const pending = useRef<{ row: number; button?: HTMLButtonElement } | null>(null)
  useLayoutEffect(() => {
    const target = pending.current
    pending.current = null
    if (!target) return
    const { button, row } = target
    if (button?.isConnected && !button.disabled) button.focus()
    else if (!parts.length)
      structure.current?.querySelector<HTMLButtonElement>('.partStarter button')?.focus()
    else structure.current?.querySelectorAll<HTMLInputElement>('.partList > div > input')[row]?.focus()
  })
  function patch(i: number, values: Partial<Section>) {
    change(
      {
        ...p,
        sections: parts.map((s, k) => (i === k ? { ...s, ...values } : s)),
      },
      'name' in values ? 'part' + parts[i].id : '',
    )
  }
  function move(i: number, k: number, copy = false, button?: HTMLButtonElement) {
    if (!Number.isInteger(i) || i < 0 || i >= parts.length || k < 0 || k > parts.length || (!copy && i === k))
      return
    const next = parts.slice(),
      s = parts[i],
      id = uid()
    if (!copy) next.splice(i, 1)
    next.splice(k, 0, copy ? { ...s, id } : s)
    try {
      change(arrange(p, next, music, copy ? { source: s.id, id } : undefined))
      if (button) pending.current = { row: k, button }
      fail('')
    } catch (e) {
      fail((e as Error).message)
    }
  }
  function remove(i: number) {
    const part = parts[i]
    if (
      (part.lyrics || part.chords) &&
      !window.confirm('Ta bort låtdelen med dess text och ackord? Musiken behålls.')
    )
      return
    change({ ...p, sections: parts.filter((_, k) => i !== k) })
    pending.current = { row: Math.min(i, parts.length - 2) }
  }
  const total = Math.ceil(end(p) / barLength(p))
  return (
    <div className="structure" ref={structure}>
      <p>
        Ändringarna sparas direkt. Bygg låten från takt 1. Klicka på en färg för att byta den. Klicka på
        taktnumret för att gå till delen.
      </p>
      <div className="partTools">
        {labels.map((n, i) => (
          <button
            key={i}
            style={tint(i)}
            disabled={parts.length >= 64}
            onClick={() => {
              if (parts.length === 63) pending.current = { row: 63 }
              change({
                ...p,
                sections: [...parts, newSection(i, i === 0 || i === 6 ? 2 : 4)],
              })
            }}
          >
            <Plus />
            {n}
          </button>
        ))}
      </div>
      <PartRange p={p} selection={selection} change={change} />
      {!parts.length ? (
        <div className="partStarter">
          <ListMusic />
          <b>Hur ska låten börja?</b>
          <p>Välj en del ovan eller utgå från en färdig form.</p>
          <button
            className="primary"
            onClick={() => {
              pending.current = { row: 0 }
              change({
                ...p,
                sections: [
                  newSection(0, 2),
                  newSection(1, 4),
                  newSection(2, 4),
                  newSection(1, 4),
                  newSection(2, 4),
                  newSection(6, 2),
                ],
              })
            }}
          >
            Skapa popform · 20 takter
          </button>
        </div>
      ) : (
        <>
          <div className="partOverview">
            {parts.map((s, i) => (
              <button
                key={s.id}
                style={{ ...tint(s.color), flex: s.bars }}
                onClick={() => go(ranges[i].start)}
              >
                {s.name}
              </button>
            ))}
          </div>
          <div className="partList">
            {ranges.map(({ part: s, start, end, index: i }) => (
              <div
                key={s.id}
                style={tint(s.color)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  const n = e.dataTransfer.getData('application/x-najad-part')
                  if (n) move(+n, i)
                }}
              >
                <span
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('application/x-najad-part', String(i))}
                  title="Dra för att flytta"
                >
                  <GripVertical />
                </span>
                <Btn label={'Gå till del ' + (i + 1)} onClick={() => go(start)}>
                  {1 + start / barLength(p)}–{end / barLength(p)}
                </Btn>
                <Btn
                  className="tintDot"
                  label={'Byt färg på del ' + (i + 1)}
                  onClick={() => patch(i, { color: (s.color + 1) % colors.length })}
                />
                <input
                  aria-label={'Namn på del ' + (i + 1)}
                  maxLength={40}
                  value={s.name}
                  onChange={(e) => patch(i, { name: e.target.value })}
                  onBlur={() => {
                    if (!s.name.trim()) patch(i, { name: 'Del ' + (i + 1) })
                  }}
                />
                <select
                  aria-label={'Längd på del ' + (i + 1)}
                  value={s.bars}
                  onChange={(e) => patch(i, { bars: +e.target.value })}
                >
                  {Array.from({ length: 64 }, (_, k) => (
                    <option value={k + 1} key={k}>
                      {k + 1} {k ? 'takter' : 'takt'}
                    </option>
                  ))}
                </select>
                <Btn label={'Upprepa del ' + (i + 1)} onClick={() => go(start, end)}>
                  <Repeat2 />
                </Btn>
                <Btn
                  label={'Flytta upp del ' + (i + 1)}
                  disabled={!i}
                  onClick={(e) => move(i, i - 1, false, e.currentTarget)}
                >
                  <ArrowUp />
                </Btn>
                <Btn
                  label={'Flytta ned del ' + (i + 1)}
                  disabled={i === parts.length - 1}
                  onClick={(e) => move(i, i + 1, false, e.currentTarget)}
                >
                  <ArrowDown />
                </Btn>
                <Btn
                  label={'Duplicera del ' + (i + 1)}
                  aria-describedby={'copy-' + s.id}
                  disabled={parts.length >= 64}
                  onClick={(e) => move(i, i + 1, true, e.currentTarget)}
                >
                  <Copy />
                </Btn>
                <Btn label={'Ta bort del ' + (i + 1)} onClick={() => remove(i)}>
                  <Trash2 />
                </Btn>
                <CopyInfo tracks={p.tracks} start={start} end={end} part={s} music={music} />
              </div>
            ))}
          </div>
          <label className="normalize">
            <input type="checkbox" checked={music} onChange={(e) => include(e.target.checked)} /> Flytta och
            duplicera även klipp och automation
          </label>
          <p>
            När du flyttar eller duplicerar en del delas långa klipp vid gränserna. Att ändra längd eller ta
            bort en markering lämnar ljudet på plats. Text och ackord följer alltid med sin del.
          </p>
          <small>
            {ranges.at(-1)!.end / barLength(p)} takter med markeringar · {total} takter med musik · Ctrl + Z i
            studion ångrar en ändring.
          </small>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
const empty = { lyrics: '', chords: '', notes: '' }
function exportText(p: Song) {
  const book = p.notebook ?? empty
  const lines = [
    p.title,
    [p.bpm + ' BPM', p.meter ?? '4/4', p.tonality].filter(Boolean).join(' · '),
    '',
    book.chords,
    book.lyrics,
  ]
  for (const { part, start } of layout(p))
    lines.push('', '[' + part.name + ' · takt ' + (start / barLength(p) + 1) + ']', part.chords, part.lyrics)
  if (book.notes) lines.push('', 'Anteckningar', book.notes)
  download(
    new Blob(['\ufeff' + lines.join('\r\n')], {
      type: 'text/plain;charset=utf-8',
    }),
    p.title + ' - text',
    'txt',
  )
}
function chordText(p: Song, start: number, end: number, source: ReturnType<typeof sources>[number]) {
  const spans = sounding(p, source.trackId, start, end, source.clipId).filter((s) => !s.barFragment)
  if (spans[0]?.limited) return { error: 'För många ackordbyten. Välj en kortare del.' }
  if (spans.some((s) => s.status === 'overlap'))
    return { error: 'Flera klipp överlappar. Välj ett enskilt klipp.' }
  if (!spans.some((s) => s.symbol && (s.status === 'verified' || s.status === 'suggested')))
    return { error: 'Inga tydliga ackord. Prova ett annat spår.' }
  const bars: string[][] = []
  for (const span of spans) {
    const index = Math.floor((span.start - start + 1e-7) / barLength(p))
    const tokens = (bars[index] ??= [])
    const symbol =
      span.status === 'rest'
        ? '–'
        : span.status === 'unknown'
          ? '?'
          : span.symbol + (span.status === 'suggested' ? '?' : '')
    if (tokens.at(-1) !== symbol) tokens.push(symbol)
  }
  const text = bars.map((tokens) => tokens.join(' ')).join(' | ')
  return text.length > 1000 ? { error: 'För långt för ackordfältet. Välj en kortare del.' } : { text }
}

function FetchChords({
  p,
  start,
  end,
  entry,
  blocked,
  insert,
}: {
  p: Song
  start: number
  end: number
  entry: string
  blocked: boolean
  insert: (value: string) => void
}) {
  const options = useMemo(() => sources(p, start, end), [p.tracks, start, end, p.tonality])
  const keyOf = (o: (typeof options)[number]) => JSON.stringify([o.trackId, o.clipId])
  const [key, choose] = useState(() => (options.length === 1 ? keyOf(options[0]) : ''))
  const source = options.find((o) => keyOf(o) === key)
  const result = useMemo(
    () => (source ? chordText(p, start, end, source) : undefined),
    [source, p.tracks, p.tonality, p.bpm, p.meter, start, end],
  )
  if (!options.length) return <small>Här finns inget ackordunderlag. Lägg till ett ackordklipp först.</small>
  const append = entry && result?.text ? entry + ' | ' + result.text : ''
  return (
    <div className="fetchChords">
      <select
        aria-label="Hämta ackord från"
        value={source ? key : ''}
        onChange={(e) => choose(e.target.value)}
      >
        <option value="">Välj källa</option>
        {options.map((o) => (
          <option key={keyOf(o)} value={keyOf(o)}>
            {o.label}
          </option>
        ))}
      </select>
      <div role="status">
        {result?.error}
        {result?.text && (
          <>
            <p>{result.text}</p>
            <small>
              Lodräta streck skiljer takterna åt. Ett tankstreck betyder paus och frågetecken visar osäkra
              eller okända ackord. Du får en redigerbar kopia.
            </small>
          </>
        )}
      </div>
      {result?.text && (
        <>
          {entry && append.length <= 1000 && (
            <button onClick={() => insert(append)} disabled={blocked}>
              Lägg till sist
            </button>
          )}
          <button disabled={blocked} onClick={() => insert(result.text)}>
            {entry ? 'Ersätt befintliga ackord' : 'Infoga ackord'}
          </button>
        </>
      )}
    </div>
  )
}

export function Notebook({
  p,
  change,
  close,
  edit,
  cursor,
  run,
  blocked,
  go,
}: {
  p: Song
  change: (song: Song, key: string) => void
  close: () => void
  edit: () => void
  cursor: RefObject<number>
  run: boolean
  blocked: boolean
  go: (at: number) => void
}) {
  const parts = layout(p),
    book = p.notebook ?? empty
  const [chosen, select] = useState(''),
    [follow, track] = useState(false),
    [preview, previewFor] = useState<string>(),
    [notes, show] = useState(false)
  const current = parts.find((o) => o.part.id === chosen),
    entry = current?.part ?? book
  const panel = usePanelFocus('text', close)
  const holder = useRef<HTMLTextAreaElement>(null)
  const chordsField = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!follow || notes || !parts.length) return
    const update = () => {
      if (document.activeElement === holder.current) return
      const section = parts.find((o) => o.start <= cursor.current && o.end > cursor.current)
      if (section) select(section.part.id)
    }
    update()
    const timer = setInterval(update, 140)
    return () => clearInterval(timer)
  }, [follow, p.sections, run, p.meter, notes])
  function write(field: 'lyrics' | 'chords' | 'notes', v: string, imported = false) {
    if (blocked) return
    if (current && field !== 'notes')
      change(
        {
          ...p,
          sections: p.sections!.map((s) => (s === current.part ? { ...s, [field]: v } : s)),
        },
        imported ? 'import' + uid() : field + current.part.id,
      )
    else change({ ...p, notebook: { ...book, [field]: v } }, field)
  }
  return (
    <aside {...panel} aria-label="Textstudio" className="notebook" style={tint(current?.part.color ?? 1)}>
      <div className="bookHeading">
        <NotebookPen />
        <b>Textstudio</b>
        <Btn label="Stäng textstudio" onClick={close}>
          <X />
        </Btn>
      </div>
      <div className="studyTabs">
        <button aria-pressed={!notes} onClick={() => show(false)}>
          Låttext
        </button>
        <button
          aria-pressed={notes}
          onClick={() => {
            previewFor(undefined)
            show(true)
          }}
        >
          Anteckningar
        </button>
      </div>
      {notes ? (
        <label className="bookPaper">
          Idéer för hela projektet
          <textarea
            aria-label="Anteckningar"
            readOnly={blocked}
            maxLength={20000}
            value={book.notes}
            onChange={(e) => write('notes', e.target.value)}
            placeholder="Instrument, arrangemang, idéer till nästa vers…"
          />
        </label>
      ) : (
        <>
          <div className="bookParts">
            <select
              aria-label="Text för låtdel"
              value={current?.part.id ?? ''}
              onChange={(e) => {
                track(false)
                previewFor(undefined)
                select(e.target.value)
              }}
            >
              <option value="">Hela låten</option>
              {parts.map(({ part, start }) => (
                <option key={part.id} value={part.id}>
                  {part.name} · takt {start / barLength(p) + 1}
                </option>
              ))}
            </select>
            <Btn
              label="Gå till vald låtdel"
              disabled={!current || blocked}
              onClick={() => go(current!.start)}
            >
              <LocateFixed />
            </Btn>
          </div>
          <div className="bookFollow">
            <button disabled={blocked} onClick={edit}>
              <ListMusic />
              Låtstruktur
            </button>
            <label>
              <input
                type="checkbox"
                disabled={!parts.length}
                checked={follow && !!parts.length}
                onChange={(e) => {
                  previewFor(undefined)
                  track(e.target.checked)
                }}
              />{' '}
              Följ låten
            </label>
          </div>
          <label>
            Ackord
            <input
              aria-label="Ackord för texten"
              ref={chordsField}
              value={entry.chords}
              readOnly={blocked}
              maxLength={current ? 1000 : 2000}
              onFocus={() => track(false)}
              onChange={(e) => write('chords', e.target.value)}
              placeholder="C   G   Am   F"
            />
          </label>
          {current && (
            <>
              <button
                disabled={blocked}
                aria-expanded={preview === current.part.id}
                onClick={() => {
                  track(false)
                  previewFor(preview === current.part.id ? undefined : current.part.id)
                }}
              >
                {preview === current.part.id ? 'Avbryt hämtning' : 'Hämta ackord'}
              </button>
              {preview === current.part.id && (
                <FetchChords
                  p={p}
                  start={current.start}
                  end={current.end}
                  blocked={blocked}
                  entry={entry.chords}
                  insert={(value) => {
                    write('chords', value, true)
                    previewFor(undefined)
                    chordsField.current?.focus()
                  }}
                />
              )}
            </>
          )}
          <label className="bookPaper">
            {current
              ? current.part.name + ' · ' + clock((current.start * 60) / p.bpm).slice(0, 5)
              : 'Låttext'}
            <textarea
              ref={holder}
              aria-label="Låttext"
              key={current?.part.id ?? ''}
              value={entry.lyrics}
              readOnly={blocked}
              maxLength={current ? 6000 : 20000}
              onFocus={() => track(false)}
              onChange={(e) => write('lyrics', e.target.value)}
              placeholder="Skriv din text här…"
            />
          </label>
        </>
      )}
      <button className="bookSave" onClick={() => exportText(p)}>
        <Download />
        Hämta allt som textfil
      </button>
    </aside>
  )
}
