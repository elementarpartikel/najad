import { useLayoutEffect, useRef } from 'react'

// Pointer capture outlives keyboard edits. Detach the original element's
// handlers even when Undo followed by Redo returns the same song object.
export function useDragReset(project: object, blocked: boolean) {
  const pending = useRef<(() => void) | null>(null)
  useLayoutEffect(
    () => () => {
      pending.current?.()
    },
    [project, blocked],
  )
  return (element: HTMLElement, clear: () => void) => {
    pending.current?.()
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish()
    }
    window.addEventListener('keydown', escape, true)
    const finish = () => {
      window.removeEventListener('keydown', escape, true)
      element.onpointermove =
        element.onpointerup =
        element.onpointercancel =
        element.onlostpointercapture =
          null
      pending.current = null
      clear()
    }
    pending.current = element.onpointercancel = element.onlostpointercapture = finish
    return finish
  }
}
