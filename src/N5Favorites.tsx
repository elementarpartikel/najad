import { useEffect, useId, useRef, useState } from 'react'
import { isN5Patch, type N5Patch } from './n5'
import { n5Library } from './storage'
import './n5Favorites.css'

type Props = { patch: N5Patch; load: (patch: N5Patch) => void }
type Favorite = { id: string; name: string; patch: N5Patch }
const channel = 'najad-n5-favorites-1'
const unreadable = 'Kunde inte läsa Mina N-5-klanger. Låtens ljud finns kvar på spåret.'
const limit = 48
const collator = new Intl.Collator('sv', { sensitivity: 'accent' })
const clean = (s: string) =>
  s
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .trim()
    .replace(/\s+/gu, ' ')
const valid = (s: string) => s.length > 0 && s.length <= 40 && !/\p{Cc}/u.test(s)
const taken = (list: Favorite[], name: string) => list.some((f) => !collator.compare(f.name, name))

// Reject the entire library if any entry is unknown. A later edit must not erase it.
function decode(stored: unknown = []): Favorite[] | string {
  if (!Array.isArray(stored) || stored.length > limit || Object.keys(stored).length !== stored.length)
    return unreadable
  for (const [i, f] of stored.entries()) {
    if (
      !f ||
      Object.keys(f).length !== 3 ||
      typeof f.id !== 'string' ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(f.id) ||
      typeof f.name !== 'string' ||
      !valid(f.name) ||
      f.name !== clean(f.name) ||
      !isN5Patch(f.patch) ||
      stored.slice(0, i).some((other) => other.id === f.id) ||
      taken(stored.slice(0, i), f.name)
    )
      return unreadable
  }
  return stored
}

export function N5Favorites({ patch, load }: Props) {
  const [open, toggle] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  function close() {
    toggle(false)
    trigger.current?.focus()
  }
  return (
    <>
      <button
        type="button"
        ref={trigger}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => toggle(!open)}
      >
        Mina N-5-klanger
      </button>
      {open && <Library id={id} patch={patch} load={load} close={close} />}
    </>
  )
}

function Library({ patch, load, close, id }: Props & { close: () => void; id: string }) {
  const [state, set] = useState<Favorite[] | string>([])
  const [revision, refresh] = useState(0)
  const [name, rename] = useState('')
  const [choice, choose] = useState('')
  const [pending, confirm] = useState<Favorite>()
  const [busy, saving] = useState(false)
  const [status, report] = useState('')
  const select = useRef<HTMLSelectElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const list = typeof state === 'string' ? [] : state
  const selected = list.find((f) => f.id === choice)
  useEffect(() => {
    const changed = () => refresh((n) => n + 1)
    const updates = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(channel) : null
    if (updates) updates.onmessage = changed
    window.addEventListener('focus', changed)
    return () => {
      updates?.close()
      window.removeEventListener('focus', changed)
    }
  }, [])
  useEffect(() => {
    let active = true
    void n5Library
      .read()
      .then(decode)
      .catch(() => unreadable)
      .then((result) => {
        if (active) set(result)
      })
    return () => {
      active = false
    }
  }, [revision])

  async function edit(remove?: Favorite) {
    if (busy) return
    const label = clean(name)
    const newId = remove ? '' : crypto.randomUUID()
    saving(true)
    confirm(undefined)
    report('')
    if (remove) select.current?.focus()
    else input.current?.focus()
    try {
      const error = await n5Library.edit((stored) => {
        const current = decode(stored)
        if (typeof current === 'string') return current
        if (remove) {
          const index = current.findIndex(
            (f) =>
              f.id === remove.id &&
              f.name === remove.name &&
              JSON.stringify(f.patch) === JSON.stringify(remove.patch),
          )
          if (index < 0) return 'Klangen har ändrats eller tagits bort i en annan flik.'
          current.splice(index, 1)
        } else {
          if (!valid(label)) return 'Skriv ett namn med 1–40 tecken.'
          if (taken(current, label)) return 'Det namnet används redan.'
          if (current.length >= limit) return 'Du kan spara högst 48 N-5-klanger.'
          if (!isN5Patch(patch)) return 'Kontrollera klangens inställningar.'
          current.push({ id: newId, name: label, patch })
        }
        return current
      })
      if (error) return report(error)
      choose(newId)
      if (!remove) rename('')
      report(remove ? remove.name + ' togs bort.' : label + ' sparades.')
      // The panel that started the write may already have closed.
      if (typeof BroadcastChannel !== 'undefined') {
        const sender = new BroadcastChannel(channel)
        sender.postMessage(null)
        sender.close()
      }
    } catch {
      report('Kunde inte spara ändringen. Kontrollera ledigt utrymme och webbläsarens lagringsinställningar.')
    } finally {
      saving(false)
      refresh((n) => n + 1)
    }
  }
  const blocked = busy || typeof state === 'string'
  return (
    <div
      id={id}
      role="group"
      aria-label="Mina N-5-klanger"
      className="n5Favorites"
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Escape') {
          e.preventDefault()
          close()
        } else if (e.target === input.current && e.key === 'Enter') {
          e.preventDefault()
          if (!blocked && !e.repeat) void edit()
        }
      }}
    >
      <div>
        <input
          autoFocus
          ref={input}
          aria-label="Namn på ny N-5-klang"
          placeholder="Namn på ny klang"
          value={name}
          maxLength={40}
          readOnly={busy}
          onChange={(e) => {
            rename(e.target.value)
            report('')
            confirm(undefined)
          }}
        />
        <button type="button" disabled={blocked} onClick={() => void edit()}>
          Spara ny klang
        </button>
      </div>
      <div>
        <select
          aria-label="Sparade N-5-klanger"
          ref={select}
          value={selected?.id ?? ''}
          onChange={(e) => {
            choose(e.target.value)
            confirm(undefined)
            report('')
          }}
        >
          <option value="" disabled>
            Välj klang ({list.length}/{limit})
          </option>
          {list.map((f, i) => (
            <option value={f.id} key={f.id}>
              {i + 1}. {f.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!selected || busy}
          onClick={() => {
            if (selected) {
              load(selected.patch)
              close()
            }
          }}
        >
          Hämta klang
        </button>
        <button
          type="button"
          disabled={!pending && (!selected || busy)}
          onClick={() => (pending ? confirm(undefined) : confirm(selected))}
        >
          {pending ? 'Avbryt' : 'Ta bort klang'}
        </button>
        {pending && (
          <button type="button" disabled={blocked} onClick={() => void edit(pending)}>
            Bekräfta borttagning
          </button>
        )}
        <button type="button" onClick={close}>
          Stäng klanglistan
        </button>
      </div>
      <div role="status">
        {typeof state === 'string'
          ? state
          : pending
            ? 'Ta bort ”' + pending.name + '” från den här enheten?'
            : status || 'Sparas i den här webbläsaren. Spårets klang följer med låten.'}
      </div>
    </div>
  )
}
