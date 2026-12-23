import { useRef, useState, useMemo, type CSSProperties } from 'react'
import { N5Chart, Stage } from './N5Study'
import {
  n5Identity,
  n5Extended,
  n5Defaults,
  n5Limits,
  n5Presets,
  n5Waves,
  type N5Envelope,
  type N5Patch,
} from './n5'
import './n5Panel.css'
import { N5Favorites } from './N5Favorites'
import { type LiveValue, useLiveValue } from './liveValue'

type Props = {
  base: N5Patch
  patch: N5Patch
  change: (patch: N5Patch, key: string) => void
  mask: LiveValue<number>
  track: string
}
const waveforms = {
  sawtooth: ['Sågtand', 'M1 14 12 2V14L23 2V14'],
  square: ['Fyrkant', 'M1 14V2H7V14H13V2H19V14H23'],
  triangle: ['Triangel', 'M1 8 6 2 17 14 23 8'],
  sine: ['Sinus', 'M1 8C4 0 9 0 12 8S20 16 23 8'],
}
const settings = {
  morph: ['Filterform', 0.01, '%'],
  drift: ['Drift', 0.01, '%'],
  chorus: ['Chorus', 0.01, '%'],
  room: ['Rum', 0.01, '%'],
  octave: ['Oktav', 1, ''],
  fine: ['Finstäm', 1, ' cent'],
  level: ['Nivå', 0.01, '%'],
  cutoff: ['Frekvens', 10, ' Hz'],
  resonance: ['Resonans', 0.01, '%'],
  envAmount: ['Kurvdjup', 0.05, ' okt'],
  lfoRate: ['Fart', 0.1, ' Hz'],
  lfoDepth: ['Djup', 0.01, '%'],
  sub: ['Sub', 0.01, '%'],
  noise: ['Brus', 0.005, '%'],
  attack: ['Anslag', 0.001, ' ms'],
  decay: ['Avklingning', 0.001, ' ms'],
  sustain: ['Hållnivå', 0.01, '%'],
  release: ['Utsläpp', 0.001, ' ms'],
} as const
const number = new Intl.NumberFormat('sv-SE')
type Param = keyof typeof settings

// Reserve a short plateau for the held note and scale the other stages by duration.
function envelopePath({ attack, decay, sustain, release }: N5Envelope) {
  const scale = 46 / (attack + decay + release)
  const peak = 2 + attack * scale
  const hold = peak + decay * scale
  return `M1 21 L${peak} 2 L${hold} ${21 - 19 * sustain} h14 L63 21`
}

