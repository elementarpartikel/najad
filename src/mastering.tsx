import { useEffect, useRef, useState } from 'react'
import { Play, Square, AudioLines, Check } from 'lucide-react'
import { type Song, type Mastering, end, barLength } from './music'
import { Range } from './components'
import { profiles } from './master'
import * as audio from './audio'

export function MasterPanel({ p, at, apply }: { p: Song; at: number; apply: (v?: Mastering) => void }) {
  const [settings, set] = useState<Mastering>(p.mastering ?? { profile: 0, amount: 0.65, normalize: true })
  const [playing, listen] = useState(false),
    [before, compare] = useState(false),
    [status, message] = useState('')
  const meter = useRef<HTMLDivElement>(null)
  const duration = end(p),
    bar = barLength(p)
  const start = at < duration - 0.25 ? at : 0,
    stop = Math.min(duration, start + bar * 8)
  useEffect(() => () => audio.halt(), [])
  useEffect(() => {
    if (!playing) return
    audio.monitorMaster(before ? undefined : settings)
    const timer = setInterval(() => {
      const peak = Math.max(...audio.peaks()) ** 2,
        db = 20 * Math.log10(Math.max(0.0001, peak))
      const el = meter.current
      if (!el) return
      el.style.setProperty('--reading', Math.max(0, Math.min(100, ((db + 48) * 100) / 48)) + '%')
      el.querySelector('b')!.textContent = peak < 0.004 ? '−∞ dB' : db.toFixed(1) + ' dB'
    }, 80)
    return () => clearInterval(timer)
  }, [settings, before, playing])
  async function preview() {
    if (playing || status === 'Laddar…') {
      audio.halt()
      listen(false)
      message('')
      return
    }
    message('Laddar…')
    try {
      if (
        await audio.play({ ...p, mastering: settings }, start, false, undefined, {
          start,
          end: Math.max(stop, start + 0.25),
        })
      ) {
        message('')
        listen(true)
      }
    } catch {
      message('Det gick inte att läsa ljudet.')
    }
  }
  return (
    <div className="masterPanel">
      <p>Välj en ljudprofil för hela låten. Jämför samma avsnitt före och efter medan det spelas.</p>
      <div className="profiles">
        {profiles.map((s, i) => (
          <button
            key={i}
            aria-pressed={i === settings.profile}
            onClick={() => {
              set({ ...settings, profile: i })
              compare(false)
            }}
          >
            <svg viewBox="0 0 120 44" aria-hidden="true">
              {Array.from({ length: 25 }, (_, j) => {
                const x = j / 24
                const h =
                  12 +
                  4 * Math.sin(j * 5) ** 2 +
                  3.2 * (s.low * (1 - x) ** 4 + s.mid * Math.sin(x * Math.PI) ** 5 + s.high * x ** 4) +
                  Math.sin(j * 8) * 3
                return (
                  <rect
                    key={j}
                    x={j * 4.85}
                    y={22 - Math.max(2, h) * 0.65}
                    width={3}
                    height={Math.max(2, h) * 1.3}
                    rx="1.5"
                  />
                )
              })}
            </svg>
            <b>{s.name}</b>
            <small>{s.hint}</small>
          </button>
        ))}
      </div>
      <div className="masterAmount">
        <label>
          Styrka <b>{Math.round(settings.amount * 100)} %</b>
        </label>
        <Range
          label="Masteringstyrka"
          value={settings.amount}
          set={(amount) => {
            compare(false)
            set({ ...settings, amount })
          }}
        />
      </div>
      <div className="audition">
        <button className="primary" disabled={!duration} onClick={() => void preview()}>
          {playing ? <Square /> : <Play />}
          {playing ? 'Stoppa provlyssning' : 'Provlyssna'}
        </button>
        <button aria-pressed={before} onClick={() => compare(true)}>
          Före
        </button>
        <button aria-pressed={!before} onClick={() => compare(false)}>
          Efter
        </button>
        <div className="outputRead" ref={meter}>
          <i />
          <b>−∞ dB</b>
        </div>
      </div>
      <p>
        {status ||
          (duration
            ? 'Provlyssningen upprepar upp till åtta takter från markören.'
            : 'Lägg till ljud för att provlyssna.')}
      </p>
      <label className="normalize">
        <input
          type="checkbox"
          checked={settings.normalize}
          onChange={(e) => set({ ...settings, normalize: e.target.checked })}
        />{' '}
        Automatisk nivå vid WAV-export
      </label>
      <p>
        Efter mixning justeras hela filens högsta topp mot −1 dBFS. Höjningen begränsas till 12 dB. Den sista
        nivåändringen gäller bara den exporterade filen.
      </p>
      <div className="actions">
        <button disabled={!p.mastering} onClick={() => apply()}>
          <AudioLines />
          Stäng av mastering
        </button>
        <button className="primary" onClick={() => apply(settings)}>
          <Check />
          Använd mastering
        </button>
      </div>
    </div>
  )
}
