import { useLayoutEffect, useRef, useState } from 'react'
import { microphone } from './microphone'
import type { ProbeProps } from './pilotCheck'

const stepMs = 40
const inactive = 'Ingen mätning pågår'
const stalled = 'Ljudklockan står stilla. Kontrollera ljudenheten och försök igen.'

function amplitude(samples: Float32Array) {
  let energy = 0,
    sum = 0
  for (const v of samples) {
    energy += v * v
    sum += v
  }
  return Math.sqrt(Math.max(0, energy / samples.length - (sum / samples.length) ** 2))
}

function release(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop()
}

export function PilotMic({ active, disabled, onState }: ProbeProps) {
  const [message, show] = useState('')
  const [busy, running] = useState(false)
  const meter = useRef<HTMLMeterElement>(null)
  const cancel = useRef<(() => void) | undefined>(undefined)

  useLayoutEffect(() => {
    if (!active || disabled) cancel.current?.()
  }, [active, disabled])

  useLayoutEffect(() => {
    const stop = () => cancel.current?.()
    const visibility = () => {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', stop)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', stop)
      stop()
    }
  }, [])

  async function start() {
    if (cancel.current || disabled || !active || document.hidden) return
    let device: AudioContext | undefined
    let stream: MediaStream | undefined
    let source: MediaStreamAudioSourceNode | undefined
    let analyser: AnalyserNode | undefined
    let timer: number, sampling: number
    const abort = () => finish('idle', 'Mikrofonprovet avbröts.')
    const lost = () => finish('fail', 'Mikrofonen kopplades från. Anslut den och försök igen.')
    function finish(state: 'idle' | 'pass' | 'fail', text: string) {
      if (cancel.current !== abort) return
      cancel.current = undefined
      clearInterval(sampling)
      clearTimeout(timer)
      source?.disconnect()
      analyser?.disconnect()
      if (stream) {
        for (const track of stream.getAudioTracks()) track.removeEventListener('ended', lost)
        release(stream)
      }
      if (device) void device.close().catch(() => {})
      if (meter.current) {
        meter.current.value = -60
        meter.current.setAttribute('aria-valuetext', inactive)
      }
      running(false)
      show(text)
      onState(state)
    }
    cancel.current = abort
    if (!navigator.mediaDevices?.getUserMedia)
      return finish('fail', 'Mikrofonåtkomst saknas. Kontrollera Chrome och skolans inställningar.')
    running(true)
    onState('busy')
    show('Vänta tyst tills du får uppmaningen att tala.')
    function timeout(ms: number, message: string) {
      clearTimeout(timer)
      timer = window.setTimeout(() => finish('fail', message), ms)
    }
    async function access() {
      try {
        const input = await navigator.mediaDevices.getUserMedia(microphone)
        // Chrome may grant access after timeout, cancellation or another attempt.
        if (cancel.current !== abort) return release(input)
        stream = input
        for (const track of input.getAudioTracks()) track.addEventListener('ended', lost)
        timeout(4000, 'Ljudenheten svarade inte. Kontrollera ljudinställningarna och försök igen.')
      } catch (error) {
        finish(
          'fail',
          error instanceof DOMException && error.name === 'NotAllowedError'
            ? 'Åtkomst nekad. Kontrollera mikrofonbehörigheten i Chrome eller fråga skolans IT.'
            : 'Kunde inte starta mikrofonen. Kontrollera anslutningen och ljudinställningarna.',
        )
      }
    }
    timeout(15000, 'Mikrofonen svarade inte. Kontrollera behörigheten och försök igen.')
    try {
      // Separate device, no recorder, no connection to the speakers or the song.
      const ac = (device = new AudioContext())
      await Promise.all([access(), ac.resume()])
      if (cancel.current !== abort || !stream) return
      const track = stream.getAudioTracks()[0]
      if (!track || track.readyState !== 'live') return lost()
      if (ac.state !== 'running') throw Error()
      const reader = (analyser = ac.createAnalyser())
      // At least one timer interval, rounded up to a power of two (2048 at 48 kHz).
      reader.fftSize = 2 ** Math.ceil(Math.log2((ac.sampleRate * stepMs) / 1000))
      source = ac.createMediaStreamSource(stream)
      source.connect(reader)
      const samples = new Float32Array(reader.fftSize)
      const baseline: number[] = [],
        hits: number[] = []
      const started = ac.currentTime
      let previous = started,
        lastTick = performance.now(),
        threshold: number | undefined
      timeout(5000, stalled)
      sampling = window.setInterval(() => {
        if (document.hidden) return abort()
        if (track.readyState !== 'live') return lost()
        const now = ac.currentTime
        if (ac.state !== 'running' || now === previous) {
          if (performance.now() - lastTick > 1500) finish('fail', stalled)
          return
        }
        previous = now
        lastTick = performance.now()
        if (now - started < 0.3) return
        if (track.muted || !track.enabled)
          return finish('fail', 'Mikrofonen är tystad. Slå på den och försök igen.')
        reader.getFloatTimeDomainData(samples)
        const rms = amplitude(samples)
        if (meter.current) {
          const db = Math.round(20 * Math.log10(Math.max(0.001, rms)))
          if (meter.current.value !== db || meter.current.getAttribute('aria-valuetext') === inactive) {
            meter.current.value = db
            meter.current.setAttribute(
              'aria-valuetext',
              db === -60 ? '−60 decibel eller lägre' : db + ' decibel',
            )
          }
        }
        if (threshold === undefined) {
          baseline.push(rms)
          if (baseline.length === 20) {
            // Twice the median rejects short clicks in the quiet interval.
            baseline.sort((a, b) => a - b)
            threshold = Math.max(0.008, baseline[9] + baseline[10])
            show('Tala nu. Räkna långsamt till tre.')
            timeout(
              10000,
              'Ingen tydlig signal. Kontrollera att mikrofonen är på och prova igen i ett tyst rum.',
            )
          }
          return
        }
        if (rms <= threshold) return
        while (hits.length && now - hits[0] > 1) hits.shift()
        hits.push(now)
        if (hits.length >= 4) finish('pass', 'Mikrofonen tog emot en tydlig signal. Provet är klart.')
      }, stepMs)
    } catch {
      finish('fail', 'Ljudenheten kunde inte starta. Kontrollera ljudinställningarna och försök igen.')
    }
  }

  return (
    <>
      <p>
        Använd hörlurar. Tillåt mikrofonen om Chrome frågar och vänta på uppmaningen att tala. Provet mäter
        bara ljudnivån. Inget ljud sparas.
      </p>
      <div className="planButtons">
        <button
          type="button"
          disabled={disabled}
          onClick={() => (cancel.current ? cancel.current() : void start())}
        >
          {busy ? 'Avbryt mikrofonprov' : 'Testa mikrofon'}
        </button>
        <meter
          aria-label="Mikrofonnivå"
          aria-valuetext={inactive}
          min={-60}
          max={0}
          value={-60}
          ref={meter}
        />
      </div>
      <p role="status">{message}</p>
    </>
  )
}
