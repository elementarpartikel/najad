import { useEffect, useMemo, useRef, useState } from 'react'
import { isSynthPatch, sameSynth, type SynthPatch } from './synth'
import { synthLibrary } from './storage'

export type SynthFavorite = { id: string; name: string; patch: SynthPatch }
export const maxSynthFavorites = 48
export const maxFavoriteName = 40
const channel = 'najad-synth-favorites-1'
const collate = new Intl.Collator('sv', { sensitivity: 'accent' })
const validName = (name: string) =>
  name.length > 0 && name.length <= maxFavoriteName && !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name)
const sameName = (a: string, b: string) => collate.compare(a, b) === 0

// The option text collapses spaces. Do not let pasted formatting marks
// distinguish two otherwise identical names. Preserve the actual text for editing.
const visibleName = (name: string) =>
  name
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .trim()
    .replace(/\s+/gu, ' ')

// 0.20.0 allowed blank-looking and visually duplicate entries. Never change
// their names on read. Number the list if labels could be confused.
function favoriteLabels(favorites: SynthFavorite[]) {
  const names = favorites.map((item) => visibleName(item.name))
  const used = ['Välj favorit igen', 'Ny favorit (' + names.length + '/' + maxSynthFavorites + ')']
  const numbered = names.some((name) => {
    if (!name || used.some((other) => sameName(other, name))) return true
    used.push(name)
    return false
  })
  return (item: SynthFavorite) => {
    if (!numbered) return item.name
    const index = favorites.findIndex((f) => f.id === item.id)
    return index + 1 + '. ' + (names[index] ? item.name : 'Utan namn')
  }
}

// Keep a damaged or unknown library intact. Never rebuild it from only the readable entries.
const unreadable = 'Det går inte att läsa Mina klanger. Låtens ljud finns kvar i klippen.'
function decode(favorites: unknown = []): SynthFavorite[] | string {
  if (!Array.isArray(favorites) || favorites.length > maxSynthFavorites) return unreadable
  for (const [i, f] of favorites.entries()) {
    if (
      !f ||
      Object.keys(f).length !== 3 ||
      typeof f.id !== 'string' ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(f.id) ||
      typeof f.name !== 'string' ||
      !validName(f.name) ||
      f.name !== f.name.trim() ||
      !isSynthPatch(f.patch) ||
      favorites.slice(0, i).some((other) => other.id === f.id || sameName(other.name, f.name))
    )
      return unreadable
  }
  return favorites
}

export function useSynthFavorites() {
  const [state, set] = useState<SynthFavorite[] | string>([])
  const label = useMemo(() => favoriteLabels(typeof state === 'string' ? [] : state), [state])
  const [revision, refresh] = useState(0)
  const updates = useRef<BroadcastChannel>(undefined)
  useEffect(() => {
    const changed = () => refresh((n) => n + 1)
    if (typeof BroadcastChannel !== 'undefined') {
      updates.current = new BroadcastChannel(channel)
      updates.current.onmessage = changed
    }
    window.addEventListener('focus', changed)
    return () => {
      updates.current?.close()
      updates.current = undefined
      window.removeEventListener('focus', changed)
    }
  }, [])
  useEffect(() => {
    let active = true
    void synthLibrary
      .read()
      .then(decode)
      .catch(() => unreadable)
      .then((value) => {
        if (active) set(value)
      })
    return () => {
      active = false
    }
  }, [revision])

  async function edit(change: (list: SynthFavorite[]) => string) {
    try {
      const error = await synthLibrary.edit((stored) => {
        const favorites = decode(stored)
        if (typeof favorites === 'string') return favorites
        return change(favorites) || favorites
      })
      // The panel may have closed while its transaction was pending.
      if (!error && typeof BroadcastChannel !== 'undefined') {
        const sender = updates.current ?? new BroadcastChannel(channel)
        sender.postMessage(null)
        if (!updates.current) sender.close()
      }
      return error
    } catch {
      return 'Kunde inte spara Mina klanger. Kontrollera ledigt utrymme och webbläsarens lagringsinställningar.'
    } finally {
      refresh((n) => n + 1)
    }
  }

  function update(favorite: SynthFavorite | undefined, name: string, patch: SynthPatch) {
    return edit((list) => {
      const index = favorite ? current(list, favorite) : -1
      if (favorite && index < 0) return stale
      const label = name.trim()
      const visible = visibleName(label)
      if (!validName(label) || !visible) return 'Skriv ett namn med 1–' + maxFavoriteName + ' tecken.'
      if (
        list.some(
          (f, i) => i !== index && (sameName(f.name, label) || sameName(visibleName(f.name), visible)),
        )
      )
        return 'Det namnet används redan.'
      if (!isSynthPatch(patch)) return 'Kontrollera klangens inställningar.'
      if (favorite) list[index].name = label
      else {
        if (list.length >= maxSynthFavorites) return 'Du kan spara högst ' + maxSynthFavorites + ' klanger.'
        list.push({ id: crypto.randomUUID(), name: label, patch })
      }
      return ''
    })
  }

  return {
    label,
    favorites: typeof state === 'string' ? [] : state,
    error: typeof state === 'string' ? state : '',
    add: (name: string, patch: SynthPatch) => update(undefined, name, patch),
    rename: (favorite: SynthFavorite, name: string) => update(favorite, name, favorite.patch),
    remove: (favorite: SynthFavorite) =>
      edit((list) => {
        const index = current(list, favorite)
        if (index < 0) return stale
        list.splice(index, 1)
        return ''
      }),
  }
}

const stale = 'Favoriten har ändrats eller tagits bort i en annan flik. Kontrollera listan.'
function current(list: SynthFavorite[], expected: SynthFavorite) {
  return list.findIndex(
    (f) => f.id === expected.id && f.name === expected.name && sameSynth(f.patch, expected.patch),
  )
}
