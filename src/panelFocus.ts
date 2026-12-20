import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'

// Panels stay open while editing elsewhere. Only restore focus if it was still inside.
export function usePanelFocus(tool: 'text' | 'effect' | 'mix', close: () => void) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const panel = ref.current
    const opener = document.querySelector<HTMLElement>(`.dock [data-tool="${tool}"]`)
    if (opener?.matches(':focus-visible')) panel?.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
    return () => {
      if (panel?.contains(document.activeElement)) opener?.focus()
    }
  }, [tool])

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.key !== 'Escape') return
    e.stopPropagation()
    if (e.nativeEvent.isComposing || e.defaultPrevented || e.target instanceof HTMLSelectElement) return
    close()
  }
  return { ref, onKeyDown }
}