function stopTap(input: HTMLInputElement | null) {
  if (!input) return
  // Chrome maps a tap to the horizontal range even with pointer capture.
  const prevent = (e: TouchEvent) => e.preventDefault()
  input.addEventListener('touchstart', prevent, { passive: false })
  return () => input.removeEventListener('touchstart', prevent)
}
function Control({
  name,
  param,
  value,
  set,
  fader = false,
  baseline,
  simple,
}: {
  name: string
  param: Param
  value: number
  set: (v: number) => void
  fader?: boolean
  baseline: number
  simple?: string
}) {
  const drag = useRef<{
    id: number
    x: number
    y: number
    target: number
    fine: boolean
    travel: number
  } | null>(null)
  const [min, max] = n5Limits[param]
  const [label, step, unit] = settings[param]
  const text =
    unit === ' ms' && value >= 1
      ? number.format(value) + ' s'
      : number.format(value * (unit === '%' ? 100 : unit === ' ms' ? 1000 : 1)) + unit
  const spoken =
    param === 'morph'
      ? filterLabel(value) + ' ' + text
      : param === 'octave'
        ? text + (Math.abs(value) === 1 ? ' oktav' : ' oktaver')
        : text
  const ratio = (value - min) / (max - min)
  const hint = fader
    ? 'Dra uppåt eller nedåt. Håll Skift för finjustering.'
    : 'Dra uppåt eller åt höger för att öka. Håll Skift för finjustering.'
  return (
    <div className="n5Control" data-param={param} title={name + ' · ' + hint}>
      <span>{simple ?? label}</span>
      <span
        className={fader ? 'n5Fader' : 'n5Dial'}
        style={
          {
            '--turn': ratio * 270 - 135 + 'deg',
            '--pos': ratio * 100 + '%',
          } as CSSProperties
        }
      >
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={spoken}
          aria-label={name}
          aria-description={spoken + '. ' + hint + ' Tryck Backspace eller Delete för att återställa.'}
          onKeyDown={(e) => {
            if (e.key === 'Delete' || e.key === 'Backspace') {
              e.preventDefault()
              e.stopPropagation()
              if (!e.repeat && value !== baseline) set(baseline)
            }
          }}
          aria-orientation={fader ? 'vertical' : 'horizontal'}
          onChange={(e) => set(e.currentTarget.valueAsNumber)}
          ref={stopTap}
          onPointerDown={(e) => {
            if (e.button !== 0 || drag.current) return
            e.preventDefault()
            e.currentTarget.focus({ preventScroll: true })
            e.currentTarget.setPointerCapture(e.pointerId)
            // The rotated fader has a 12px thumb. Measure its travel once per gesture.
            const rect = fader ? e.currentTarget.getBoundingClientRect() : null
            const travel = rect ? Math.max(1, rect.height - 12) : 150
            drag.current = {
              id: e.pointerId,
              x: e.clientX,
              y: e.clientY,
              target: value,
              fine: e.shiftKey,
              travel,
            }
            if (rect && !e.shiftKey) {
              // Preserve track clicks and the grab offset inside the thumb.
              const slider = e.currentTarget
              const position = rect.bottom - e.clientY - 6
              if (Math.abs(position - ratio * travel) > 6) {
                slider.valueAsNumber = min + (position / travel) * (max - min)
                drag.current.target = slider.valueAsNumber
                slider.dispatchEvent(new Event('input', { bubbles: true }))
              }
            }
          }}
          onLostPointerCapture={(e) => {
            if (drag.current?.id === e.pointerId) drag.current = null
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d || d.id !== e.pointerId) return
            const slider = e.currentTarget
            // Apply the new sensitivity only to movement since the last event.
            if (d.fine !== e.shiftKey) {
              d.target = slider.valueAsNumber
              d.fine = e.shiftKey
            }
            const distance = d.y - e.clientY + (fader ? 0 : e.clientX - d.x)
            const scale = (max - min) / d.travel
            // One pixel per millisecond for envelope times, 10× finer otherwise.
            const delta = distance * (d.fine ? (fader && unit === ' ms' ? step : scale / 10) : scale)
            d.x = e.clientX
            d.y = e.clientY
            // Reversing at an end stop should respond without retracing the overshoot.
            d.target = Math.max(min, Math.min(max, d.target + delta))
            const steps = Math.round((d.target - slider.valueAsNumber) / step)
            if (!steps) return
            // Keep the native range change event for the editor's undo grouping.
            slider.stepUp(steps)
            if (slider.valueAsNumber !== value) slider.dispatchEvent(new Event('input', { bubbles: true }))
          }}
        />
      </span>
      <button
        type="button"
        className="n5Value"
        title="Återställ värdet"
        aria-label={'Återställ ' + name}
        onClick={() => {
          if (value !== baseline) set(baseline)
        }}
      >
        {text}
      </button>
    </div>
  )
}

type View = 'Enkelt' | 'Studie' | 'Avancerat'
const views: View[] = ['Enkelt', 'Studie', 'Avancerat']
const families = [...new Set(n5Presets.map((p) => p.family))]
function filterLabel(m: number) {
  return m === 0
    ? 'Lågpass'
    : m === 1
      ? 'Högpass'
      : m === 0.5
        ? 'Bandspärr'
        : m < 0.5
          ? 'Lågpass till bandspärr'
          : 'Bandspärr till högpass'
}
const factory = n5Presets.map((p) => n5Identity(p.patch))

function Voices({ mask }: { mask: LiveValue<number> }) {
  const bits = useLiveValue(mask)
  const voices = [1, 2, 3, 4, 5]
  const active = voices.filter((n) => bits & (1 << (n - 1)))
  return (
    <div
      className="n5Voices"
      role="img"
      aria-label={active.length ? 'Aktiva röster ' + active.join(', ') : 'Inga aktiva röster'}
    >
      Röster{' '}
      {voices.map((n) => (
        <b key={n} className={active.includes(n) ? 'lit' : ''}>
          {n}
        </b>
      ))}
    </div>
  )
}

