import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'

// Panels stay open while editing elsewhere. Only restore focus if it was still inside.
export function usePanelFocus(tool: 'text' | 'effect' | 'mix', close: () => void, request = 0) {
  const ref = useRef<HTMLElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const dock = `.dock [data-tool="${tool}"]`
  // A new Fx request can target a different track in an already open panel.
  // A closing Add track dialog has restored focus to its original trigger here.
  useLayoutEffect(() => {
    const active = document.activeElement
    const triggers = tool === 'effect' ? dock + ', .trackFx, .strip .insert, .addTrack' : dock
    if (!(active instanceof HTMLElement) || !active.matches(triggers)) return
    opener.current = active
    if (tool === 'effect' || active.matches(':focus-visible'))
      ref.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
  }, [dock, tool, request])
  useLayoutEffect(() => {
    const panel = ref.current
    return () => {
      if (!panel?.contains(document.activeElement)) return
      opener.current?.focus()
      if (panel.contains(document.activeElement)) {
        const fallback = tool === 'effect' ? dock + ', .addTrack' : dock
        document.querySelector<HTMLElement>(fallback)?.focus()
      }
    }
  }, [dock, tool])

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.key !== 'Escape') return
    e.stopPropagation()
    if (e.nativeEvent.isComposing || e.defaultPrevented || e.target instanceof HTMLSelectElement) return
    close()
  }
  return { ref, onKeyDown }
}
