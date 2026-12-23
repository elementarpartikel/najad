import { memo, type ReactNode } from 'react'
import type { N5Envelope, N5Osc, N5Patch } from './n5'

function wave(osc: N5Osc, t: number) {
  const phase = (t * 2 ** (osc.octave + osc.fine / 1200)) % 1
  const y =
    osc.wave === 'square'
      ? phase < 0.5
        ? 1
        : -1
      : osc.wave === 'sawtooth'
        ? 2 * phase - 1
        : osc.wave === 'triangle'
          ? 1 - 4 * Math.abs(((phase + 0.25) % 1) - 0.5)
          : Math.sin(2 * Math.PI * phase)
  return y * osc.level
}

// Static state-variable response at 48 kHz, before envelope or LFO modulation.
function response(p: N5Patch, x: number) {
  const frequency = 20 * 1000 ** x
  const r = Math.tan((Math.PI * frequency) / 48000) / Math.tan((Math.PI * p.cutoff) / 48000)
  const q = 0.7 + 7 * p.resonance ** 2,
    m = p.morph ?? 0
  const numerator = p.bandpass ? r : Math.abs(Math.min(1, 2 - 2 * m) - Math.min(1, 2 * m) * r * r)
  const db = 20 * Math.log10(Math.max(0.001, numerator / Math.hypot(1 - r * r, r / q)))
  return Math.min(81, Math.max(3, 24 - db))
}

function line(sample: (x: number) => number) {
  let path = ''
  for (let i = 0; i <= 240; i++) path += (i ? 'L' : 'M') + i + ' ' + sample(i / 240).toFixed(2)
  return path
}
function envelope(e: N5Envelope) {
  const scale = 190 / (e.attack + e.decay + e.release)
  return (
    'M0 80 L' +
    e.attack * scale +
    ' 5 L' +
    (e.attack + e.decay) * scale +
    ' ' +
    (80 - e.sustain * 75) +
    ' h50 L240 80'
  )
}
export const N5Chart = memo(function N5Chart({
  p,
  kind,
}: {
  p: N5Patch
  kind: 'wave' | 'response' | 'amp' | 'filter'
}) {
  const path =
    kind === 'wave'
      ? line((x) => 42 - 19 * (wave(p.a, x * 2) + wave(p.b, x * 2)))
      : kind === 'response'
        ? line((x) => response(p, x))
        : envelope(p[kind])
  const captions =
    kind === 'wave'
      ? ['Start', 'Två perioder vid oktav 0']
      : kind === 'response'
        ? ['20 Hz', '200', '2 k', '20 kHz']
        : ['Anslag', 'Avklingning', 'Håll', 'Släpp']
  const description =
    kind === 'wave'
      ? 'Blandning av oscillator A och B'
      : kind === 'response'
        ? 'Filtrets grundkurva vid 48 kHz före modulation'
        : (kind === 'amp' ? 'Volym' : 'Filter') + ' från anslag till utsläpp'
  return (
    <figure className="n5Graph" aria-label={description}>
      <svg viewBox="0 0 240 84" role="img" aria-label={description} preserveAspectRatio="none">
        <path
          d="M0 24H240 M0 42H240 M0 60H240 M80 0V84 M160 0V84"
          stroke="currentColor"
          opacity=".18"
          fill="none"
        />
        {kind === 'response' && (
          <line
            x1={80 * Math.log10(p.cutoff / 20)}
            x2={80 * Math.log10(p.cutoff / 20)}
            y2="84"
            stroke="currentColor"
            strokeDasharray="3 4"
            opacity=".68"
          />
        )}
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <figcaption>
        {captions.map((c) => (
          <span key={c}>{c}</span>
        ))}
      </figcaption>
    </figure>
  )
})

export function Stage({
  index,
  title,
  children,
  explain,
}: {
  index: number
  title: string
  children: ReactNode
  explain: string
}) {
  return (
    <section className={'n5Bank stage' + index}>
      <h4>
        <span>0{index}</span>
        {title}
      </h4>
      {children}
      <p>{explain}</p>
    </section>
  )
}
