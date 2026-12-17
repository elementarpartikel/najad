import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react'
import { Repeat2 } from 'lucide-react'
import type { Song, Track, Clip } from './music'
import { Shape } from './components'

// A viewport shows at most 17 bars at minimum zoom. Keep a full extra
// block on either side, without removing any focusable clips from the DOM.
export const BarNumbers = memo(function BarNumbers({
  viewport,
  length,
  bar,
}: {
  viewport: RefObject<HTMLDivElement | null>
  length: number
  bar: number
}) {
  const block = 32
  const [page, setPage] = useState(0)
  useEffect(() => {
    const el = viewport.current
    if (!el || length <= 3 * block) return
    const update = () => setPage(Math.floor(el.scrollLeft / (block * bar)))
    update()
    el.addEventListener('scroll', update)
    return () => el.removeEventListener('scroll', update)
  }, [viewport, bar, length])
  const start = Math.max(0, Math.min((page - 1) * block, length - 3 * block))
  return Array.from({ length: Math.min(length, 3 * block) }, (_, n) => (
    <span key={start + n} style={{ position: 'absolute', left: (start + n) * bar, top: 0, bottom: 0 }}>
      {start + n + 1}
    </span>
  ))
})

type ClipActions = {
  track: (id: string) => Track
  drag: (e: PointerEvent<HTMLDivElement>, t: Track, c: Clip) => void
  edit: (t: Track, c: Clip) => void
  key: (e: KeyboardEvent<HTMLDivElement>, t: Track, c: Clip) => void
}

// Keep handlers current even when only transport, tool or dialog state changes.
export function useClipActions(actions: ClipActions) {
  const ref = useRef(actions)
  useLayoutEffect(() => {
    ref.current = actions
  })
  return ref
}

export const TrackClips = memo(function TrackClips({
  id,
  name,
  clips,
  bpm,
  assets,
  px,
  selectedIds,
  ghost,
  moving,
  actions,
}: {
  id: string
  name: string
  clips: Clip[]
  bpm: number
  assets: Song['assets']
  px: number
  selectedIds: ReadonlySet<string>
  ghost: Clip | null
  moving: number
  actions: RefObject<ClipActions>
}) {
  return clips.map((c) => {
    const marked = selectedIds.has(c.id)
    const item = ghost?.id === c.id ? ghost : moving && marked ? { ...c, start: c.start + moving } : c
    return (
      <div
        key={c.id}
        tabIndex={0}
        role="button"
        aria-label={c.sound.name + ' på ' + name}
        aria-description={
          'Start vid slag ' +
          (c.start + 1).toFixed(2).replace('.', ',') +
          ', längd ' +
          c.len.toFixed(2).replace('.', ',') +
          ' slag. Enter eller mellanslag markerar. Skift och piltangent flyttar markerade klipp.' +
          (c.sound.notes || c.sound.file ? ' F2 redigerar.' : '')
        }
        data-clip={c.id}
        aria-pressed={marked}
        className={'clip ' + (marked ? 'selected' : '')}
        style={{ left: item.start * px, width: Math.max(5, item.len * px - 2) }}
        onPointerDown={(e) => actions.current.drag(e, actions.current.track(id), c)}
        onDoubleClick={() => actions.current.edit(actions.current.track(id), c)}
        onKeyDown={(e) => actions.current.key(e, actions.current.track(id), c)}
      >
        <div className="clipTitle">
          <span>{c.sound.name}</span>
          {c.sound.beats && <Repeat2 size={12} />}
        </div>
        <Shape
          c={item}
          bpm={bpm}
          asset={c.sound.file ? assets[c.sound.file] : undefined}
          width={Math.max(1, item.len * px)}
        />
        <div
          className="extend"
          title={c.sound.beats ? 'Dra för att ändra längd eller upprepa' : 'Dra för att trimma slutet'}
        />
        <div className="extend trim" title="Dra för att trimma början" />
      </div>
    )
  })
})
