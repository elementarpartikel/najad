import { useLayoutEffect, useMemo, useState } from 'react'
import { Lock, Play, RefreshCw, Square, Unlock } from 'lucide-react'
import { barLength, end, type Clip, type Song } from './music'
import { halt, play } from './audio'
import { layout } from './arrange'
import { sounding, sources } from './sounding'
import { barCount, fitsPatterns, instruments, variation, wholePhrase, type Part } from './variations'
import './variations.css'

export type AcceptVariation = (proposal: ReturnType<typeof variation>) => void
type Props = { p: Song; chosen?: Clip; accept: AcceptVariation }
type Range = { start: number; end: number; label: string }

export function Variations({ p, chosen, accept }: Props) {
  const ranges: Range[] = [
    ...(chosen
      ? [
          {
            start: chosen.start,
            end: chosen.start + chosen.len,
            label: 'Markerat klipp',
          },
        ]
      : []),
    ...(p.cycle ? [{ ...p.cycle, label: 'Loopområde' }] : []),
    ...layout(p).map(({ start, end, part, index }) => ({
      start,
      end,
      label: index + 1 + '. ' + part.name,
    })),
    { start: 0, end: end(p), label: 'Hela låten' },
  ]
  const [index, setIndex] = useState(0)
  const range = ranges[index]
  const choices = useMemo(() => sources(p, range.start, range.end), [p, range.start, range.end])
  const [choice, setChoice] = useState<number>()
  const owner = chosen && p.tracks.find((t) => t.clips.includes(chosen))
  const initial =
    choices.find((c) => c.clipId === chosen?.id && chosen) ?? choices.find((c) => c.trackId === owner?.id)
  const selected = choice ?? (initial ? choices.indexOf(initial) : choices.length === 1 ? 0 : -1)
  const source = choices[selected]
  const [part, setPart] = useState<Part>('Bas')
  return (
    <div role="region" className="variation harmony" aria-label="Variationer">
      <div className="harmonyFields">
        <label>
          Avsnitt
          <select
            value={index}
            onChange={(e) => {
              setIndex(+e.target.value)
              setChoice(undefined)
            }}
          >
            {ranges.map((r, i) => (
              <option key={i} value={i}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ackordkälla
          <select value={selected} disabled={!choices.length} onChange={(e) => setChoice(+e.target.value)}>
            <option value={-1} disabled>
              Välj spår
            </option>
            {choices.map((s, i) => (
              <option key={i} value={i}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Stämma
          <select value={part} onChange={(e) => setPart(e.target.value as Part)}>
            {Object.keys(instruments).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      {!source ? (
        <p role="status">
          {choices.length
            ? 'Välj vilket spår som ska styra förslaget.'
            : 'Lägg till ett ackordspår i Bygg själv eller Ackordassistent. Välj sedan det avsnitt du vill variera.'}
        </p>
      ) : !fitsPatterns(p, range) || range.end - range.start < 0.25 ? (
        <p role="status">Välj minst ett kvarts slag och högst 2 000 notmönster.</p>
      ) : (
        <Proposal
          key={[index, selected, part].join('-')}
          p={p}
          range={range}
          part={part}
          source={source}
          accept={accept}
          chosen={
            index === 0 &&
            chosen &&
            source.trackId === owner?.id &&
            (!source.clipId || source.clipId === chosen.id)
              ? chosen
              : undefined
          }
        />
      )}
    </div>
  )
}

function Proposal({
  p,
  range,
  source,
  chosen,
  part,
  accept,
}: Props & {
  range: Range
  source: ReturnType<typeof sources>[number]
  part: Part
}) {
  const spans = useMemo(
    () => sounding(p, source.trackId, range.start, range.end, source.clipId),
    [p, source, range.start, range.end],
  )
  const count = barCount(p, range, spans)
  const [voice, setVoice] = useState(instruments[part][0])
  const [replace, setReplace] = useState(false)
  const usesN5 = replace && !!p.tracks.find((t) => t.id === source.trackId)?.instrument
  const [numbers, setNumbers] = useState(() => Array<number>(count).fill(0))
  const [locked, setLocked] = useState(new Set<number>())
  const [first, setFirst] = useState(0)
  const [playing, listen] = useState('')
  const [error, warn] = useState('')
  useLayoutEffect(() => () => halt(), [])
  const result = useMemo(() => {
    try {
      if (spans[0]?.limited) return 'För många ackordbyten. Välj ett kortare avsnitt.'
      return variation(p, range, spans, part, voice, numbers, replace ? chosen : undefined)
    } catch (e) {
      return (e as Error).message
    }
  }, [p, range.start, range.end, spans, part, voice, numbers, replace, chosen])
  function stop() {
    halt()
    listen('')
    warn('')
  }
  function hear(label: string, song: Song) {
    stop()
    if (playing === label) return
    listen(label)
    void play(song, range.start, false, undefined, range).catch(() => {
      stop()
      warn('Kunde inte spela upp avsnittet. Kontrollera ljudenheten och offlinepaketet.')
    })
  }
  const last = Math.min(count, first + 8)
  const uncertain = spans.some((s) => s.status === 'suggested' || s.status === 'unknown')
  const rows = Array.from({ length: last - first }, () => [] as string[])
  for (const s of spans) {
    if (s.barFragment) continue
    const row = rows[Math.floor((s.start - range.start + 1e-7) / barLength(p)) - first]
    if (row)
      row.push(s.symbol ? s.symbol + (s.status === 'suggested' ? '?' : '') : s.status === 'rest' ? '–' : '?')
  }
  const audition = (label: string, song: Song) => (
    <button aria-pressed={playing === label} onClick={() => hear(label, song)}>
      {playing === label ? <Square /> : <Play />}
      {label}
    </button>
  )
  return (
    <>
      <div className="variationVoice">
        <label>
          Instrument{' '}
          <select
            aria-describedby={usesN5 ? 'variationN5' : undefined}
            value={voice}
            onChange={(e) => {
              stop()
              setVoice(e.target.value)
            }}
          >
            {instruments[part].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        {chosen &&
          part === 'Komp' &&
          (wholePhrase(chosen) && !uncertain ? (
            <label>
              <input
                type="checkbox"
                checked={replace}
                onChange={(e) => {
                  stop()
                  setReplace(e.target.checked)
                }}
              />{' '}
              Ersätt bara markerat klipp
            </label>
          ) : (
            <span>Delade, upprepade eller osäkra klipp får ett nytt spår.</span>
          ))}
      </div>
      <div role="status" id="variationN5">
        {usesN5 && (
          <p>
            N-5 spelar tonerna på det här spåret. Instrumentet du väljer sparas i klippet och hörs när du
            väljer Använd klippklanger.
          </p>
        )}
      </div>
      <div className="partHeading">
        <h3>
          {part}{' '}
          <span aria-live="polite">
            Takt {first + 1}–{last} av {count}
          </span>
        </h3>
        {count > 8 && (
          <div className="partPages">
            <button
              aria-disabled={!first}
              tabIndex={first ? 0 : -1}
              onClick={first ? () => setFirst(first - 8) : undefined}
            >
              Föregående
            </button>
            <button
              aria-disabled={last === count}
              tabIndex={last === count ? -1 : 0}
              onClick={last === count ? undefined : () => setFirst(last)}
            >
              Nästa
            </button>
          </div>
        )}
      </div>
      <p>
        Lås de takter du vill behålla när du provar igen. Streck betyder paus.{' '}
        {uncertain && 'Frågetecken markerar förslag. Utan ackord blir det tyst.'}
      </p>
      <div className="variationBars">
        {rows.map((row, k) => {
          const i = first + k,
            fixed = locked.has(i)
          return (
            <button
              key={i}
              aria-pressed={fixed}
              aria-label={'Lås takt ' + (i + 1) + ' · ' + row.join(' ')}
              aria-description={'Variant ' + (numbers[i] + 1)}
              onClick={() => {
                const next = new Set(locked)
                if (fixed) next.delete(i)
                else next.add(i)
                setLocked(next)
              }}
            >
              <small>
                {i + 1} {fixed ? <Lock /> : <Unlock />}
              </small>
              <strong>{row.join(' ')}</strong>
              <small>Variant {numbers[i] + 1}</small>
            </button>
          )
        })}
      </div>
      <div className="actions">
        <button
          disabled={locked.size === count}
          onClick={() => {
            stop()
            setNumbers(numbers.map((v, i) => (locked.has(i) ? v : (v + 1) % 4)))
          }}
        >
          <RefreshCw />
          Prova igen
        </button>
        {audition('Original', p)}
        {typeof result !== 'string' && (
          <>
            {audition('Med förslag', result.song)}
            <button
              className="primary"
              onClick={() => {
                stop()
                accept(result)
              }}
            >
              {replace ? 'Ersätt markerat klipp' : 'Lägg till ' + part.toLowerCase() + 'spår'}
            </button>
          </>
        )}
      </div>
      <p role="status">
        {typeof result === 'string'
          ? result
          : result.silent
            ? 'Stämman är tyst i mixen. Kontrollera Solo och Tyst.'
            : (replace ? 'Markerat klipp ersätts.' : 'Ett nytt spår läggs till.') +
              ' ' +
              result.clips.length +
              (result.clips.length === 1 ? ' redigerbart klipp.' : ' redigerbara klipp.') +
              ' Lyssningen upprepas tills du stoppar den.'}
      </p>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
