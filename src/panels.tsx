import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { useDragReset } from './drag'
import { usePanelFocus } from './panelFocus'
import {
  Power,
  Plus,
  X,
  Trash2,
  Waves,
  AudioWaveform,
  SlidersHorizontal,
  Flame,
  AudioLines,
  Disc3,
  Search,
  GripHorizontal,
} from 'lucide-react'
import { effects, type Effect, type Track, type Cycle, bound } from './music'
import { Btn, Range, tint } from './components'

import { settings } from './effects'
const fxIcons = [Waves, Disc3, SlidersHorizontal, Flame, AudioLines, AudioWaveform]
const descriptions = [
  'Ge ljudet rum och efterklang',
  'Eko som följer tempot',
  'Lyft diskanten och dämpa basen',
  'Ge ljudet mer bett',
  'Jämna ut ljudstyrkan',
  'Gör tonen fylligare',
]
const categories = ['Rum', 'Rum', 'Ton', 'Ton', 'Dynamik', 'Modulering']
export function Effects({
  request,
  tracks,
  current,
  choose,
  apply,
  close,
  add,
}: {
  request: number
  tracks: Track[]
  current?: Track
  choose: (id: string) => void
  apply: (fx: Effect[], key?: string) => void
  close: () => void
  add: () => void
}) {
  const panel = usePanelFocus('effect', close, request)
  const searchField = useRef<HTMLInputElement>(null)
  const focusEffect = useRef<HTMLElement | null>(null)
  // An edit (including Undo) can disable or unmount the focused control.
  // Follow its effect only when the browser has actually lost that focus.
  useLayoutEffect(() => {
    const previous = focusEffect.current
    if (!previous || (previous.isConnected && !previous.matches(':disabled'))) return
    focusEffect.current = null
    const active = document.activeElement
    if (active !== document.body && active !== previous) return
    const type = previous.closest<HTMLElement>('[data-effect]')?.dataset.effect
    const target = panel.ref.current?.querySelector<HTMLButtonElement>(
      `button[data-effect="${type}"]:enabled`,
    )
    if (target) target.focus()
    else searchField.current?.focus()
  })
  const [query, search] = useState(''),
    [category, filter] = useState('Alla')
  const chain = current?.effects ?? []
  const matches = effects.filter(
    (type, i) =>
      (category === 'Alla' || categories[i] === category) &&
      (type + ' ' + descriptions[i]).toLowerCase().includes(query.toLowerCase()),
  )
  return (
    <aside {...panel} className="fxPanel" aria-label="Effektbibliotek">
      <div className="libTop">
        <div className="libTitle">
          <SlidersHorizontal />
          <h2>Effektbibliotek</h2>
          <Btn label="Stäng effektbibliotek" onClick={close}>
            <X />
          </Btn>
        </div>
        {current ? (
          <select aria-label="Spår för effekter" value={current.id} onChange={(e) => choose(e.target.value)}>
            {tracks.map((t, i) => (
              <option value={t.id} key={t.id}>
                {i + 1} · {t.name}
              </option>
            ))}
          </select>
        ) : (
          <button className="primary" onClick={add}>
            <Plus />
            Lägg till ett spår först
          </button>
        )}
      </div>
      <div
        className="fxScroll"
        onFocusCapture={(e) => {
          focusEffect.current = e.target.closest('[data-effect]') ? e.target : null
        }}
        onBlurCapture={(e) => {
          if (e.target.isConnected && !e.target.matches(':disabled')) focusEffect.current = null
        }}
      >
        {current && (
          <div className="chain">
            {chain.length === 0 && <p>Välj en effekt nedan för att höra den på spåret.</p>}
            {chain.map((fx, i) => {
              const [nameA, valueA, nameB, valueB] = settings[fx.type]
              const patch = (change: Partial<Effect>, key?: string) =>
                apply(
                  chain.map((e) => (e === fx ? { ...e, ...change } : e)),
                  key,
                )
              return (
                <div key={fx.type} className="processor" data-effect={fx.type}>
                  <Btn
                    label={'Aktivera ' + fx.type}
                    data-effect={fx.type}
                    aria-pressed={!fx.bypass}
                    onClick={() => patch({ bypass: !fx.bypass })}
                  >
                    <Power />
                  </Btn>
                  <b>{fx.type}</b>
                  <small>{Math.round(fx.amount * 100)} %</small>
                  <Btn label={'Ta bort ' + fx.type} onClick={() => apply(chain.filter((e) => e !== fx))}>
                    <Trash2 />
                  </Btn>
                  <Range
                    label={'Mängd ' + fx.type}
                    value={fx.amount}
                    set={(amount) => patch({ amount }, current.id + fx.type)}
                  />
                  <details>
                    <summary>Inställningar</summary>
                    <label>
                      {nameA}
                      <Range
                        label={fx.type + ' ' + nameA}
                        value={fx.a ?? valueA}
                        set={(a) => patch({ a }, current.id + fx.type + 'a')}
                      />
                    </label>
                    <label>
                      {nameB}
                      <Range
                        label={fx.type + ' ' + nameB}
                        value={fx.b ?? valueB}
                        set={(b) => patch({ b }, current.id + fx.type + 'b')}
                      />
                    </label>
                    <div>
                      <button
                        disabled={i === 0}
                        onClick={() => {
                          const next = chain.slice()
                          next.splice(i, 1)
                          next.splice(i - 1, 0, fx)
                          apply(next)
                        }}
                      >
                        Flytta upp
                      </button>
                      <button onClick={() => patch({ a: valueA, b: valueB })}>Återställ</button>
                    </div>
                  </details>
                </div>
              )
            })}
          </div>
        )}
        <label className="search">
          <Search />
          <input
            ref={searchField}
            placeholder="Sök effekter"
            aria-label="Sök effekter"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {query && (
            <Btn
              label="Rensa effektsökning"
              onClick={() => {
                searchField.current?.focus()
                search('')
              }}
            >
              <X />
            </Btn>
          )}
        </label>
        <div className="filters">
          {['Alla', ...new Set(categories)].map((s) => (
            <button key={s} aria-pressed={s === category} onClick={() => filter(s)}>
              {s}
            </button>
          ))}
        </div>
        {matches.map((type) => {
          const i = effects.indexOf(type),
            Icon = fxIcons[i]
          const added = chain.some((e) => e.type === type)
          return (
            <Btn
              key={type}
              className="fxOption"
              data-effect={type}
              style={tint(i)}
              label={'Lägg till ' + type}
              disabled={added || !current}
              onClick={() =>
                apply([...chain, { type, bypass: false, amount: type === 'Kompressor' ? 1 : 0.4 }])
              }
            >
              <Icon />
              <span>
                <b>{type}</b>
                <small>{descriptions[i]}</small>
              </span>
              {added ? '✓' : <Plus />}
            </Btn>
          )
        })}
        {!matches.length && <p>Inga effekter matchar sökningen.</p>}
      </div>
    </aside>
  )
}