export function N5Panel({ base, patch, change, mask, track }: Props) {
  const [view, choose] = useState<View>('Avancerat')
  const [paused, pause] = useState<N5Patch>()
  const plot = paused ?? patch
  const preset = useMemo(() => factory.indexOf(n5Identity(patch)), [patch])
  function load(p: N5Patch) {
    // A favorite may carry the same sound in a different field order or
    // patch version. Only a change of sound or reset target needs history.
    const selected = n5Identity(p)
    if (selected !== n5Identity(patch) || selected !== n5Identity(base)) change(p, 'preset')
  }
  const mode = patch.bandpass ? 'Bandpass' : filterLabel(patch.morph ?? 0)
  function dial(
    param: Exclude<Param, 'octave' | 'fine' | 'level' | 'attack' | 'decay' | 'sustain' | 'release'>,
    name: string,
    simple?: string,
  ) {
    return (
      <Control
        name={name}
        param={param}
        simple={simple}
        value={patch[param] ?? 0}
        baseline={base[param] ?? 0}
        set={(v) =>
          change(
            Object.hasOwn(n5Defaults, param) ? n5Extended(patch, { [param]: v }) : { ...patch, [param]: v },
            param,
          )
        }
      />
    )
  }
  function env(key: 'amp' | 'filter', param: keyof N5Envelope, simple?: string) {
    const title = key === 'amp' ? 'Volymkurva' : 'Filterkurva'
    return (
      <Control
        key={param}
        param={param}
        fader={!simple}
        simple={view === 'Studie' ? param[0].toUpperCase() : simple}
        name={simple ?? title + ' ' + settings[param][0]}
        value={patch[key][param]}
        baseline={base[key][param]}
        set={(v) => change({ ...patch, [key]: { ...patch[key], [param]: v } }, key + '.' + param)}
      />
    )
  }
  function waves(key: 'a' | 'b') {
    const title = 'Oscillator ' + key.toUpperCase()
    return (
      <div className="n5Row">
        <strong>{view === 'Studie' ? key.toUpperCase() : title}</strong>
        {n5Waves.map((wave) => {
          const [name, path] = waveforms[wave]
          return (
            <button
              type="button"
              key={wave}
              title={name}
              aria-label={title + ' ' + name}
              aria-pressed={patch[key].wave === wave}
              onClick={() => change({ ...patch, [key]: { ...patch[key], wave } }, key + '.wave')}
            >
              <svg width="24" height="16" viewBox="0 0 24 16" aria-hidden="true">
                <path d={path} fill="none" stroke="currentColor" strokeWidth="1.8" />
              </svg>
            </button>
          )
        })}
      </div>
    )
  }
  function envelope(key: 'amp' | 'filter') {
    return (
      <div className="n5Knobs">
        {(['attack', 'decay', 'sustain', 'release'] as const).map((param) => env(key, param))}
      </div>
    )
  }
  function filterMode() {
    return (
      <div className="n5Row">
        <strong>{mode}</strong>
        <button
          type="button"
          className="n5Bandpass"
          aria-pressed={!!patch.bandpass}
          onClick={() => change(n5Extended(patch, { bandpass: !patch.bandpass }), 'bandpass')}
        >
          Bandpass
        </button>
      </div>
    )
  }
  return (
    <div className="n5Panel" role="region" aria-label="N-5">
      <div className="n5Head">
        <strong>N-5</strong>
        <span title={track}>Spår · {track}</span>
        <select
          data-play-keys
          aria-label="Förinställning N-5"
          aria-description="Välj klang med piltangenterna. Spela med bokstavstangenterna."
          value={preset}
          onChange={(e) => load(n5Presets[+e.currentTarget.value].patch)}
        >
          <option value={-1} disabled>
            Egen klang
          </option>
          {families.map((f) => (
            <optgroup key={f} label={f}>
              {n5Presets.map(
                ({ name, family }, i) =>
                  family === f && (
                    <option key={name} value={i}>
                      {name}
                    </option>
                  ),
              )}
            </optgroup>
          ))}
        </select>
        <N5Favorites patch={patch} load={load} />
        <Voices mask={mask} />
      </div>
      <div className="n5Views" role="group" aria-label="Panelvy">
        {views.map((v) => (
          <button type="button" key={v} aria-pressed={v === view} onClick={() => choose(v)}>
            {v}
          </button>
        ))}
        <button
          type="button"
          className="n5Reset"
          title="Till öppnad eller senast vald klang"
          onClick={() => load(base)}
        >
          Återställ klang
        </button>
        {view === 'Avancerat' && (
          <button
            type="button"
            onClick={(e) =>
              e.currentTarget.closest('.n5Panel')?.querySelector<HTMLInputElement>('.n5Fx input')?.focus()
            }
          >
            Drift och effekter ↓
          </button>
        )}
        {view === 'Studie' && (
          <button type="button" aria-pressed={!!paused} onClick={() => pause(paused ? undefined : patch)}>
            {paused ? 'Fortsätt grafiken' : 'Pausa grafiken'}
          </button>
        )}
      </div>
      {view === 'Enkelt' ? (
        <div className="n5Simple n5Bank">
          {dial('cutoff', 'Ljushet', 'Ljushet')}
          {env('amp', 'attack', 'Mjukhet')}
          {env('amp', 'release', 'Längd')}
          {dial('sub', 'Fyllighet', 'Fyllighet')}
          {dial('lfoDepth', 'Rörelse', 'Rörelse')}
          {dial('room', 'Rymd', 'Rymd')}
        </div>
      ) : view === 'Studie' ? (
        <div className="n5Study">
          <Stage
            index={1}
            title="Oscillatorer"
            explain="A och B skapar grundljudet. Prova olika vågformer och se hur vågorna blandas före sub och brus."
          >
            <N5Chart p={plot} kind="wave" />
            {waves('a')}
            {waves('b')}
          </Stage>
          <Stage
            index={2}
            title="Filter"
            explain="Resonans lyfter ljudet runt brytpunkten. Här visas filtret före modulation."
          >
            <N5Chart p={plot} kind="response" />
            <div className="n5Knobs">
              {dial('cutoff', 'Filterfrekvens')}
              {dial('resonance', 'Resonans')}
              {!patch.bandpass && dial('morph', 'Filterform')}
            </div>
            {filterMode()}
          </Stage>
          <Stage
            index={3}
            title="Filterkurva"
            explain="Kurvan öppnar eller stänger filtret. Välj riktning och djup i Avancerat."
          >
            <N5Chart p={plot} kind="filter" />
            {envelope('filter')}
          </Stage>
          <Stage
            index={4}
            title="Volym och utgång"
            explain="Tonen sjunker till hållnivån och klingar ut när du släpper. Sedan följer effekterna."
          >
            <N5Chart p={plot} kind="amp" />
            {envelope('amp')}
          </Stage>
        </div>
      ) : (
        <div className="n5Grid">
          {(['a', 'b'] as const).map((key) => (
            <div className="n5Bank" key={key}>
              {waves(key)}
              <div className="n5Knobs">
                {(['octave', 'fine', 'level'] as const).map((param) => (
                  <Control
                    key={param}
                    param={param}
                    name={
                      'Oscillator ' +
                      key.toUpperCase() +
                      ' ' +
                      (param === 'fine' ? 'Finstämning' : settings[param][0])
                    }
                    value={patch[key][param]}
                    baseline={base[key][param]}
                    set={(v) => change({ ...patch, [key]: { ...patch[key], [param]: v } }, key + '.' + param)}
                  />
                ))}
              </div>
            </div>
          ))}
          <div className="n5Bank n5Filter">
            {filterMode()}
            <div className="n5Knobs">
              {dial('cutoff', 'Filterfrekvens')}
              {dial('resonance', 'Resonans')}
              {dial('envAmount', 'Filterkurvans djup i oktaver')}
              {!patch.bandpass && dial('morph', 'Filterform')}
            </div>
          </div>
          {(['amp', 'filter'] as const).map((key) => (
            <div key={key} className={'n5Bank ' + (key === 'filter' ? 'n5Filter' : '')}>
              <div className="n5Row">
                <strong>{key === 'amp' ? 'Volymkurva' : 'Filterkurva'}</strong>
                <svg width="64" height="22" aria-hidden="true">
                  <path
                    d={envelopePath(patch[key])}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              {envelope(key)}
            </div>
          ))}
          <div className="n5Bank n5Mix">
            <div className="n5Row">
              <strong>Mix · LFO</strong>
              {(['pitch', 'filter'] as const).map((target) => (
                <button
                  type="button"
                  key={target}
                  aria-pressed={patch.lfoTarget === target}
                  onClick={() => change({ ...patch, lfoTarget: target }, 'lfoTarget')}
                >
                  LFO → {target === 'pitch' ? 'Ton' : 'Filter'}
                </button>
              ))}
            </div>
            <div className="n5Knobs">
              {dial('sub', 'Suboscillator')}
              {dial('noise', 'Brus')}
              {dial('lfoRate', 'LFO-hastighet')}
              {dial('lfoDepth', 'LFO-djup')}
            </div>
          </div>
          <div className="n5Bank n5Fx">
            <div className="n5Row">
              <strong>Drift och effekter</strong>
            </div>
            <div className="n5Knobs">
              {dial('drift', 'Drift')}
              {dial('chorus', 'Chorus')}
              {dial('room', 'Rum')}
            </div>
          </div>
          <div className="n5Info">
            <strong>Filterform</strong>
            <span>0 % lågpass · 50 % bandspärr · 100 % högpass</span>
            <span>Bandpass har ett eget läge. Drift ger en långsam variation i stämningen.</span>
          </div>
        </div>
      )}
      <div className="n5Hint">
        {view === 'Enkelt' ? 'Dra uppåt för att öka. ' : 'Håll Skift för att finjustera reglagen. '}
        Tryck på värdet för att återställa det. Välj Spela in filter för att spela in rörelser på Ljushet
        eller Filterfrekvens. Övriga rattar gäller hela spåret.
      </div>
    </div>
  )
}
