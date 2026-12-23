import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { usePanelFocus } from './panelFocus'
import { ChevronLeft, ChevronRight, X, SlidersVertical, Volume2, VolumeX } from 'lucide-react'
import { Btn, Range, tint, icons } from './components'
import { trackKind, muted, type Song, type Track } from './music'
import { channelPeak, peaks } from './audio'
import { toFader, fromFader, faderMax } from './levels'
import { profiles } from './master'
import './mixerBuses.css'

const buses = { room: 'Rum', echo: 'Eko' }
type Bus = keyof typeof buses

function BusLevels({
  track,
  levels,
  set,
  blocked,
}: {
  track?: string
  levels: Song['returns']
  set: (levels: Song['returns'], bus: Bus) => void
  blocked: boolean
}) {
  const initial = track ? 0 : 0.5
  const values = levels ?? { room: initial, echo: initial }
  const title = track ? 'Skicka från ' + track : 'Retur till master'
  return (
    <fieldset className="busLevels" aria-label={title} disabled={blocked}>
      {(['room', 'echo'] as const).map((bus) => {
        const percent = Math.round(values[bus] * 100)
        const label = title + ' · ' + buses[bus]
        return (
          <label key={bus} className={bus}>
            <span>{buses[bus]}</span>
            <b>{percent} %</b>
            <input
              type="range"
              min={0}
              max={100}
              value={percent}
              aria-label={label}
              aria-valuetext={percent + ' %'}
              style={{ '--value': percent + '%' } as CSSProperties}
              onChange={(e) => {
                const next = { ...values, [bus]: +e.target.value / 100 }
                set(next.room === initial && next.echo === initial ? undefined : next, bus)
              }}
            />
          </label>
        )
      })}
    </fieldset>
  )
}

const dbLabel = (value: number) =>
  (value === 0 ? '−∞' : (20 * Math.log10(value)).toFixed(2).replace('.', ',')) + ' dB'
