import { memo, type CSSProperties } from 'react'
import { RotateCcw, Volume2 } from 'lucide-react'
import { pads, type Song, type Sound } from './music'
import { Range } from './components'
import './drumMix.css'

// Reuse short source files. A cut on the timeline is a view into a longer
// recording, so require a trimmed source rather than playing the wrong part.
const sources = new WeakMap<Song, Map<string, string>>()
function personalSounds(p: Song) {
  const cached = sources.get(p)
  if (cached) return cached
  const files = new Map<string, string>()
  for (const track of p.tracks) {
    for (const { sound: s } of track.clips) {
      if (s.file && p.assets[s.file] && s.seconds && s.seconds <= 1.25) files.set(s.file, s.name)
      // Sampler sources are mono 44.1 kHz PCM16.
      if (s.sampler && p.assets[s.sampler.file]?.size <= 44 + 55125 * 2)
        files.set(s.sampler.file, s.sampler.name)
    }
  }
  for (const t of p.tracks)
    for (const { sound } of t.clips)
      sound.drums?.forEach((id, i) => {
        if (p.assets[id] && !files.has(id)) files.set(id, sound.name + ' · ' + pads[i])
      })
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
  audition,
}: {
  p: Song
  sound: Sound
  setLevels: (v: number[]) => void
  setPan: (v: number[]) => void
  audition: (n: number, s?: Sound) => void
}) {
  const levels = sound.drumLevels ?? pads.map(() => 1)
  const pan = sound.drumPan ?? pads.map(() => 0)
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
        <span>Mixen gäller hela klippet. Välj egna ljud på högst 1,25 s i radernas menyer.</span>
        <button
          type="button"
          disabled={levels.every((l) => l === 1) && pan.every((v) => v === 0)}
          onClick={() => {
            setLevels(pads.map(() => 1))
            setPan(pads.map(() => 0))
          }}
        >
          <RotateCcw size={14} />
          Återställ mix
        </button>
      </div>
    </div>
  )
}
