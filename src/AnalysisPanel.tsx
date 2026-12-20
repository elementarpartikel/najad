import { useId, useLayoutEffect, useRef, useState } from 'react'
import { AudioLines, Square } from 'lucide-react'
import { roots, barLength, type Clip, type Song } from './music'
import { analysisLimit, maxStartMs, recordingBeats, scanRecording, type Profile } from './recordingAnalysis'

export type Grid = { bpm: string; ms: string; key: string }

export function RecordingStart({
  p,
  clip,
  active,
  stop,
  done,
}: {
  p: Song
  clip: Clip
  active: boolean
  stop: () => void
  done: (profile: Profile, focusResult: boolean) => void
}) {
  const job = useRef<AbortController | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [stage, setStage] = useState('')
  const [error, warn] = useState('')
  const limit = analysisLimit(p, clip)
  useLayoutEffect(() => {
    if (!active) setStage('')
    return () => {
      job.current?.abort()
      job.current = null
    }
  }, [active, clip])
  async function toggle() {
    if (job.current) {
      job.current.abort()
      job.current = null
      setStage('')
      return
    }
    stop()
    warn('')
    const controller = new AbortController()
    job.current = controller
    setStage('Läser ljudet…')
    try {
      const data = await scanRecording(p, clip, controller.signal, setStage)
      // Move focus only if the disappearing button still owns it.
      if (!controller.signal.aborted) done(data, document.activeElement === trigger.current)
    } catch (e) {
      if (!controller.signal.aborted)
        warn(
          e instanceof Error && e.name === 'Error'
            ? e.message
            : 'Ljudet gick inte att analysera. Prova ett annat klipp.',
        )
    } finally {
      if (job.current === controller) {
        job.current = null
        setStage('')
      }
    }
  }
  return (
    <div className="scanIntro">
      <div>
        <h3>Hitta puls och ackord</h3>
        <p role="status">
          {limit ||
            stage ||
            'Sök efter tempo, slag, tonart och ackord i klippet. Allt sker på den här enheten.'}
        </p>
        {error && <p role="alert">{error}</p>}
      </div>
      {!limit && (
        <button ref={trigger} className={stage ? '' : 'primary'} onClick={toggle}>
          {stage ? <Square /> : <AudioLines />}
          {stage ? 'Avbryt analys' : 'Analysera klipp'}
        </button>
      )}
    </div>
  )
}

const keys = [...roots, ...roots.map((n) => n + 'm')]
function gridErrors(grid: Grid, duration: number) {
  const bpm = Number(grid.bpm),
    ms = Number(grid.ms)
  return {
    bpm: bpm >= 50 && bpm <= 200 ? undefined : 'Välj ett tempo mellan 50 och 200 BPM.',
    ms:
      grid.ms === '' || !Number.isInteger(ms)
        ? 'Ange första slaget i hela millisekunder.'
        : ms < 0 || ms > maxStartMs(duration)
          ? 'Lägg första slaget i klippet, minst 100 ms före slutet.'
          : undefined,
  }
}
export function gridError(grid: Grid, duration: number) {
  const { bpm, ms } = gridErrors(grid, duration)
  return bpm ?? ms
}

function BeatStrip({ profile, grid, p }: { profile: Profile; grid: Grid; p: Song }) {
  const { duration, peaks } = profile
  const bar = barLength(p)
  const division = p.meter === '6/8' ? 2 : 1
  const gap = 60 / (Number(grid.bpm) * division)
  const start = Number(grid.ms) / 1000
  const count = Math.ceil(recordingBeats(duration, start, Number(grid.bpm), bar) * division - 1e-7)
  const peak = Math.max(0.001, ...peaks)
  const wave = peaks
    .map((value, i) => {
      const y = Math.max(0.5, (value / peak) * 21)
      return 'M' + (3 * i + 1.5) + ' ' + (23 - y) + 'v' + 2 * y
    })
    .join('')
  const lines = ['', '']
  for (let i = 0; i < count; i++) {
    const x = ((start + i * gap) * 720) / duration
    lines[i % (bar * division) === 0 ? 0 : 1] += 'M' + x + ' 0v46'
  }
  return (
    <svg
      className="beatStrip"
      viewBox="0 0 720 46"
      preserveAspectRatio="none"
      role="img"
      aria-label={count + (division === 2 ? ' åttondelar' : ' slag') + ' med första slaget ' + grid.ms + ' millisekunder från klippets start'}
    >
      <path d={wave} strokeWidth="2" stroke="#52b5bc" />
      <path d={lines[1]} stroke="#f6feff" strokeOpacity=".4" />
      <path d={lines[0]} stroke="#ffce88" strokeWidth="2" />
    </svg>
  )
}

