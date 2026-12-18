import { memo, type CSSProperties } from 'react'
import { RotateCcw, Volume2 } from 'lucide-react'
import { pads, type Song, type Sound } from './music'
import { Range } from './components'
import { personalNames } from './drumSources'
import './drumMix.css'

// Reuse the same source list for all five rows.
const sources = new WeakMap<Song, Map<string, string>>()
function personalSounds(p: Song) {
  const cached = sources.get(p)
  if (cached) return cached
  const files = personalNames(p, pads)
  sources.set(p, files)
  return files
}
export const PersonalDrums = memo(function PersonalDrums({ p }: { p: Song }) {
  const sounds = personalSounds(p)
  if (!sounds.size) return null
  return (
    <optgroup label="Egna ljud i låten">
      {Array.from(sounds, ([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </optgroup>
  )
})
function panText(pan: number) {
  return pan === 0 ? 'Mitt' : (pan < 0 ? 'V ' : 'H ') + Math.round(Math.abs(pan) * 100)
}
export function DrumMix({
  sound,
  setLevels,
  setPan,
  reset,
  audition,
}: {
  p: Song
  sound: Sound
  setLevels: (v: number[]) => void
  setPan: (v: number[]) => void
  reset: () => void
  audition: (n: number, s?: Sound) => void
}) {
  const levels = sound.drumLevels ?? pads.map(() => 1)
  const pan = sound.drumPan ?? pads.map(() => 0)
  const atDefault = levels.every((l) => l === 1) && pan.every((v) => v === 0)
  return (
    <div className="drumMix">
      <div className="drumChannels">
        {pads.map((label, n) => (
          <div key={label}>
            <button type="button" aria-label={'Lyssna på ' + label} onClick={() => audition(n)}>
              <Volume2 size={14} />
              {label}
            </button>
            <label>
              <span>
                Volym <b>{Math.round(levels[n] * 100)} %</b>
              </span>
              <Range
                label={'Volym ' + label}
                value={levels[n]}
                set={(v) => setLevels(levels.map((l, i) => (i === n ? v : l)))}
              />
            </label>
            <label>
              <span>
                Pan <b>{panText(pan[n])}</b>
              </span>
              <input
                type="range"
                min={-100}
                max={100}
                value={Math.round(100 * pan[n])}
                aria-label={'Panorering ' + label}
                aria-valuetext={
                  pan[n] === 0
                    ? 'Mitt'
                    : Math.round(Math.abs(pan[n]) * 100) + (pan[n] < 0 ? ' % vänster' : ' % höger')
                }
                style={{ '--value': (pan[n] + 1) * 50 + '%' } as CSSProperties}
                onChange={(e) => setPan(pan.map((x, i) => (i === n ? Number(e.target.value) / 100 : x)))}
              />
            </label>
          </div>
        ))}
      </div>
      <div className="drumMixFoot">
        <span>
          Mixen gäller hela klippet. Dubbelklicka på längre ljud i låten och beskär till högst 1,25 s.
        </span>
        <button
          type="button"
          aria-disabled={atDefault}
          onClick={atDefault ? undefined : reset}
        >
          <RotateCcw size={14} />
          Återställ mix
        </button>
      </div>
    </div>
  )
}
