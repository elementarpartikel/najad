import { useEffect, useState, useRef } from 'react'
import { Play, Square, RotateCcw } from 'lucide-react'
import { previewHarmony, quiet } from './audio'
import { adjusted, flatMix } from './clipEdit'
import { mixAt, mixCorners } from './clipMix'
import { type Clip, type Song, bound } from './music'
import './clipLevels.css'

export function Envelope({ c, bpm, handles = false }: { c: Clip; bpm: number; handles?: boolean }) {
  const sec = (c.len * 60) / bpm
  const mix = c.mix ?? flatMix
  const corners = [0, ...mixCorners(c, bpm).filter((t) => t > 0 && t < sec), sec]
  const points = corners
    .map((t) => (t / sec) * 100 + ',' + (98 - (94 * mixAt(c, t, bpm)) / 10 ** (mix.db / 20)))
    .join(' ')
  const pos = (n: number) => 'clamp(17px, ' + bound((n / sec) * 100, 0, 100) + '%, calc(100% - 17px))'
  return (
    <div className="clipEnvelope" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <polygon points={'0,0 ' + points + ' 100,0'} fill="rgba(13,13,28,.32)" />
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {handles && (
        <>
          <i
            title="Dra för att tona in"
            data-fade="fadeIn"
            style={{ left: pos(mix.fadeIn - (mix.left ?? 0)) }}
          />
          <i
            title="Dra för att tona ut"
            data-fade="fadeOut"
            style={{ right: pos(mix.fadeOut - (mix.right ?? 0)) }}
          />
        </>
      )}
    </div>
  )
}

export function ClipLevels({
  p,
  c,
  apply,
  dirty,
}: {
  p: Song
  c: Clip
  apply: (c: Clip) => void
  dirty: (changed: boolean) => void
}) {
  const [next, set] = useState(c)
  const [playing, hear] = useState(false)
  const [error, warn] = useState('')
  const [draft, write] = useState<{ field: string; text: string }>()
  const generation = useRef(0)
  const gainControl = useRef<HTMLInputElement>(null)
  useEffect(
    () => () => {
      generation.current++
      quiet()
    },
    [],
  )
  const duration = (c.len * 60) / p.bpm
  const mix = next.mix ?? flatMix
  const changed = JSON.stringify(next.mix) !== JSON.stringify(c.mix)
  function stop() {
    generation.current++
    quiet()
    hear(false)
  }
  function change(result: Clip) {
    stop()
    warn('')
    dirty(JSON.stringify(result.mix) !== JSON.stringify(c.mix))
    set(result)
  }
  async function audition() {
    if (playing) return stop()
    warn('')
    const id = ++generation.current
    hear(true)
    const done = () => {
      if (id === generation.current) hear(false)
    }
    try {
      if (!(await previewHarmony(next, undefined, p, done))) done()
    } catch {
      if (id === generation.current) warn('Kunde inte spela klippet. Kontrollera ljudenheten.')
      done()
    }
  }
  function row(field: 'db' | 'fadeIn' | 'fadeOut', label: string) {
    const gain = field === 'db'
    const min = gain ? -60 : 0
    const max = gain ? 12 : Math.max(1, Math.min(300000, Math.ceil(duration * 1000)))
    const factor = gain ? 1 : 1000
    const value = +(mix[field] * factor).toFixed(gain ? 1 : 0)
    const step = gain ? 0.5 : 1
    const limit = Math.max(max, value)
    function update(n: number) {
      if (Number.isFinite(n)) change(adjusted(next, field, bound(n, min, limit) / factor))
    }
    return (
      <div className="levelRow">
        <label htmlFor={'level-' + field}>{label}</label>
        <input
          ref={gain ? gainControl : undefined}
          id={'level-' + field}
          type="range"
          min={min}
          max={limit}
          step={step}
          value={value}
          aria-valuetext={value + (gain ? ' dB' : ' ms')}
          onChange={(e) => update(e.target.valueAsNumber)}
        />
        <input
          type="number"
          aria-label={label + (gain ? ' i dB' : ' i millisekunder')}
          min={min}
          max={limit}
          step={step}
          value={draft?.field === field ? draft.text : value}
          onChange={(e) => {
            write({ field, text: e.target.value })
            update(e.target.valueAsNumber)
          }}
          onBlur={() => write(undefined)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
        <span>{gain ? 'dB' : 'ms'}</span>
      </div>
    )
  }
  return (
    <div className="clipLevels">
      <div className="levelHeader">
        <strong>{c.sound.name}</strong>
        <span>{duration.toLocaleString('sv-SE', { maximumFractionDigits: 3 })} s</span>
      </div>
      <div className="levelGraph">
        <Envelope c={next} bpm={p.bpm} />
      </div>
      {row('db', 'Klippnivå')}
      {row('fadeIn', 'Intoning')}
      {row('fadeOut', 'Uttoning')}
      <p>
        Kurvan visar toningarna. Du kan också dra i de två handtagen på ett markerat klipp. Originalfilen
        behålls.
      </p>
      {(mix.left && mix.fadeIn) || (mix.right && mix.fadeOut) ? (
        <p>En toning har beskurits. Ändra dess tid för att flytta den till klippets kant.</p>
      ) : null}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button onClick={() => void audition()}>
          {playing ? <Square /> : <Play />}
          {playing ? 'Stoppa klipp' : 'Lyssna på klipp'}
        </button>
        <button
          disabled={!next.mix}
          onClick={() => {
            const plain = { ...next }
            delete plain.mix
            change(plain)
            gainControl.current?.focus()
          }}
        >
          <RotateCcw />
          Nollställ
        </button>
        <button className="primary" disabled={!changed} onClick={() => apply(next)}>
          Använd nivå och toningar
        </button>
      </div>
    </div>
  )
}