export function Region({
  project,
  cycle,
  px,
  active,
  snap,
  update,
  disabled,
}: {
  project: object
  cycle: Cycle
  px: number
  active: boolean
  snap: number
  update: (r: Cycle) => void
  disabled: boolean
}) {
  const [draft, set] = useState<Cycle>()
  const watchDrag = useDragReset(project, disabled)
  const range = draft ?? cycle
  const { start, end } = cycle
  function adjust(part: string, delta: number) {
    const shift = (n: number) => (snap ? Math.round((n + delta) / snap) * snap : n + delta)
    if (part === 'start') return { start: bound(shift(start), 0, end - 0.25), end }
    if (part === 'end') return { start, end: bound(shift(end), start + 0.25, 100000) }
    const span = Math.max(0.25, end - start)
    const left = bound(shift(start), 0, 100000 - span)
    return { start: left, end: bound(left + span, left + 0.25, 100000) }
  }
  function drag(e: PointerEvent<HTMLDivElement>) {
    e.stopPropagation()
    if (disabled || e.button !== 0) return
    const part = (e.target as HTMLElement).closest('button')?.dataset.part ?? 'move'
    const el = e.currentTarget
    const finish = watchDrag(el, () => set(undefined))
    el.setPointerCapture(e.pointerId)
    let next = cycle
    el.onpointermove = (ev) => {
      next = Math.abs(ev.clientX - e.clientX) < 3 ? cycle : adjust(part, (ev.clientX - e.clientX) / px)
      set(next)
    }
    el.onpointerup = () => {
      finish()
      if (next.start !== start || next.end !== end) update(next)
    }
  }
  function handle(part: string, label: string) {
    return (
      <Btn
        label={label}
        data-part={part}
        disabled={disabled}
        onKeyDown={(e) => {
          if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
          e.preventDefault()
          e.stopPropagation()
          update(adjust(part, (e.key === 'ArrowLeft' ? -1 : 1) * (snap || 0.25)))
        }}
      >
        {part === 'move' ? <GripHorizontal /> : null}
      </Btn>
    )
  }
  return (
    <div
      className={'region ' + (active ? 'active' : '')}
      style={{ left: range.start * px, width: (range.end - range.start) * px }}
      onPointerDown={drag}
    >
      {handle('start', 'Flytta loopstart')}
      {handle('move', 'Flytta loopområde')}
      {handle('end', 'Flytta loopslut')}
    </div>
  )
}
