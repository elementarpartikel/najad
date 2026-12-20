import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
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
import { type Song, type Section, barLength, clock, end, uid } from './music'
import { Btn } from './components'
import { download } from './storage'
import { arrange, layout, colors, newSection, labels } from './arrange'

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

export function Structure({
  p,
  change,
  go,
}: {
  p: Song
  change: (p: Song, key?: string) => void
  go: (at: number, to?: number) => void
}) {
  const parts = p.sections ?? [],
    ranges = layout(p)
  const [music, include] = useState(true),
    [error, fail] = useState('')
  function patch(i: number, values: Partial<Section>) {
    change(
      { ...p, sections: parts.map((s, k) => (i === k ? { ...s, ...values } : s)) },
      'name' in values ? 'part' + parts[i].id : '',
    )
  }
  function move(i: number, k: number, copy = false) {
    if (!Number.isInteger(i) || i < 0 || i >= parts.length || k < 0 || k > parts.length || (!copy && i === k))
      return
    const next = parts.slice(),
      s = parts[i],
      id = uid()
    if (!copy) next.splice(i, 1)
    next.splice(k, 0, copy ? { ...s, id } : s)
    try {
      change(arrange(p, next, music, copy ? { source: s.id, id } : undefined))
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
  }
  const total = Math.ceil(end(p) / barLength(p))
  return (
    <div className="structure">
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
            onClick={() => change({ ...p, sections: [...parts, newSection(i, i === 0 || i === 6 ? 2 : 4)] })}
          >
            <Plus />
            {n}
          </button>
        ))}
      </div>
      {!parts.length ? (
        <div className="partStarter">
          <ListMusic />
          <b>Hur ska låten börja?</b>
          <p>Välj en del ovan eller utgå från en färdig form.</p>
          <button
            className="primary"
            onClick={() =>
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
            }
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
                <Btn label={'Flytta upp del ' + (i + 1)} disabled={!i} onClick={() => move(i, i - 1)}>
                  <ArrowUp />
                </Btn>
                <Btn
                  label={'Flytta ned del ' + (i + 1)}
                  disabled={i === parts.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown />
                </Btn>
                <Btn
                  label={'Duplicera del ' + (i + 1)}
                  disabled={parts.length >= 64}
                  onClick={() => move(i, i + 1, true)}
                >
                  <Copy />
                </Btn>
                <Btn label={'Ta bort del ' + (i + 1)} onClick={() => remove(i)}>
                  <Trash2 />
                </Btn>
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
    new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/plain;charset=utf-8' }),
    p.title + ' - text',
    'txt',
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
    [notes, show] = useState(false)
  const current = parts.find((o) => o.part.id === chosen),
    entry = current?.part ?? book
  const panel = usePanelFocus('text', close)
  const holder = useRef<HTMLTextAreaElement>(null)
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
  function write(field: 'lyrics' | 'chords' | 'notes', v: string) {
    if (blocked) return
    if (current && field !== 'notes')
      change(
        { ...p, sections: p.sections!.map((s) => (s === current.part ? { ...s, [field]: v } : s)) },
        field + current.part.id,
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
        <button aria-pressed={notes} onClick={() => show(true)}>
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
                onChange={(e) => track(e.target.checked)}
              />{' '}
              Följ låten
            </label>
          </div>
          <label>
            Ackord
            <input
              aria-label="Ackord för texten"
              value={entry.chords}
              readOnly={blocked}
              maxLength={current ? 1000 : 2000}
              onFocus={() => track(false)}
              onChange={(e) => write('chords', e.target.value)}
              placeholder="C   G   Am   F"
            />
          </label>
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
