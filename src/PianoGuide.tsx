import { useMemo, useState } from 'react'
import { keyNames, transpose, type Song } from './music'
import { chordTones, sounding, sources, type ChordSpan } from './sounding'
import './piano190.css'

function describe(span: ChordSpan) {
  switch (span.status) {
    case 'verified':
      return span.symbol
    case 'suggested':
      return 'Förslag ' + span.symbol
    case 'rest':
      return 'Paus'
    case 'unknown':
      return span.limited ? 'För många ackordbyten' : 'Osäkert underlag'
    case 'overlap':
      return 'Överlapp · välj klipp'
  }
}

export type GuideStep = { label: string; pitches: number[]; suggested: boolean }
type View = {
  enabled: boolean
  at: number // timeline start in quarter notes
  offset: number // pattern positions and lengths in sixteenths
  length: number
  total: number
  start: number
  steps: number
  repeated: boolean
  omit?: string
}

const sourceKey = (s: { trackId: string; clipId?: string }) => JSON.stringify([s.trackId, s.clipId])

export function usePianoGuide(p: Song, view: View) {
  const { enabled, at, offset, length, total, start, steps, repeated, omit } = view
  const [shown, show] = useState(false)
  const [choice, choose] = useState<string>()
  const [key, scale] = useState(p.tonality ?? keyNames[0])
  const open = enabled && shown
  const end = at + length / 4
  const options = useMemo(() => (open ? sources(p, at, end) : []), [open, p, at, end])
  const source =
    choice === undefined && options.length === 1 ? options[0] : options.find((s) => sourceKey(s) === choice)
  // Follow the saved source throughout editing. Keep analysis out of the
  // recording and playback updates, including when the visible bar changes.
  const spans = useMemo(
    () => (source ? sounding(p, source.trackId, at, end, source.clipId) : []),
    [p, source, at, end],
  )
  const columns = useMemo(() => {
    if (!source) return
    return Array.from({ length: steps }, (_, i): GuideStep | undefined => {
      const step = start + i
      if (step >= total) return
      const elapsed = (step < offset ? step + total : step) - offset
      if (elapsed >= length) return
      const time = at + elapsed / 4
      const span = spans.find((s) => s.start <= time + 1e-7 && time + 1e-7 < s.start + s.len)
      if (span)
        return {
          label: describe(span),
          pitches: chordTones(span.symbol),
          suggested: span.status === 'suggested',
        }
    })
  }, [source, spans, steps, start, total, offset, length, at])
  const summary = columns
    ?.map((c) => c?.label)
    .filter((label, i, all) => label && label !== all[i - 1])
    .join(' · ')
  const own =
    source &&
    omit &&
    (source.clipId
      ? source.clipId === omit
      : p.tracks.find((t) => t.id === source.trackId)?.clips.some((c) => c.id === omit))
  const shift = transpose({ tonality: key })
  return {
    columns,
    inScale: (pitch: number) =>
      open && key !== keyNames[0] && [0, 2, 4, 5, 7, 9, 11].includes((pitch + 12 - shift) % 12),
    toggle: enabled && (
      <button aria-expanded={open} onClick={() => show(!shown)} title="Visa ackordtoner och skala">
        Tonstöd
      </button>
    ),
    controls: open && (
      <div className="pianoGuide">
        <label>
          <span aria-hidden="true">●</span> Ackord
          <select
            aria-label="Ackord från spår"
            value={source ? sourceKey(source) : ''}
            disabled={!options.length}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">{options.length ? 'Välj spår' : 'Inget källspår'}</option>
            {options.map((s) => (
              <option key={sourceKey(s)} value={sourceKey(s)}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span aria-hidden="true">━</span> Skala
          <select aria-label="Skala i pianorullen" value={key} onChange={(e) => scale(e.target.value)}>
            {keyNames.map((name, i) => (
              <option key={name} value={name}>
                {i ? name : 'Av'}
              </option>
            ))}
          </select>
        </label>
        {source && (
          <span className="guideSummary">
            <strong>{summary || 'Utanför klippet'}</strong>
            {repeated && ' · Första varvet'}
            {own && ' · Före redigering'}
          </span>
        )}
      </div>
    ),
  }
}