export function RecordingGrid({
  p,
  profile,
  grid,
  change,
  focus,
}: {
  p: Song
  profile: Profile
  grid: Grid
  change: (g: Grid) => void
  focus: boolean
}) {
  const title = useRef<HTMLHeadingElement>(null)
  const tempoField = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (focus) title.current?.focus()
  }, [focus])
  const { pulse, key, uncertain, duration } = profile
  const suggested = pulse.bpm !== p.bpm && pulse.bpm !== Number(grid.bpm) ? pulse.bpm : undefined
  function applyTempo(bpm: number) {
    tempoField.current?.focus()
    change({ ...grid, bpm: String(bpm) })
  }
  const errors = gridErrors(grid, duration)
  const errorId = useId()
  const error = errors.bpm || errors.ms
  const detected = Math.round((pulse.offset ?? 0) * 1000)
  return (
    <div className="scanResult">
      <h3 ref={title} tabIndex={-1}>
        Analys av klippet <span>{duration.toLocaleString('sv-SE', { maximumFractionDigits: 2 })} s</span>
      </h3>
      <div role="status" className="scanSummary">
        <span>
          {pulse.bpm
            ? (pulse.uncertain ? 'Osäker puls' : 'Puls') + ' · ' + pulse.bpm + ' BPM'
            : 'Ingen tydlig puls'}
        </span>
        <span>{key ? (uncertain ? 'Möjlig tonart' : 'Tonart') + ' · ' + key : 'Ingen tydlig tonart'}</span>
        {pulse.bpm && <span>Första slaget nära {detected} ms</span>}
      </div>
      {!error && <BeatStrip profile={profile} grid={grid} p={p} />}
      <div className="scanFields">
        <label>
          Tempo (BPM)
          <input
            type="number"
            ref={tempoField}
            aria-invalid={!!errors.bpm}
            aria-describedby={errors.bpm ? errorId : undefined}
            step="any"
            min={50}
            max={200}
            value={grid.bpm}
            onChange={(e) => change({ ...grid, bpm: e.target.value })}
          />
        </label>
        <label>
          Första slag (ms)
          <input
            type="number"
            step={1}
            aria-invalid={!!errors.ms}
            aria-describedby={errors.ms ? errorId : undefined}
            min={0}
            max={maxStartMs(duration)}
            value={grid.ms}
            onChange={(e) => change({ ...grid, ms: e.target.value })}
          />
        </label>
        <label>
          Tonart för förslag
          <select
            aria-label="Tonart för förslag"
            value={grid.key}
            onChange={(e) => change({ ...grid, key: e.target.value })}
          >
            <option value="">Ingen tonart</option>
            {keys.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <div className="scanTempos">
          {suggested !== undefined && (
            <button onClick={() => applyTempo(suggested)}>Prova {suggested} BPM</button>
          )}
          {Number(grid.bpm) !== p.bpm && (
            <button onClick={() => applyTempo(p.bpm)}>Låtens {p.bpm} BPM</button>
          )}
        </div>
      </div>
      {error ? (
        <p id={errorId} role="alert">
          {[errors.bpm, errors.ms].filter(Boolean).join(' ')}
        </p>
      ) : (
        <p>
          Gula streck visar taktstarter. Justera första slaget vid upptakt. Tonarten påverkar bara förslagen.
          {p.meter === '6/8' && ' I 6/8 visar de tunna strecken åttondelar. BPM räknas i fjärdedelar.'}
        </p>
      )}
    </div>
  )
}
