import { Envelope } from './ClipLevels'
import {
  Fragment,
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
import { patternTitle } from './patternTitle'
import { clipKeyLabel, legacySpeed, loopKey, loopLabel } from './loopKey'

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
    <span
      key={start + n}
      style={{
        position: 'absolute',
        left: (start + n) * bar,
        top: 0,
        bottom: 0,
      }}
    >
      {start + n + 1}
    </span>
  ))
})

type ClipActions = {
  track: (id: string) => Track
  drag: (e: PointerEvent<HTMLDivElement>, t: Track, c: Clip) => void
  edit: (t: Track, c: Clip) => void
  tune: (t: Track, c: Clip) => void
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
  tonality,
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
  tonality?: string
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
    const key = loopLabel(c.sound, { tonality })
    const shownKey = clipKeyLabel(c.sound, { tonality, bpm })
    const title = patternTitle(c.sound, { tonality })
    const keyInfo = legacySpeed(c.sound, bpm)
      ? 'Original ' + key + ', tonhöjden följer tempot'
      : 'Tonart ' + key
    const editable = key && loopKey(c.sound) && item.len * px >= 85
    return (
      <Fragment key={c.id}>
        <div
          tabIndex={0}
          role="button"
          aria-label={title + ' på ' + name}
          aria-description={
            (key ? keyInfo + '. ' : '') +
            'Start vid slag ' +
            (c.start + 1).toFixed(2).replace('.', ',') +
            ', längd ' +
            c.len.toFixed(2).replace('.', ',') +
            (c.mix
              ? ' slag. Klippnivå ' +
                c.mix.db +
                ' dB, intoning ' +
                c.mix.fadeIn.toFixed(3) +
                ' sekunder, uttoning ' +
                c.mix.fadeOut.toFixed(3) +
                ' sekunder.'
              : ' slag.') +
            ' Enter eller mellanslag markerar. Skift och piltangent flyttar markerade klipp.' +
            (c.sound.notes || c.sound.file ? ' F2 redigerar.' : '')
          }
          data-clip={c.id}
          aria-pressed={marked}
          className={'clip ' + (marked ? 'selected' : '')}
          style={{
            left: item.start * px,
            width: Math.max(5, item.len * px - 2),
          }}
          onPointerDown={(e) => actions.current.drag(e, actions.current.track(id), c)}
          onDoubleClick={() => actions.current.edit(actions.current.track(id), c)}
          onKeyDown={(e) => actions.current.key(e, actions.current.track(id), c)}
        >
          <div className="clipTitle" style={editable ? { paddingRight: 60 } : undefined}>
            {key && !editable && <strong>{shownKey}</strong>}
            <span>{title}</span>
            {c.sound.beats && <Repeat2 size={12} />}
          </div>
          <Shape
            c={item}
            bpm={bpm}
            asset={c.sound.file ? assets[c.sound.file] : undefined}
            width={Math.max(1, item.len * px)}
          />
          {item.sound.file && (item.mix || (marked && item.len * px >= 90)) && (
            <Envelope c={item} bpm={bpm} handles={marked && item.len * px >= 90} />
          )}
          <div
            className="extend"
            title={c.sound.beats ? 'Dra för att ändra längd eller upprepa' : 'Dra för att trimma slutet'}
          />
          <div className="extend trim" title="Dra för att trimma början" />
        </div>
        {editable && (
          <button
            type="button"
            className={'clipKey' + (marked ? ' markedKey' : '')}
            style={{ left: (item.start + item.len) * px - 56 }}
            aria-label={'Tonart för ' + c.sound.name}
            aria-description={keyInfo + '. Transponera loopen.'}
            title={c.sound.name + ' · ' + keyInfo + ' · Transponera loop'}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => actions.current.tune(actions.current.track(id), c)}
          >
            {shownKey}
          </button>
        )}
      </Fragment>
    )
  })
})
