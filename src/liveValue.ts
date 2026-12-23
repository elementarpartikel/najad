import { useSyncExternalStore } from 'react'

// Keep performance feedback local to the indicators. Playing a note should
// not render the piano roll or rebuild the instrument editor.
export function liveValue<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    read: () => value,
    set(next: T) {
      if (Object.is(value, next)) return
      value = next
      for (const notify of listeners) notify()
    },
    subscribe(notify: () => void) {
      listeners.add(notify)
      return () => {
        listeners.delete(notify)
      }
    },
  }
}

export type LiveValue<T> = ReturnType<typeof liveValue<T>>
export function useLiveValue<T>(source: LiveValue<T>) {
  return useSyncExternalStore(source.subscribe, source.read)
}