function Fader({
  label,
  value,
  set,
  id,
  run,
}: {
  label: string
  value: number
  set: (v: number) => void
  id?: string
  run: boolean
}) {
  const meter = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = meter.current!
    let timer = 0,
      peak = 0
    function tick() {
      const v = run ? (id ? channelPeak(id) : Math.max(...peaks()) ** 2) : 0
      peak = Math.max(peak * 0.82, v)
      const db = 20 * Math.log10(peak)
      el.style.setProperty('--quiet', Math.max(0, Math.min(100, -db * 2)) + '%')
      el.classList.toggle('overload', peak >= 1)
      el.title = peak < 0.003 ? 'Tyst' : db.toFixed(1).replace('.', ',') + ' dB'
    }
    tick()
    if (run) timer = window.setInterval(tick, 55)
    return () => window.clearInterval(timer)
  }, [id, run])
  return (
    <div className="fader">
      <div className="scale">
        <span>0</span>
        <span>−12</span>
        <span>−24</span>
        <span>−36</span>
        <span>−48</span>
      </div>
      <div className="channelMeter" ref={meter}>
        <i />
      </div>
      <input
        type="range"
        min={0}
        max={faderMax}
        step={1}
        value={toFader(value)}
        aria-label={label}
        aria-orientation="vertical"
        style={
          {
            '--value': (100 * toFader(value)) / faderMax + '%',
          } as CSSProperties
        }
        aria-valuetext={value ? dbLabel(value) : 'Tyst'}
        title={label + ' · ' + dbLabel(value) + ' · Dubbelklicka för grundnivå'}
        onDoubleClick={() => set(id ? 0.76 : 0.8)}
        onKeyDown={(e) => {
          if (!e.shiftKey || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
          e.preventDefault()
          const delta = ['ArrowUp', 'ArrowRight'].includes(e.key) ? 4 : -4
          set(fromFader(Math.max(0, Math.min(faderMax, toFader(value) + delta))))
        }}
        onChange={(e) => set(fromFader(+e.target.value))}
      />
      <b>{dbLabel(value)}</b>
    </div>
  )
}
export function Mixer({
  p,
  change,
  master,
  returns,
  mastering,
  toggleMaster,
  focus,
  active,
  fx,
  close,
  run,
  blocked,
}: {
  p: Song
  change: (t: Track, patch: Partial<Track>, key?: string) => void
  toggleMaster: () => void
  master: (v: number) => void
  returns: (value: Song['returns'], key: string) => void
  mastering: () => void
  focus: (id: string) => void
  active: string
  fx: (t: Track) => void
  close: () => void
  run: boolean
  blocked: boolean
}) {
  const panel = usePanelFocus('mix', close)
  const strips = useRef<HTMLDivElement>(null)
  const [scrollable, more] = useState(false)
  const [shared, showShared] = useState(false)
  const profile = p.mastering ? profiles[p.mastering.profile].name : 'Av'
  useEffect(() => {
    const el = strips.current!
    const resize = new ResizeObserver(() => more(el.scrollWidth > el.clientWidth + 1))
    resize.observe(el)
    return () => resize.disconnect()
  }, [p.tracks.length])
  useEffect(() => {
    const el = strips.current?.querySelector('.chosen')
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [active])
  return (
    <section {...panel} className="console" aria-label="Mixer">
      <div className="consoleTop">
        <SlidersVertical />
        <h2>Mixer</h2>
        <small>{p.tracks.length} spår</small>
        <button className="busToggle" aria-pressed={shared} onClick={() => showShared(!shared)}>
          Delade effekter
        </button>
        {scrollable && (
          <div className="mixerScroll">
            <Btn
              label="Visa föregående kanaler"
              onClick={() => strips.current?.scrollBy({ left: -264, behavior: 'smooth' })}
            >
              <ChevronLeft />
            </Btn>
            <Btn
              label="Visa fler kanaler"
              onClick={() => strips.current?.scrollBy({ left: 264, behavior: 'smooth' })}
            >
              <ChevronRight />
            </Btn>
          </div>
        )}
        <Btn label="Stäng mixer" onClick={close}>
          <X />
        </Btn>
      </div>
      {shared && (
        <p className="busHint">
          Skicka ljud från varje spår till Rum och Eko. Returerna på master styr hur mycket av varje effekt
          som hörs i mixen.
        </p>
      )}
      <div className="consoleBody">
        <div className="strips" ref={strips}>
          {!p.tracks.length && <p>Lägg till ett spår för att börja mixa.</p>}
          {p.tracks.map((t, i) => {
            const Icon = icons[trackKind(t)]
            return (
              <div
                key={t.id}
                style={tint(trackKind(t))}
                className={'strip ' + (active === t.id ? 'chosen ' : '') + (muted(t, p) ? 'silent' : '')}
                onPointerDown={() => focus(t.id)}
              >
                <button className="channelName" title={t.name} onClick={() => focus(t.id)}>
                  <Icon />
                  <b>
                    {i + 1} · {t.name}
                  </b>
                </button>
                <Btn
                  className="insert"
                  label={'Mixereffekter ' + t.name}
                  onClick={() => fx(t)}
                  aria-pressed={!!t.effects?.some((e) => !e.bypass)}
                >
                  Fx <span>{t.effects?.map((e) => e.type).join(' · ') || 'Lägg till'}</span>
                </Btn>
                <div className="balance" onDoubleClick={() => change(t, { pan: 0 })}>
                  <Range
                    label={'Panorering ' + t.name}
                    value={(t.pan + 1) / 2}
                    set={(v) => change(t, { pan: 2 * v - 1 }, t.id + 'pan')}
                  />
                  <small>
                    {!t.pan ? 'Mitt' : (t.pan < 0 ? 'V ' : 'H ') + Math.round(Math.abs(t.pan) * 100)}
                  </small>
                </div>
                {shared ? (
                  <BusLevels
                    track={`${i + 1} · ${t.name}`}
                    levels={t.sends}
                    blocked={blocked}
                    set={(sends, bus) => change(t, { sends }, t.id + ':send:' + bus)}
                  />
                ) : (
                  <Fader
                    label={'Mixervolym ' + t.name}
                    id={t.id}
                    value={t.volume}
                    set={(v) => change(t, { volume: v }, t.id)}
                    run={run}
                  />
                )}
                <div className="ms">
                  <Btn
                    label={'Mixer tysta ' + t.name}
                    disabled={blocked}
                    aria-pressed={t.mute}
                    onClick={() => change(t, { mute: !t.mute })}
                  >
                    M
                  </Btn>
                  <Btn
                    label={'Mixer solo ' + t.name}
                    disabled={blocked}
                    aria-pressed={t.solo}
                    onClick={() => change(t, { solo: !t.solo })}
                  >
                    S
                  </Btn>
                </div>
              </div>
            )
          })}
        </div>
        <div className="strip output">
          <strong className="channelName">
            <Volume2 />
            {shared ? 'Returer' : 'Master'}
          </strong>
          <Btn
            className="mainReadout mixProfile"
            label={'Mastering i mixern · ' + profile}
            disabled={blocked}
            onClick={mastering}
          >
            Mastering <b>{profile}</b>
          </Btn>
          {shared ? (
            <BusLevels
              levels={p.returns}
              blocked={blocked}
              set={(value, bus) => returns(value, 'return:' + bus)}
            />
          ) : (
            <Fader label="Mastervolym" value={p.master} set={master} run={run} />
          )}
          <div className="ms">
            <Btn label="Tysta master" aria-pressed={!p.master} disabled={blocked} onClick={toggleMaster}>
              <VolumeX />
            </Btn>
          </div>
        </div>
      </div>
    </section>
  )
}
