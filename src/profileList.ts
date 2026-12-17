import { useEffect, useState } from 'react'

// Read the latest profile state before editing a list in a second window.
// Keep session changes available when storage is disabled or full.
export function useProfileList<T extends number | string>(
  key: string,
  valid: (value: unknown) => value is T,
) {
  function read(fallback: T[]): T[] {
    try {
      const data: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
      return Array.isArray(data) ? [...new Set(data.filter(valid))] : []
    } catch {
      return fallback
    }
  }
  const [values, set] = useState<T[]>(() => read([]))
  const [localOnly, mark] = useState(false)
  useEffect(() => {
    function refresh(e: StorageEvent) {
      if ((e.key === key || e.key === null) && !localOnly) set(read([]))
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [key, localOnly])
  function update(change: (previous: T[]) => T[]) {
    const next = change(localOnly ? values : read(values))
    if (localOnly) {
      set(next)
      return false
    }
    try {
      if (next.length) localStorage.setItem(key, JSON.stringify(next))
      else localStorage.removeItem(key)
    } catch {
      mark(true)
      set(next)
      return false
    }
    set(next)
    return true
  }
  return [values, update] as const
}
