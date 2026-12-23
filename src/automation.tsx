import { useRef, useState, type PointerEvent } from 'react'
import { Power, Trash2 } from 'lucide-react'
import { type Target, type Track, type Point, bound, trackKind, uid } from './music'
import { Btn, tint } from './components'
import { filterHz, filterPosition } from './filterScale'
import { useDragReset } from './drag'

export function Automation({
  project,
  track,
  px,
  width,
  grid,
  set,
  blocked,
}: {
  project: object
  track: Track
  px: number
  width: number
  grid: number
  set: (patch: Partial<Track>, historyKey?: string) => void
  blocked: boolean
}) {
  const [chosen, choose] = useState<Target>('Volym'),
    [draft, draw] = useState<Point[]>()
  const [selected, select] = useState(-1)
  const laneRef = useRef<HTMLDivElement>(null)
  const held = useRef<{ key: string; historyKey: string } | null>(null)
  const watchDrag = useDragReset(project, blocked)
  const options: Target[] = ['Volym', 'Panorering', ...(track.effects ?? []).map((e) => e.type)]
  if (track.instrument || track.automation?.Filterfrekvens) options.push('Filterfrekvens')
  const target = options.includes(chosen) ? chosen : 'Volym'
  const curve = track.automation?.[target],
    points = draft ?? curve?.points ?? []
  const frequency = target === 'Filterfrekvens'
  const display = (v: number) => (frequency ? Math.round(filterHz(v)) + ' Hz' : Math.round(v * 100) + ' %')
  const baseline = frequency
    ? filterPosition(track.instrument?.cutoff ?? 800)
    : target === 'Volym'
      ? 1
      : target === 'Panorering'
        ? (track.pan + 1) / 2
        : (track.effects?.find((e) => e.type === target)?.amount ?? 0)
  const line = points.length ? points : [[0, baseline]]
  const y = (v: number) => 8 + 80 * (1 - v)
  const path = 'M0 ' + y(line[0][1]) + line.map(([x, v]) => 'L' + x * px + ' ' + y(v)).join('') + 'H' + width
  function commit(list: Point[], disabled = curve?.disabled ?? false, historyKey?: string) {
    if (blocked) return
    const automation = { ...track.automation }
    if (list.length) automation[target] = { points: list, disabled }
    else delete automation[target]
    set({ automation }, historyKey)
  }
  function remove(i: number) {
    if (blocked) return
    // Buttons use index keys. The next point keeps the same focused element.
    const focused = laneRef.current?.querySelector<HTMLButtonElement>('button:focus')
    const index = focused ? Number(focused.dataset.point) : -1
    if (index === points.length - 1) laneRef.current?.focus({ preventScroll: true })
    commit(points.filter((_, index) => index !== i))
    select(index < points.length - 1 ? index : -1)
  }
  function drag(e: PointerEvent<HTMLDivElement>) {
    if (blocked || e.button !== 0) return
    e.preventDefault()
    const el = e.currentTarget,
      rect = el.getBoundingClientRect()
    const button = (e.target as HTMLElement).closest('button')
    const idx = button ? Number(button.dataset.point) : -1
    if (idx < 0 && points.length >= 4096) return
    const finish = watchDrag(el, () => draw(undefined))
    let next = points
    function move(ev: { clientX: number; clientY: number }) {
      const raw = (ev.clientX - rect.left) / px
      const snap = (time: number) => (grid ? Math.round(time / grid) * grid : time)
      const target = bound(snap(raw), 0, Math.min(width / px, 100000))
      // The end of one section and the start of the next can be less than
      // a pixel apart. A level edit must preserve both exact timestamps.
      const x =
        idx >= 0 && (ev.clientX === e.clientX || snap(points[idx][0]) === target) ? points[idx][0] : target
      const v = bound(1 - (ev.clientY - rect.top - 8) / 80, 0, 1)
      const point: Point = [x, v]
      next = [...points.filter(([a], i) => i !== idx && a !== x), point].sort((a, b) => a[0] - b[0])
      select(next.indexOf(point))
      draw(next)
    }
    if (idx < 0) {
      el.focus({ preventScroll: true })
      move(e)
    } else {
      select(idx)
      button!.focus({ preventScroll: true })
    }
    el.setPointerCapture(e.pointerId)
    el.onpointermove = move
    el.onpointerup = () => {
      finish()
      if (next !== points) commit(next)
    }
  }
  return (
    <div className={'row autoRow ' + (curve?.disabled ? 'off' : '')} style={tint(trackKind(track))}>
      <div className="rail">
        <select
          aria-label={'Automatisera ' + track.name}
          value={target}
          onChange={(e) => {
            choose(e.target.value as Target)
            select(-1)
          }}
        >
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
              {o === 'Filterfrekvens'
                ? track.instrument
                  ? ' · N-5'
                  : ' · vilande'
                : o === 'Volym' || o === 'Panorering'
                  ? ''
                  : ' · mängd'}
              {track.automation?.[o] ? ' •' : ''}
            </option>
          ))}
        </select>
        <div>
          <Btn
            label="Aktivera kurva"
            disabled={blocked || !points.length}
            aria-pressed={!!points.length && !curve?.disabled}
            onClick={() => commit(points, !curve?.disabled)}
          >
            <Power />
          </Btn>
          <small>
            {points[selected]
              ? display(points[selected][1]) + ' · ' + points[selected][0].toFixed(2)
              : points.length
                ? points.length + ' punkter'
                : 'Klicka i banan'}
          </small>
          <Btn
            label="Rensa kurva"
            disabled={blocked || !points.length}
            onClick={() => {
              laneRef.current?.focus({ preventScroll: true })
              select(-1)
              commit([])
            }}
          >
            <Trash2 />
          </Btn>
        </div>
      </div>
      <div
        ref={laneRef}
        className="automationLane"
        role="group"
        tabIndex={blocked ? -1 : 0}
        aria-label={
          'Kurva för ' + target + '. Tryck Enter för en ny punkt och flytta den med piltangenterna.'
        }
        onKeyDown={(e) => {
          if (blocked || e.target !== e.currentTarget || e.key !== 'Enter' || points.length >= 4096) return
          e.preventDefault()
          const lane = e.currentTarget
          const step = grid || 0.25
          let x = 0
          for (const [time] of points) {
            if (time > x + 0.0001) break
            if (Math.abs(time - x) <= 0.0001) x += step
          }
          if (x > Math.min(width / px, 100000)) return
          const point: Point = [x, baseline]
          const next = [...points, point].sort(([a], [b]) => a - b)
          const index = next.indexOf(point)
          select(index)
          commit(next)
          requestAnimationFrame(() => lane.querySelectorAll('button')[index]?.focus())
        }}
        onPointerDown={drag}
        title="Klicka för att skapa en punkt. Dra för att ändra. Högerklicka för att ta bort."
      >
        <svg width={width} height="96">
          <path d={path + 'V96H0Z'} fill="currentColor" opacity=".1" />
          <path d={path} fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        {points.map(([x, v], i) => (
          <button
            key={i}
            data-point={i}
            onFocus={() => select(i)}
            onBlur={() => (held.current = null)}
            onKeyUp={(e) => {
              if (held.current?.key === e.key) held.current = null
            }}
            className={selected === i ? 'picked' : ''}
            aria-label={target + ' punkt ' + (i + 1)}
            aria-description={'Slag ' + x.toFixed(2) + ' · ' + display(v)}
            title={'Slag ' + x.toFixed(2) + ' · ' + display(v)}
            style={{ left: x * px, top: y(v) }}
            onContextMenu={(e) => {
              e.preventDefault()
              remove(i)
            }}
            onKeyDown={(e) => {
              if (['Backspace', 'Delete'].includes(e.key)) {
                e.stopPropagation()
                e.preventDefault()
                remove(i)
              }
              if (!e.key.startsWith('Arrow')) return
              e.stopPropagation()
              e.preventDefault()
              if (!e.repeat || held.current?.key !== e.key)
                held.current = {
                  key: e.key,
                  historyKey: 'curveArrow:' + uid(),
                }
              const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
              const val = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0
              const min = i ? points[i - 1][0] + 0.001 : 0
              const max = i + 1 < points.length ? points[i + 1][0] - 0.001 : Math.min(width / px, 100000)
              const at = bound(x + delta * (grid || 0.25), Math.min(min, x), Math.max(max, x))
              const level = bound(v + val * 0.025, 0, 1)
              if (at !== x || level !== v)
                commit(
                  points.map((p, j) => (j === i ? [at, level] : p)),
                  undefined,
                  held.current.historyKey,
                )
            }}
          />
        ))}
      </div>
    </div>
  )
}
