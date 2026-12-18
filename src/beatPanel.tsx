import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { AudioLines, Drum, Library, ListMusic, Save, Shuffle, SlidersHorizontal, Trash2 } from 'lucide-react'
import type { Note } from './music'
import {
  type BeatAction,
  type BeatMeter,
  type SavedBeat,
  bankPrefix,
  barHits,
  makeBeat,
  maxBeats,
  readBeats,
  replaceBar,
  saveBeat,
} from './beats'
import './beats.css'

export type BeatPanel = 'ideas' | 'bank' | 'mix'
export function BeatButtons({
  panel,
  change,
  recording,
}: {
  panel: BeatPanel | undefined
  change: (next: BeatPanel | undefined) => void
  recording: boolean
}) {
  return (
    <div className="beatSwitch" role="group" aria-label="Fler verktyg för trummor">
      {(
        [
          ['ideas', 'Rytmverktyg', Drum],
          ['bank', 'Mina beats', Library],
          ['mix', 'Trummix', SlidersHorizontal],
        ] as const
      ).map(([id, label, Icon]) => (
        <button
          key={id}
          disabled={recording}
          aria-pressed={panel === id}
          onClick={() => change(panel === id ? undefined : id)}
        >
          <Icon aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  )
}

type ToolsProps = {
  panel: 'ideas' | 'bank'
  notes: Note[]
  start: number
  steps: number
  meter: BeatMeter
  complete: boolean
  playing: boolean
  commit: (notes: Note[]) => boolean
  message: (text: string) => void
}

export function BeatTools({
  panel,
  notes,
  start,
  steps,
  meter,
  complete,
  playing,
  commit,
  message,
}: ToolsProps) {
  const hits = barHits(notes, start, steps)
  const bar = start / steps + 1
  const blocked = playing
    ? 'Stoppa uppspelningen för att redigera en takt.'
    : !complete
      ? 'Välj en hel takt inuti klippet för att ändra eller spara en rytm.'
      : ''
  function apply(next: Note[]) {
    if (blocked) return
    if (JSON.stringify(next) === JSON.stringify(hits)) {
      message('Inga slag ändrades. Prova en annan rytm.')
      return
    }
    if (commit(replaceBar(notes, start, steps, next)))
      message('Takt ' + bar + ' ändrad. Lyssna, redigera slagen eller ångra.')
  }

  return (
    <div className="beatPanel">
      <div className="beatContext">
        <b>Takt {bar}</b>
        <span>
          {meter} · {hits.length} slag
        </span>
      </div>
      {panel === 'ideas' ? (
        <BeatIdeas hits={hits} meter={meter} apply={apply} blocked={blocked} />
      ) : (
        <BeatBank hits={hits} meter={meter} apply={apply} blocked={blocked} message={message} />
      )}
    </div>
  )
}

type BeatProps = {
  hits: Note[]
  meter: BeatMeter
  apply: (next: Note[]) => void
  blocked: string
}

function BeatIdeas({ hits, meter, apply, blocked }: BeatProps) {
  const [density, setDensity] = useState(3)
  function change(action: BeatAction) {
    apply(makeBeat(action, hits, meter, Math.floor(Math.random() * 2 ** 32), density))
  }
  return (
    <div className="beatBody">
      <div className="beatControls">
        <button
          disabled={!!blocked}
          onClick={() => change('create')}
          title="Ersätt takten med ett nytt grundkomp"
        >
          <Drum aria-hidden="true" />
          Nytt komp
        </button>
        <button
          disabled={!!blocked || !hits.length}
          onClick={() => change('vary')}
          title="Lägg till nya slag mellan pulsslagen"
        >
          <Shuffle aria-hidden="true" />
          Variera
        </button>
        <label>
          Täthet
          <select
            aria-label="Antal nya slag vid variation"
            disabled={!!blocked}
            value={density}
            onChange={(e) => setDensity(+e.target.value)}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                +{n} slag
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={!!blocked}
          onClick={() => change('fill')}
          title="Lägg till ett avslut på de sista fyra stegen"
        >
          <ListMusic aria-hidden="true" />
          Gör ett fill
        </button>
        <button
          disabled={!!blocked || !hits.length}
          onClick={() => change('feel')}
          title="Variera slagstyrkan och behåll rytmen"
        >
          <AudioLines aria-hidden="true" />
          Levande anslag
        </button>
      </div>
      <p role="status">
        {blocked ||
          'Nytt komp ersätter takten. Variera och Gör ett fill lägger till slag. Levande anslag ändrar bara styrkan.'}
      </p>
    </div>
  )
}

function BeatBank({ hits, meter, apply, blocked, message }: BeatProps & { message: (text: string) => void }) {
  const [items, list] = useState<SavedBeat[]>([])
  const [name, rename] = useState('')
  const [id, select] = useState('')
  const [deleteId, confirm] = useState('')
  const [problem, error] = useState(false)
  const hint = useId()
  const nameInput = useRef<HTMLInputElement>(null)
  const deleteButton = useRef<HTMLButtonElement>(null)
  const keepButton = useRef<HTMLButtonElement>(null)
  const savedList = useRef<HTMLSelectElement>(null)
  const applyButton = useRef<HTMLButtonElement>(null)
  const current = items.find((b) => b.id === id)
  const mismatch = current && current.meter !== meter
  const asking = !!current && deleteId === id
  // If a second tab changes the bank, don't steal focus from the name field
  // or another control the user has moved to while the question was open.
  const wasAsking = useRef(false)
  useLayoutEffect(() => {
    if (asking) keepButton.current?.focus()
    else if (wasAsking.current && document.activeElement === document.body)
      (current ? deleteButton : nameInput).current?.focus()
    wasAsking.current = asking
  }, [asking])
  function refresh(next?: string) {
    try {
      const all = readBeats(localStorage)
      const first = all.find((b) => b.meter === meter) ?? all[0]
      // Another tab can remove the last usable beat while its controls have focus.
      const active = document.activeElement
      if (
        !first &&
        (active === savedList.current || active === deleteButton.current || active === applyButton.current)
      )
        nameInput.current?.focus()
      else if (active === applyButton.current && first?.meter !== meter) savedList.current?.focus()
      list(all)
      select((prev) => next ?? (all.some((b) => b.id === prev) ? prev : (first?.id ?? '')))
      error(false)
    } catch {
      error(true)
    }
    confirm('')
  }
  useEffect(() => {
    refresh()
    const changed = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith(bankPrefix)) refresh()
    }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [meter])
  function save() {
    try {
      const saved = saveBeat(localStorage, { name: name.trim(), meter, notes: hits })
      if (saved.error) return message(saved.error)
      // Clearing the name disables the save button and would drop focus.
      nameInput.current?.focus()
      refresh(saved.id)
      rename('')
      message('Sparade ' + name.trim() + ' i Mina beats på den här enheten.')
    } catch {
      message('Kunde inte spara takten. Kontrollera ledigt utrymme och webbläsarens lagring.')
    }
  }
  function remove() {
    if (!current) return
    try {
      localStorage.removeItem(current.id)
      refresh()
      message('Raderade ' + current.name + ' från Mina beats. Låten är oförändrad.')
    } catch {
      message('Det gick inte att radera beatet. Kontrollera webbläsarens lagring.')
    }
  }
  return (
    <div className="beatBody">
      <div className="beatControls">
        <input
          ref={nameInput}
          aria-label="Namn på beat"
          placeholder="Namn på beat"
          value={name}
          maxLength={36}
          disabled={problem}
          onChange={(e) => {
            rename(e.target.value)
            confirm('')
          }}
        />
        <button disabled={problem || !!blocked || !hits.length || !name.trim()} onClick={save}>
          <Save aria-hidden="true" />
          Spara takt
        </button>
        <select
          ref={savedList}
          aria-label="Sparade beats"
          aria-describedby={hint}
          value={id}
          disabled={problem || !items.length}
          onChange={(e) => {
            select(e.target.value)
            confirm('')
          }}
        >
          {!items.length && <option value="">Inga sparade beats</option>}
          {items.map((b) => (
            <option key={b.id} value={b.id}>
              {b.meter} · {b.name}
            </option>
          ))}
        </select>
        <button
          ref={applyButton}
          disabled={problem || !!blocked || !current || mismatch}
          onClick={() => current && apply(current.notes)}
        >
          Använd i takt
        </button>
        {asking ? (
          <>
            <button ref={keepButton} aria-describedby={hint} onClick={() => confirm('')}>
              Behåll
            </button>
            <button className="beatRemove" aria-describedby={hint} onClick={remove}>
              Bekräfta radering
            </button>
          </>
        ) : (
          <button ref={deleteButton} disabled={problem || !current} onClick={() => confirm(id)}>
            <Trash2 aria-hidden="true" />
            Radera beat
          </button>
        )}
      </div>
      <p role="status" id={hint}>
        {problem
          ? 'Mina beats kräver att lokal lagring är tillåten.'
          : asking
            ? 'Radera ”' + current.name + '” från den här enheten? Det går inte att ångra.'
            : blocked ||
              (mismatch
                ? 'Beatet är i ' + current.meter + '. Välj ett beat i ' + meter + ' för den här låten.'
                : items.length +
                  '/' +
                  maxBeats +
                  ' på den här enheten. Använd i takt ersätter rytm och anslag men behåller ljud och mix.')}
      </p>
    </div>
  )
}
