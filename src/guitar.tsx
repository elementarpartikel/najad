import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { Headphones, Mic, Play, Square, Guitar as GuitarIcon } from 'lucide-react'
import { ampChain, models, pedals, clean, pitch, tunerWindow, type Amp } from './amp'
import { noteName, clip, track, type Track, type Song } from './music'
import { presets } from './bank'
import * as audio from './audio'
import { microphone } from './microphone'
import { region } from './wave'

const riff = { ...presets.find((s) => s.name === 'Elgitarr ren')!, name: 'Gitarriff', preset: false }
const strings = [40, 45, 50, 55, 59, 64]
const frequency = (n: number) => 440 * 2 ** ((n - 69) / 12)
const playbackError = 'Ljudenheten kunde inte starta. Kontrollera ljudinställningarna.'
export function Guitar({
  p,
  current,
  selected: selectedId,
  apply,
  record,
}: {
  p: Song
  current?: Track
  selected?: string
  apply: (t: Track, create: boolean) => void
  record: (amp?: Amp) => void
}) {
  const initial = current ?? p.tracks.find((t) => t.amp) ?? p.tracks.find((t) => /gitarr/i.test(t.name))
  const [id, pick] = useState(initial?.id ?? ''),
    [amp, adjust] = useState(initial?.amp ?? clean),
    [dry, bypass] = useState(false)
  const [live, mic] = useState<MediaStream>(),
    [monitor, hear] = useState(false),
    [waiting, wait] = useState(false)
  const [test, preview] = useState(false),
    [msg, info] = useState(''),
    [hz, tune] = useState(0)
  const source = useRef<MediaStream | undefined>(undefined),
    mounted = useRef(true)
  const selected = p.tracks.find((t) => t.id === id)
  const settings = dry ? undefined : amp
  const example = selected?.clips.find((c) => c.id === selectedId) ?? selected?.clips[0]
  const sample = example?.sound ?? riff
  const asset = p.assets[sample.file ?? sample.sampler?.file ?? '']
  const referenceTone = useRef<OscillatorNode | undefined>(undefined)
  const referenceRequest = useRef(0)
  const nearest = hz ? Math.round(69 + 12 * Math.log2(hz / 440)) : 0
  const cents = hz ? Math.round(1200 * Math.log2(hz / frequency(nearest))) : 0
  function off() {
    source.current?.getTracks().forEach((t) => t.stop())
    source.current = undefined
  }
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      off()
    }
  }, [])
  function disconnect() {
    off()
    mic(undefined)
    hear(false)
    tune(0)
  }
  function audioFailed() {
    disconnect()
    preview(false)
    info(playbackError)
  }
  // React effects can also run after the device was closed or disconnected.
  function withAudio(setup: () => void | (() => void)) {
    return () => {
      try {
        return setup()
      } catch {
        audioFailed()
      }
    }
  }
  async function connect() {
    wait(true)
    info('')
    try {
      await audio.runningDevice()
    } catch {
      if (mounted.current) {
        wait(false)
        audioFailed()
      }
      return
    }
    if (!mounted.current) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia(microphone)
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      source.current = stream
      stream.getAudioTracks()[0].onended = disconnect
      // The audio device may have been suspended during the permission prompt.
      try {
        await audio.runningDevice()
      } catch {
        if (source.current === stream) audioFailed()
        return
      }
      if (source.current !== stream) return
      mic(stream)
    } catch {
      disconnect()
      info('Ingen ljudingång. Tillåt mikrofonen eller välj en annan ingång i Chrome.')
    } finally {
      wait(false)
    }
  }
  useEffect(
    withAudio(() => {
      if (!live) return
      const ac = audio.device(),
        input = ac.createMediaStreamSource(live),
        analyser = ac.createAnalyser()
      analyser.fftSize = tunerWindow(ac.sampleRate)
      const buf = new Float32Array(analyser.fftSize)
      input.connect(analyser)
      const timer = setInterval(() => {
        analyser.getFloatTimeDomainData(buf)
        tune(pitch(buf, ac.sampleRate))
      }, 105)
      return () => {
        clearInterval(timer)
        input.disconnect()
      }
    }),
    [live],
  )
  // Keep the source running when the amp is adjusted.
  const testInput = useRef<GainNode | null>(null)
  const chain = useRef<ReturnType<typeof ampChain> | undefined>(undefined)
  const active = test || !!(live && monitor)
  useEffect(
    withAudio(() => {
      if (!active) return
      const input = audio.device().createGain()
      testInput.current = input
      return () => {
        input.disconnect()
        testInput.current = null
      }
    }),
    [active],
  )
  useEffect(
    withAudio(() => {
      if (!live || !monitor) return
      const ac = audio.device()
      const stream = ac.createMediaStreamSource(live)
      let alive = true
      void audio
        .runningDevice(ac)
        .then(() => {
          if (alive) stream.connect(testInput.current!)
        })
        .catch(() => {
          if (alive) audioFailed()
        })
      return () => {
        alive = false
        stream.disconnect()
      }
    }),
    [live, monitor],
  )
  useEffect(
    withAudio(() => {
      if (!active) return
      const ac = audio.device(),
        input = testInput.current!,
        out = ac.createGain()
      out.gain.value = 0.28 * p.master
      chain.current = settings ? ampChain(ac, input, settings, true) : undefined
      const pre = chain.current?.output ?? input
      pre.connect(out).connect(ac.destination)
      return () => {
        input.disconnect()
        out.disconnect()
        chain.current = undefined
      }
    }),
    [active, settings?.model, settings?.pedal, p.master],
  )
  useEffect(() => {
    if (settings) chain.current?.update?.(settings)
  }, [settings])
  useEffect(
    withAudio(() => {
      if (!test) return
      const input = testInput.current!
      const ac = audio.device()
      const loop = ac.createBufferSource()
      let alive = true,
        started = false
      // A cut pattern can cross the original loop boundary. Render just the
      // excerpt in that case. Recordings use native loop points to avoid a copy.
      const cut = example && sample.beats && example.len < sample.beats
      const buffer = cut ? region(example, p) : audio.source(sample, p)
      Promise.all([buffer, audio.runningDevice(ac)])
        .then(([buffer]) => {
          if (!alive) return
          if (ac.state !== 'running') return audioFailed()
          loop.buffer = buffer
          loop.loop = true
          let start = 0
          if (sample.beats && !cut) {
            loop.playbackRate.value = (buffer.duration * p.bpm) / 60 / sample.beats
            start = (((example?.offset ?? 0) % sample.beats) * buffer.duration) / sample.beats
          } else if (example && !sample.beats) {
            start = (example.offset * 60) / p.bpm
            if (start >= buffer.duration) throw Error('Klippet börjar efter inspelningen.')
            loop.loopStart = start
            loop.loopEnd = Math.min(buffer.duration, start + (example.len * 60) / p.bpm)
          }
          const gain = audio.clipGain(sample)
          if (gain === 1) loop.connect(input)
          else {
            const level = input.context.createGain()
            level.gain.value = gain
            loop.connect(level).connect(input)
          }
          loop.start(0, start)
          started = true
        })
        .catch(() => {
          if (!alive) return
          preview(false)
          info(ac.state === 'running' ? 'Kunde inte provspela klippet.' : playbackError)
        })
      return () => {
        alive = false
        if (started) loop.stop()
        loop.disconnect()
      }
    }),
    [test, example, sample, asset, p.bpm, p.tonality, p.meter],
  )
  function stopReference() {
    referenceRequest.current++
    referenceTone.current?.stop()
    referenceTone.current = undefined
  }
  useEffect(() => stopReference, [p.master])
  async function reference(n: number) {
    stopReference()
    if (!p.master) return
    const request = referenceRequest.current
    try {
      const ac = await audio.runningDevice()
      if (referenceRequest.current !== request) return
      const osc = ac.createOscillator(),
        gain = ac.createGain()
      const now = ac.currentTime
      osc.frequency.value = frequency(n)
      gain.gain.setValueAtTime(0.085 * p.master, now)
      gain.gain.exponentialRampToValueAtTime(0.0001 * p.master, now + 1.25)
      osc.connect(gain).connect(ac.destination)
      osc.start()
      referenceTone.current = osc
      osc.stop(now + 1.25)
    } catch {
      if (referenceRequest.current === request) audioFailed()
    }
  }
  return (
    <div className="stage guitarLab">
      <div className="stageRow">
        <select
          aria-label="Gitarrspår"
          value={id}
          onChange={(e) => {
            pick(e.target.value)
            adjust(p.tracks.find((t) => t.id === e.target.value)?.amp ?? clean)
            bypass(false)
          }}
        >
          <option value="">＋ Ny elgitarr med riff</option>
          {p.tracks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button
          aria-pressed={test}
          onClick={() => {
            info('')
            preview(!test)
          }}
        >
          {test ? <Square /> : <Play />}
          {test ? 'Stoppa prov' : 'Provspela klipp'}
        </button>
        <button aria-pressed={dry} onClick={() => bypass(!dry)}>
          Utan förstärkare
        </button>
      </div>
      <div className={'ampFace' + (dry ? ' bypass' : '')}>
        <div className="stageRow">
          <GuitarIcon />
          <strong>NAJAD</strong>
          {models.map((m, i) => (
            <button
              key={i}
              aria-pressed={amp.model === i}
              onClick={() => {
                bypass(false)
                adjust({ ...amp, model: i })
              }}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="knobs">
          {(
            [
              ['gain', 'Gain'],
              ['tone', 'Ton'],
              ['level', 'Volym'],
              ['echo', 'Eko'],
            ] as const
          ).map(([k, label]) => (
            <label key={k}>
              {label} <b>{Math.round(100 * amp[k])}</b>
              <input
                type="range"
                min={0}
                max={100}
                aria-label={'Förstärkare ' + label}
                style={{ '--value': 100 * amp[k] + '%', '--hue': '#ffc781' } as CSSProperties}
                value={Math.round(amp[k] * 100)}
                onChange={(e) => {
                  bypass(false)
                  adjust({ ...amp, [k]: +e.target.value / 100 })
                }}
              />
            </label>
          ))}
        </div>
        <div className="stageRow">
          Distpedal{' '}
          {pedals.map((name, i) => (
            <button
              key={i}
              aria-pressed={amp.pedal === i}
              onClick={() => {
                bypass(false)
                adjust({ ...amp, pedal: i })
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="stageRow">
        <b>Stämapparat · A = 440 Hz</b>
        {(amp.model === 3 ? [28, 33, 38, 43] : strings).map((n) => (
          <button
            key={n}
            title="Lyssna på strängen"
            aria-pressed={nearest === n}
            onClick={() => {
              info('')
              void reference(n)
            }}
          >
            {noteName(n)}
          </button>
        ))}
      </div>
      <div className="needle">
        <i style={{ left: 50 + cents + '%' }} />
      </div>
      <div className="stageRow">
        <output>
          {hz
            ? noteName(nearest) +
              ' · ' +
              hz.toFixed(1) +
              ' Hz · ' +
              (Math.abs(cents) < 5 ? 'Stämd' : (cents > 0 ? '+' : '') + cents + ' cent')
            : live
              ? 'Slå an en sträng'
              : 'Klicka på en referenston'}
        </output>
        <button disabled={waiting} onClick={() => (live ? disconnect() : void connect())}>
          <Mic />
          {live ? 'Stäng ingång' : 'Starta stämapparat'}
        </button>
        {live && (
          <button aria-pressed={monitor} onClick={() => hear(!monitor)}>
            <Headphones />
            Medhörning
          </button>
        )}
      </div>
      <p>
        Anslut gitarren via ljudkort eller använd mikrofonen. Använd hörlurar och börja med låg volym vid
        medhörning. Inspelning startar på ett nytt spår med valt ljud. Originalet sparas rent.
      </p>
      {msg && <p role="alert">{msg}</p>}
      <div className="stageRow">
        <button
          disabled={waiting}
          onClick={() => {
            disconnect()
            record(settings)
          }}
        >
          <Mic />
          Spela in gitarr
        </button>
        <button
          className="primary"
          onClick={() =>
            apply(
              { ...(selected ?? track(riff.kind, [clip(riff, 0, p.bpm)], 'Elgitarr')), amp: settings },
              !selected,
            )
          }
        >
          {selected ? 'Spara spårljud' : 'Lägg till gitarrspår'}
        </button>
      </div>
    </div>
  )
}
